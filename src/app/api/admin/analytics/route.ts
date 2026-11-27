import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { AIAnalysis } from '@/models/AIAnalysis';
import { RTIResponse } from '@/models/RTIResponse';
import { requireAuth } from '@/lib/auth';
import { apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    await connectDB();

    const [
      monthlyAgg,
      departmentAgg,
      statusAgg,
      categoryAgg,
      officerAgg,
      aiProcessingAgg,
      manualReviewCount,
      draftStatsAgg,
    ] = await Promise.all([
      // A. Monthly RTI Applications
      RTIApplication.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, month: '$_id', count: 1 } },
      ]),

      // B. Department-wise Applications
      RTIApplication.aggregate([
        {
          $lookup: {
            from: 'departments',
            localField: 'departmentId',
            foreignField: '_id',
            as: 'dept',
          },
        },
        {
          $group: {
            _id: { $ifNull: [{ $arrayElemAt: ['$dept.name', 0] }, 'Unassigned'] },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $project: { _id: 0, department: '$_id', count: 1 } },
      ]),

      // C. Status Distribution
      RTIApplication.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, status: '$_id', count: 1 } },
      ]),

      // D. Category Distribution
      RTIApplication.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, category: '$_id', count: 1 } },
      ]),

      // E. Officer Performance
      RTIApplication.aggregate([
        { $match: { assignedOfficerId: { $ne: null } } },
        {
          $lookup: {
            from: 'officers',
            localField: 'assignedOfficerId',
            foreignField: '_id',
            as: 'officer',
          },
        },
        { $unwind: '$officer' },
        {
          $lookup: {
            from: 'users',
            localField: 'officer.userId',
            foreignField: '_id',
            as: 'user',
          },
        },
        { $unwind: '$user' },
        {
          $group: {
            _id: '$assignedOfficerId',
            officerName: { $first: '$user.name' },
            assigned: { $sum: 1 },
            completed: {
              $sum: {
                $cond: [{ $in: ['$status', ['RESPONDED', 'COMPLETED']] }, 1, 0],
              },
            },
            pending: {
              $sum: {
                $cond: [
                  { $not: [{ $in: ['$status', ['RESPONDED', 'COMPLETED', 'REJECTED']] }] },
                  1,
                  0,
                ],
              },
            },
            avgProcessingHours: {
              $avg: {
                $cond: [
                  { $ne: ['$completedAt', null] },
                  {
                    $divide: [
                      { $subtract: ['$completedAt', '$createdAt'] },
                      3600000,
                    ],
                  },
                  null,
                ],
              },
            },
          },
        },
        { $sort: { assigned: -1 } },
        {
          $project: {
            _id: 0,
            officerName: 1,
            assigned: 1,
            completed: 1,
            pending: 1,
            avgProcessingHours: {
              $round: [{ $ifNull: ['$avgProcessingHours', 0] }, 1],
            },
          },
        },
      ]),

      // F. AI Processing Analytics
      RTIApplication.aggregate([
        { $group: { _id: '$aiProcessingStatus', count: { $sum: 1 } } },
        { $project: { _id: 0, status: '$_id', count: 1 } },
      ]),

      AIAnalysis.countDocuments({ manualReviewRequired: true }),

      RTIResponse.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $project: { _id: 0, status: '$_id', count: 1 } },
      ]),
    ]);

    return apiSuccess({
      monthly: monthlyAgg,
      departments: departmentAgg,
      statuses: statusAgg,
      categories: categoryAgg,
      officerPerformance: officerAgg,
      aiAnalytics: {
        processingStatuses: aiProcessingAgg,
        manualReviewRequired: manualReviewCount,
        draftStatuses: draftStatsAgg,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
