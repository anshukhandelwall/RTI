import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import '@/models/Department';
import { formatDate } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  FilePlus2,
  FolderOpen,
  Clock,
  CheckCircle2,
  FileSearch,
  ArrowRight,
} from 'lucide-react';

export default async function CitizenDashboardPage() {
  const session = await getSession();
  if (!session) redirect('/login');

  await connectDB();

  const [total, pending, underReview, completed, recentApps] = await Promise.all([
    RTIApplication.countDocuments({ citizenId: session.userId }),
    RTIApplication.countDocuments({
      citizenId: session.userId,
      status: { $in: ['SUBMITTED', 'AI_PROCESSING', 'ASSIGNED'] },
    }),
    RTIApplication.countDocuments({
      citizenId: session.userId,
      status: {
        $in: [
          'UNDER_REVIEW',
          'DRAFT_GENERATED',
          'APPROVED',
          'ADDITIONAL_INFORMATION_REQUIRED',
        ],
      },
    }),
    RTIApplication.countDocuments({
      citizenId: session.userId,
      status: { $in: ['RESPONDED', 'COMPLETED'] },
    }),
    RTIApplication.find({ citizenId: session.userId })
      .populate('departmentId', 'name')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#12345A]">
            Welcome, {session.name}
          </h1>
          <p className="text-sm text-slate-600">
            Submit new Right to Information requests and monitor their status.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/citizen/track">
            <Button variant="outline">
              <FileSearch className="h-4 w-4" />
              Track RTI
            </Button>
          </Link>
          <Link href="/citizen/submit">
            <Button>
              <FilePlus2 className="h-4 w-4" />
              Submit New RTI
            </Button>
          </Link>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Total Applications
            </CardTitle>
            <FolderOpen className="h-4 w-4 text-[#12345A]" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{total}</p>
            <p className="mt-1 text-xs text-slate-500">All submitted RTIs</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Pending Applications
            </CardTitle>
            <Clock className="h-4 w-4 text-[#F59E0B]" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{pending}</p>
            <p className="mt-1 text-xs text-slate-500">
              Submitted or awaiting assignment
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Under Review
            </CardTitle>
            <FileSearch className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{underReview}</p>
            <p className="mt-1 text-xs text-slate-500">
              Being reviewed by officer
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Completed Applications
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">{completed}</p>
            <p className="mt-1 text-xs text-slate-500">
              Official responses delivered
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recently Submitted Applications */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recently Submitted Applications</CardTitle>
            <p className="mt-1 text-sm text-slate-500">
              Your latest 5 RTI submissions
            </p>
          </div>
          <Link href="/citizen/applications">
            <Button variant="ghost" size="sm">
              View All
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recentApps.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
              <FolderOpen className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-800">
                No RTI applications submitted yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Click &ldquo;Submit New RTI&rdquo; to file your first application.
              </p>
              <Link href="/citizen/submit" className="mt-4 inline-block">
                <Button size="sm">Submit New RTI</Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>RTI Number</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentApps.map((app) => {
                  const dept = app.departmentId as { name?: string } | undefined;
                  return (
                    <TableRow key={app._id.toString()}>
                      <TableCell className="font-mono text-xs font-semibold text-[#12345A]">
                        {app.rtiNumber}
                      </TableCell>
                      <TableCell className="max-w-xs truncate font-medium">
                        {app.subject}
                      </TableCell>
                      <TableCell>{dept?.name || 'General / Pending'}</TableCell>
                      <TableCell>{formatDate(app.createdAt)}</TableCell>
                      <TableCell>
                        <StatusBadge status={app.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/citizen/applications/${app._id.toString()}`}>
                          <Button variant="outline" size="sm">
                            View Details
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
