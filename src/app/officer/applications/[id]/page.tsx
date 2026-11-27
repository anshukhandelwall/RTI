import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { Officer } from '@/models/Officer';
import { RTIApplication } from '@/models/RTIApplication';
import { AIAnalysis } from '@/models/AIAnalysis';
import { RTIResponse } from '@/models/RTIResponse';
import { isValidObjectId } from '@/lib/validators';
import { formatDateTime } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { OfficerAIReviewPanel } from '@/components/officer/OfficerAIReviewPanel';
import { ArrowLeft, FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default async function OfficerApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');

  const { id } = await params;
  if (!isValidObjectId(id)) notFound();

  await connectDB();

  const officer = await Officer.findOne({ userId: session.userId }).lean();
  const application = await RTIApplication.findById(id)
    .populate('departmentId', 'name code')
    .lean();

  if (!application) notFound();

  if (
    !officer ||
    !application.assignedOfficerId ||
    application.assignedOfficerId.toString() !== officer._id.toString()
  ) {
    redirect('/officer/applications');
  }

  const [analysis, responseDoc] = await Promise.all([
    AIAnalysis.findOne({ applicationId: application._id })
      .select('-embedding')
      .lean(),
    RTIResponse.findOne({ applicationId: application._id }).lean(),
  ]);

  const serializedAnalysis = analysis
    ? {
        processingStatus: analysis.processingStatus,
        summary: analysis.summary,
        predictedCategory: analysis.predictedCategory,
        classificationReason: analysis.classificationReason,
        confidenceScore: analysis.confidenceScore,
        suggestedDepartmentName: analysis.suggestedDepartmentName,
        departmentConfidence: analysis.departmentConfidence,
        departmentExplanation: analysis.departmentExplanation,
        manualReviewRequired: analysis.manualReviewRequired,
        keywords: analysis.keywords,
        vectorSearchMode: analysis.vectorSearchMode,
        similarApplications: analysis.similarApplications.map((s) => ({
          applicationId: s.applicationId.toString(),
          rtiNumber: s.rtiNumber,
          subject: s.subject,
          responseSummary: s.responseSummary,
          departmentName: s.departmentName,
          similarityScore: s.similarityScore,
        })),
        errorMessage: analysis.errorMessage,
      }
    : null;

  const serializedResponse = responseDoc
    ? {
        aiDraft: responseDoc.aiDraft,
        finalResponse: responseDoc.finalResponse,
        status: responseDoc.status,
        reviewNotes: responseDoc.reviewNotes,
      }
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/officer/applications"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#12345A]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Review Queue
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-bold text-[#12345A]">
            {application.rtiNumber}
          </h1>
          <StatusBadge status={application.status} />
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Submitted {formatDateTime(application.createdAt)} &bull; Applicant:{' '}
          {application.applicantName}
        </p>
      </div>

      {/* Original Citizen Question */}
      <Card>
        <CardHeader>
          <CardTitle>{application.subject}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
            {application.question}
          </div>

          {application.attachments.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Supporting Documents
              </p>
              <ul className="mt-2 space-y-2">
                {application.attachments.map((att) => (
                  <li
                    key={att.fileUrl}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileText className="h-4 w-4 text-[#12345A]" />
                      <span className="truncate font-medium">{att.fileName}</span>
                    </div>
                    <a
                      href={att.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="outline" size="sm">
                        <Download className="h-3.5 w-3.5" />
                        View
                      </Button>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Analysis, Similar RTIs, and Draft Review */}
      <OfficerAIReviewPanel
        applicationId={application._id.toString()}
        aiProcessingStatus={application.aiProcessingStatus || 'PENDING'}
        initialAnalysis={serializedAnalysis}
        initialResponse={serializedResponse}
      />
    </div>
  );
}
