import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { Department } from '@/models/Department';
import { Officer } from '@/models/Officer';
import { AIAnalysis } from '@/models/AIAnalysis';
import { RTIResponse } from '@/models/RTIResponse';
import { categorizeRTI } from './categorize';
import { identifyDepartment } from './department';
import { findSimilarRTIs } from './semantic-search';
import { generateRTIDraft } from './draft';
import { createNotification, notifySuperAdmins } from '@/lib/notifications';

export async function processRTIApplication(
  applicationId: string,
  options: { forceRetry?: boolean; actorId?: string; actorRole?: string } = {}
) {
  await connectDB();

  const application = await RTIApplication.findById(applicationId);
  if (!application) {
    throw new Error('RTI application not found.');
  }

  // Prevent duplicate concurrent or completed processing unless explicitly retried
  if (application.aiProcessingStatus === 'PROCESSING') {
    throw new Error('AI processing is already in progress for this application.');
  }
  if (application.aiProcessingStatus === 'COMPLETED' && !options.forceRetry) {
    const existing = await AIAnalysis.findOne({ applicationId: application._id }).lean();
    return { application, analysis: existing, skipped: true };
  }

  const actorObjectId = options.actorId
    ? new mongoose.Types.ObjectId(options.actorId)
    : application.citizenId;
  const actorRole = options.actorRole || 'SYSTEM';

  // Transition to AI_PROCESSING
  application.aiProcessingStatus = 'PROCESSING';
  application.status = 'AI_PROCESSING';
  application.statusHistory.push({
    status: 'AI_PROCESSING',
    changedBy: actorObjectId,
    changedByRole: actorRole,
    note: options.forceRetry
      ? 'AI processing retried'
      : 'AI categorization, semantic search, and draft generation started',
    changedAt: new Date(),
  });
  await application.save();

  await AIAnalysis.findOneAndUpdate(
    { applicationId: application._id },
    {
      $set: { processingStatus: 'PROCESSING', errorMessage: undefined },
    },
    { upsert: true, new: true }
  );

  try {
    // Step 1 & 2: Categorization
    const { result: categorization, modelUsed } = await categorizeRTI({
      subject: application.subject,
      question: application.question,
    });

    // Step 3: Department Identification from real MongoDB departments
    const departments = await Department.find({ isActive: true })
      .select('name code description categories')
      .lean();

    const deptCandidates = departments.map((d) => ({
      id: d._id.toString(),
      name: d.name,
      code: d.code,
      description: d.description,
      categories: d.categories || [],
    }));

    const deptResult = await identifyDepartment({
      subject: application.subject,
      question: application.question,
      category: categorization.category,
      keywords: categorization.keywords,
      selectedDepartmentId: application.departmentId?.toString(),
      departments: deptCandidates,
    });

    // Step 4: Semantic Search using Embeddings
    const semanticResult = await findSimilarRTIs({
      applicationId: application._id.toString(),
      questionText: `${application.subject}\n${application.question}`,
      limit: 5,
    });

    // Step 5: AI Draft Generation (strictly a draft)
    const { draft } = await generateRTIDraft({
      rtiNumber: application.rtiNumber,
      subject: application.subject,
      question: application.question,
      summary: categorization.summary,
      departmentName: deptResult.suggestedDepartmentName,
      similarApplications: semanticResult.similarApplications,
      attachmentNames: application.attachments.map((a) => a.fileName),
    });

    // Save AIAnalysis (upsert prevents duplicate records)
    const analysis = await AIAnalysis.findOneAndUpdate(
      { applicationId: application._id },
      {
        $set: {
          processingStatus: 'COMPLETED',
          summary: categorization.summary,
          predictedCategory: categorization.category,
          classificationReason: categorization.reason,
          confidenceScore: categorization.confidenceScore,
          suggestedDepartmentId: deptResult.suggestedDepartmentId
            ? new mongoose.Types.ObjectId(deptResult.suggestedDepartmentId)
            : undefined,
          suggestedDepartmentName: deptResult.suggestedDepartmentName,
          departmentConfidence: deptResult.confidenceScore,
          departmentExplanation: deptResult.explanation,
          manualReviewRequired: deptResult.manualReviewRequired,
          keywords: categorization.keywords,
          embedding: semanticResult.embedding,
          embeddingModel: semanticResult.embeddingModel,
          vectorSearchMode: semanticResult.searchMode,
          similarApplications: semanticResult.similarApplications.map((s) => ({
            ...s,
            applicationId: new mongoose.Types.ObjectId(s.applicationId),
          })),
          modelUsed,
          errorMessage: undefined,
          processedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    // Save/Update AI Draft in RTIResponse (never automatically sent)
    await RTIResponse.findOneAndUpdate(
      { applicationId: application._id },
      {
        $set: {
          aiDraft: draft,
          status: 'DRAFT',
        },
      },
      { upsert: true, new: true }
    );

    // Update RTIApplication
    application.category = categorization.category;
    if (!application.departmentId && deptResult.suggestedDepartmentId) {
      application.departmentId = new mongoose.Types.ObjectId(
        deptResult.suggestedDepartmentId
      );
    }
    application.aiProcessingStatus = 'COMPLETED';
    application.status = 'DRAFT_GENERATED';
    application.statusHistory.push({
      status: 'DRAFT_GENERATED',
      changedBy: actorObjectId,
      changedByRole: actorRole,
      note: deptResult.manualReviewRequired
        ? 'AI draft generated; manual department verification flagged due to low confidence'
        : 'AI categorization, semantic search, and draft response generated',
      changedAt: new Date(),
    });
    await application.save();

    if (application.assignedOfficerId) {
      const officer = await Officer.findById(application.assignedOfficerId)
        .select('userId')
        .lean();
      if (officer) {
        await createNotification({
          userId: officer.userId,
          title: `AI Draft Generated (${application.rtiNumber})`,
          message: `An AI draft response is ready for your review on "${application.subject}".`,
          type: 'INFO',
          relatedApplicationId: application._id,
        });
      }
    }

    return { application, analysis, skipped: false };
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : 'Unknown AI processing failure';

    await AIAnalysis.findOneAndUpdate(
      { applicationId: application._id },
      {
        $set: {
          processingStatus: 'FAILED',
          errorMessage: errorMsg,
        },
        $inc: { retryCount: 1 },
      },
      { upsert: true }
    );

    // Preserve application safely without losing citizen submission
    application.aiProcessingStatus = 'FAILED';
    application.status = 'SUBMITTED';
    application.statusHistory.push({
      status: 'SUBMITTED',
      changedBy: actorObjectId,
      changedByRole: actorRole,
      note: `AI processing failed and was safely queued for retry: ${errorMsg.slice(0, 200)}`,
      changedAt: new Date(),
    });
    await application.save();

    await notifySuperAdmins({
      title: `AI Processing Failed (${application.rtiNumber})`,
      message: `AI pipeline failed for "${application.subject}": ${errorMsg.slice(0, 150)}`,
      type: 'ERROR',
      relatedApplicationId: application._id,
    });

    throw err;
  }
}
