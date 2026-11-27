import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { requireAuth } from '@/lib/auth';
import { isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    await connectDB();

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const departmentId = searchParams.get('departmentId');
    const status = searchParams.get('status');
    const format = searchParams.get('format');

    const filter: Record<string, unknown> = {};

    if (startDate || endDate) {
      const dateRange: Record<string, Date> = {};
      if (startDate) dateRange.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateRange.$lte = end;
      }
      filter.createdAt = dateRange;
    }

    if (departmentId && departmentId !== 'ALL') {
      if (!isValidObjectId(departmentId)) {
        return apiError('Invalid department ID.', 400);
      }
      filter.departmentId = departmentId;
    }

    if (status && status !== 'ALL') {
      filter.status = status;
    }

    const applications = await RTIApplication.find(filter)
      .populate('departmentId', 'name code')
      .populate({
        path: 'assignedOfficerId',
        populate: { path: 'userId', select: 'name' },
      })
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();

    const summary = {
      total: applications.length,
      completed: applications.filter((a) =>
        ['RESPONDED', 'COMPLETED'].includes(a.status)
      ).length,
      pending: applications.filter(
        (a) => !['RESPONDED', 'COMPLETED', 'REJECTED'].includes(a.status)
      ).length,
      rejected: applications.filter((a) => a.status === 'REJECTED').length,
    };

    if (format === 'csv') {
      const headers = [
        'RTI Number',
        'Applicant Name',
        'State',
        'District',
        'Department',
        'Assigned Officer',
        'Category',
        'Priority',
        'Status',
        'AI Status',
        'Submission Date',
        'Due Date',
      ];

      const lines = [headers.map(escapeCsvCell).join(',')];
      for (const app of applications) {
        const dept = app.departmentId as { name?: string } | undefined;
        const officer = app.assignedOfficerId as
          | { userId?: { name?: string } }
          | undefined;
        lines.push(
          [
            app.rtiNumber,
            app.applicantName,
            app.state,
            app.district,
            dept?.name || 'Unassigned',
            officer?.userId?.name || 'Unassigned',
            app.category,
            app.priority,
            app.status,
            app.aiProcessingStatus || 'PENDING',
            app.createdAt
              ? new Date(app.createdAt).toISOString().split('T')[0]
              : 'N/A',
            app.dueDate
              ? new Date(app.dueDate).toISOString().split('T')[0]
              : 'N/A',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }

      return new NextResponse(lines.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="rti-admin-report.csv"',
        },
      });
    }

    return apiSuccess({ summary, applications });
  } catch (err) {
    return handleApiError(err);
  }
}
