import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { Officer } from '@/models/Officer';
import { RTIApplication } from '@/models/RTIApplication';
import { RTIResponse } from '@/models/RTIResponse';
import { formatDate } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ClipboardCheck,
  Clock,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  FileCheck2,
  Inbox,
} from 'lucide-react';

export default async function OfficerDashboardPage() {
  const session = await getSession();
  if (!session) redirect('/login');

  await connectDB();

  const officer = await Officer.findOne({ userId: session.userId })
    .populate('departmentId', 'name code')
    .lean();

  const officerFilter = officer ? { assignedOfficerId: officer._id } : null;

  const [
    totalAssigned,
    newlyAssigned,
    pendingCount,
    underReviewCount,
    draftGeneratedCount,
    approvedCount,
    completedCount,
    recentApps,
    highPriorityApps,
    deptWorkload,
    awaitingApprovalCount,
  ] = officerFilter
    ? await Promise.all([
        RTIApplication.countDocuments(officerFilter),
        RTIApplication.countDocuments({ ...officerFilter, status: 'ASSIGNED' }),
        RTIApplication.countDocuments({
          ...officerFilter,
          status: { $in: ['SUBMITTED', 'AI_PROCESSING', 'ASSIGNED'] },
        }),
        RTIApplication.countDocuments({
          ...officerFilter,
          status: 'UNDER_REVIEW',
        }),
        RTIApplication.countDocuments({
          ...officerFilter,
          status: 'DRAFT_GENERATED',
        }),
        RTIApplication.countDocuments({ ...officerFilter, status: 'APPROVED' }),
        RTIApplication.countDocuments({
          ...officerFilter,
          status: { $in: ['RESPONDED', 'COMPLETED'] },
        }),
        RTIApplication.find(officerFilter)
          .populate('departmentId', 'name')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
        RTIApplication.find({
          ...officerFilter,
          priority: { $in: ['URGENT', 'HIGH'] },
          status: { $nin: ['RESPONDED', 'COMPLETED', 'REJECTED'] },
        })
          .sort({ createdAt: 1 })
          .limit(5)
          .lean(),
        RTIApplication.aggregate([
          { $match: { assignedOfficerId: officer!._id } },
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
        ]),
        RTIResponse.countDocuments({
          reviewedByOfficerId: officer!._id,
          status: { $in: ['DRAFT', 'EDITED'] },
        }),
      ])
    : [0, 0, 0, 0, 0, 0, 0, [], [], [], 0];

  const awaitingApproval = Math.max(draftGeneratedCount, awaitingApprovalCount);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#12345A]">
            Officer Workspace — {session.name}
          </h1>
          <p className="text-sm text-slate-600">
            {officer?.designation || 'Public Information Officer'} &bull; Review
            assigned RTIs, verify AI drafts, and send official responses.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/officer/notifications">
            <Button variant="outline">Notifications</Button>
          </Link>
          <Link href="/officer/applications">
            <Button>
              Open Review Queue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* 8-Card Comprehensive KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Total Assigned
            </CardTitle>
            <ClipboardCheck className="h-4 w-4 text-[#12345A]" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{totalAssigned}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Newly Assigned
            </CardTitle>
            <Inbox className="h-4 w-4 text-sky-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{newlyAssigned}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Pending
            </CardTitle>
            <Clock className="h-4 w-4 text-[#F59E0B]" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{pendingCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Under Review
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {underReviewCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              AI Draft Generated
            </CardTitle>
            <Sparkles className="h-4 w-4 text-[#12345A]" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {draftGeneratedCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Awaiting Approval
            </CardTitle>
            <FileCheck2 className="h-4 w-4 text-[#F59E0B]" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {awaitingApproval}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Approved
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{approvedCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Completed / Responded
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {completedCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Priority Queue & Department Workload */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              High / Urgent Priority Queue
            </CardTitle>
          </CardHeader>
          <CardContent>
            {highPriorityApps.length === 0 ? (
              <p className="text-sm text-slate-500">
                No urgent or high-priority pending applications.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {highPriorityApps.map((app) => (
                  <li
                    key={app._id.toString()}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#12345A]">
                          {app.rtiNumber}
                        </span>
                        <Badge
                          variant={
                            app.priority === 'URGENT' ? 'destructive' : 'warning'
                          }
                        >
                          {app.priority}
                        </Badge>
                      </div>
                      <p className="mt-1 truncate font-medium text-slate-800">
                        {app.subject}
                      </p>
                    </div>
                    <Link href={`/officer/applications/${app._id.toString()}`}>
                      <Button variant="outline" size="sm">
                        Review
                      </Button>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Department-Wise Workload</CardTitle>
          </CardHeader>
          <CardContent>
            {deptWorkload.length === 0 ? (
              <p className="text-sm text-slate-500">
                No department workload data yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {deptWorkload.map((item) => (
                  <li
                    key={String(item._id)}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-slate-800">
                      {String(item._id)}
                    </span>
                    <Badge variant="default">{item.count} RTIs</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Assigned Applications */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent Assigned RTIs</CardTitle>
          <Link href="/officer/applications">
            <Button variant="ghost" size="sm">
              View All
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recentApps.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No RTI applications are currently assigned to you.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>RTI Number</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentApps.map((app) => (
                  <TableRow key={app._id.toString()}>
                    <TableCell className="font-mono text-xs font-semibold text-[#12345A]">
                      {app.rtiNumber}
                    </TableCell>
                    <TableCell className="max-w-xs truncate font-medium">
                      {app.subject}
                    </TableCell>
                    <TableCell>{app.category}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{app.priority}</Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={app.status} />
                    </TableCell>
                    <TableCell>{formatDate(app.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Link href={`/officer/applications/${app._id.toString()}`}>
                        <Button variant="outline" size="sm">
                          Review
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
