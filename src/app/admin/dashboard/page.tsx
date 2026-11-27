import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { Officer } from '@/models/Officer';
import { Department } from '@/models/Department';
import { RTIApplication } from '@/models/RTIApplication';
import { RTIResponse } from '@/models/RTIResponse';
import { AuditLog } from '@/models/AuditLog';
import { formatDate, formatDateTime } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  Building2,
  Users,
  ShieldCheck,
  FolderOpen,
  Clock,
  BrainCircuit,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';

export default async function AdminDashboardPage() {
  const session = await getSession();
  if (!session) redirect('/login');

  await connectDB();

  const [
    totalCitizens,
    totalOfficers,
    totalDepartments,
    totalApplications,
    pendingApps,
    underReviewApps,
    aiProcessingApps,
    aiFailedApps,
    draftsAwaitingApproval,
    approvedResponses,
    completedApps,
    recentApplications,
    recentUsers,
    recentAudits,
    deptSummary,
    urgentQueue,
  ] = await Promise.all([
    User.countDocuments({ role: 'CITIZEN' }),
    Officer.countDocuments(),
    Department.countDocuments(),
    RTIApplication.countDocuments(),
    RTIApplication.countDocuments({
      status: { $in: ['SUBMITTED', 'ASSIGNED'] },
    }),
    RTIApplication.countDocuments({ status: 'UNDER_REVIEW' }),
    RTIApplication.countDocuments({ aiProcessingStatus: 'PROCESSING' }),
    RTIApplication.countDocuments({ aiProcessingStatus: 'FAILED' }),
    RTIResponse.countDocuments({ status: { $in: ['DRAFT', 'EDITED'] } }),
    RTIResponse.countDocuments({ status: 'APPROVED' }),
    RTIApplication.countDocuments({
      status: { $in: ['RESPONDED', 'COMPLETED'] },
    }),
    RTIApplication.find()
      .populate('departmentId', 'name')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    User.find().sort({ createdAt: -1 }).limit(5).lean(),
    AuditLog.find()
      .populate('actorId', 'name email')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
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
      { $limit: 6 },
    ]),
    RTIApplication.find({
      priority: { $in: ['URGENT', 'HIGH'] },
      status: { $nin: ['RESPONDED', 'COMPLETED', 'REJECTED'] },
    })
      .sort({ createdAt: 1 })
      .limit(5)
      .lean(),
  ]);

  const kpis = [
    { label: 'Registered Citizens', value: totalCitizens, icon: Users },
    { label: 'Government Officers', value: totalOfficers, icon: ShieldCheck },
    { label: 'Departments', value: totalDepartments, icon: Building2 },
    { label: 'Total RTIs', value: totalApplications, icon: FolderOpen },
    { label: 'Pending RTIs', value: pendingApps, icon: Clock },
    { label: 'Under Review', value: underReviewApps, icon: Clock },
    { label: 'AI Processing', value: aiProcessingApps, icon: BrainCircuit },
    { label: 'AI Failed', value: aiFailedApps, icon: AlertTriangle },
    { label: 'Drafts Awaiting Approval', value: draftsAwaitingApproval, icon: Sparkles },
    { label: 'Approved Responses', value: approvedResponses, icon: CheckCircle2 },
    { label: 'Completed / Responded', value: completedApps, icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#12345A]">
            Super Admin Console
          </h1>
          <p className="text-sm text-slate-600">
            Real-time system overview across departments, officers, and RTI
            processing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/analytics">
            <Button variant="outline">Analytics</Button>
          </Link>
          <Link href="/admin/applications">
            <Button>
              Manage RTIs
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* 11 Real-time KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </CardTitle>
                <Icon className="h-4 w-4 text-[#12345A]" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-slate-900">{kpi.value}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Department Summary & Urgent Queue */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Department-Wise Application Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            {deptSummary.length === 0 ? (
              <p className="text-sm text-slate-500">No applications yet.</p>
            ) : (
              <div className="space-y-2.5">
                {deptSummary.map((d) => (
                  <div
                    key={String(d._id)}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-slate-800">
                      {String(d._id)}
                    </span>
                    <Badge>{d.count} RTIs</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Urgent &amp; High-Priority Queue
            </CardTitle>
          </CardHeader>
          <CardContent>
            {urgentQueue.length === 0 ? (
              <p className="text-sm text-slate-500">
                No urgent or high-priority pending RTIs.
              </p>
            ) : (
              <div className="space-y-2.5">
                {urgentQueue.map((app) => (
                  <div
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
                    <StatusBadge status={app.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent RTIs */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent RTI Applications</CardTitle>
          <Link href="/admin/applications">
            <Button variant="ghost" size="sm">
              View All
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recentApplications.length === 0 ? (
            <p className="text-sm text-slate-500">No applications yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>RTI Number</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentApplications.map((app) => {
                  const dept = app.departmentId as { name?: string } | undefined;
                  return (
                    <TableRow key={app._id.toString()}>
                      <TableCell className="font-mono text-xs font-semibold text-[#12345A]">
                        {app.rtiNumber}
                      </TableCell>
                      <TableCell>{app.applicantName}</TableCell>
                      <TableCell className="max-w-xs truncate font-medium">
                        {app.subject}
                      </TableCell>
                      <TableCell>{dept?.name || 'Unassigned'}</TableCell>
                      <TableCell>
                        <StatusBadge status={app.status} />
                      </TableCell>
                      <TableCell>{formatDate(app.createdAt)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Users & Recent Admin Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recently Registered Users</CardTitle>
            <Link href="/admin/users">
              <Button variant="ghost" size="sm">
                Manage Users
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5">
              {recentUsers.map((u) => (
                <div
                  key={u._id.toString()}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  <Badge variant="outline">{u.role}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              Recent Administrative Activity
            </CardTitle>
            <Link href="/admin/audit-logs">
              <Button variant="ghost" size="sm">
                Full Audit Log
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5">
              {recentAudits.map((log) => {
                const actor = log.actorId as { name?: string } | undefined;
                return (
                  <div
                    key={log._id.toString()}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {log.action}
                      </p>
                      <p className="text-slate-500">
                        {actor?.name || log.actorRole || 'System'} &bull;{' '}
                        {log.resourceType}
                      </p>
                    </div>
                    <span className="text-slate-400">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
