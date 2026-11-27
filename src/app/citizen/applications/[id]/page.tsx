import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { RTIResponse } from '@/models/RTIResponse';
import { isValidObjectId } from '@/lib/validators';
import { formatDate, formatDateTime } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/ui/status-badge';
import { Button } from '@/components/ui/button';
import {
  ArrowLeft,
  BrainCircuit,
  Calendar,
  FileText,
  Download,
  Clock,
} from 'lucide-react';

export default async function CitizenApplicationDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect('/login');

  const { id } = await params;
  if (!isValidObjectId(id)) {
    notFound();
  }

  await connectDB();

  const application = await RTIApplication.findById(id)
    .populate('departmentId', 'name code')
    .lean();

  if (!application) {
    notFound();
  }

  // Enforce citizen ownership on the server side
  if (application.citizenId.toString() !== session.userId) {
    redirect('/citizen/applications');
  }

  const department = application.departmentId as
    | { name?: string; code?: string }
    | undefined;

  const officialResponse =
    application.status === 'RESPONDED' || application.status === 'COMPLETED'
      ? await RTIResponse.findOne({
          applicationId: application._id,
          status: 'SENT',
        })
          .populate('reviewedByOfficerId', 'designation')
          .select('finalResponse sentAt reviewedByOfficerId')
          .lean()
      : null;

  const officerDesignation = (
    officialResponse?.reviewedByOfficerId as
      | { designation?: string }
      | undefined
  )?.designation;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/citizen/applications"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#12345A]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Applications
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold text-[#12345A]">
              {application.rtiNumber}
            </h1>
            <StatusBadge status={application.status} />
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Calendar className="h-4 w-4" />
          <span>Submitted: {formatDateTime(application.createdAt)}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Subject & Original Question */}
          <Card>
            <CardHeader>
              <CardTitle>{application.subject}</CardTitle>
              <div className="flex flex-wrap gap-2 pt-1">
                <Badge variant="outline">{application.category}</Badge>
                <Badge variant="secondary">
                  {department?.name
                    ? `${department.name} (${department.code})`
                    : 'Department Pending Assignment'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Original RTI Question
                </h3>
                <div className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                  {application.question}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Supporting Documents
                </h3>
                {application.attachments.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">
                    No supporting documents attached.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {application.attachments.map((att) => (
                      <li
                        key={att.fileUrl}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <FileText className="h-4 w-4 text-[#12345A] shrink-0" />
                          <span className="truncate font-medium text-slate-800">
                            {att.fileName}
                          </span>
                          <span className="text-xs text-slate-500">
                            ({Math.round(att.fileSize / 1024)} KB)
                          </span>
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
                )}
              </div>
            </CardContent>
          </Card>

          {/* Official Officer-Approved Response (Visible ONLY after SENT) */}
          {officialResponse?.finalResponse && (
            <Card className="border-emerald-200 bg-emerald-50/40">
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Badge variant="success" className="mb-1.5">
                    Official Response Dispatched
                  </Badge>
                  <CardTitle className="text-base text-emerald-950">
                    Official Department Response
                  </CardTitle>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {officerDesignation || 'Public Information Officer (PIO)'} &bull;{' '}
                    {department?.name || 'Government Department'} &bull; Sent{' '}
                    {formatDateTime(officialResponse.sentAt)}
                  </p>
                </div>
                <a
                  href={`/api/applications/${application._id.toString()}/response?download=1`}
                >
                  <Button variant="outline" size="sm">
                    <Download className="h-3.5 w-3.5" />
                    Download Response
                  </Button>
                </a>
              </CardHeader>
              <CardContent>
                <div className="whitespace-pre-wrap rounded-lg border border-emerald-200 bg-white p-4 text-sm leading-relaxed text-slate-800">
                  {officialResponse.finalResponse}
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Processing & Department Assignment Progress (Citizen-safe view only) */}
          <Card>
            <CardHeader className="flex flex-row items-center gap-3 pb-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12345A]/10 text-[#12345A]">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">
                  Processing &amp; Routing Status
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Automated categorization and department routing progress
                </p>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">AI Processing Status</p>
                <Badge
                  variant={
                    application.aiProcessingStatus === 'COMPLETED'
                      ? 'success'
                      : application.aiProcessingStatus === 'FAILED'
                        ? 'destructive'
                        : 'secondary'
                  }
                  className="mt-1"
                >
                  {application.aiProcessingStatus || 'PENDING'}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-slate-500">Detected Category</p>
                <p className="mt-1 font-medium text-slate-900">
                  {application.category}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Department Assignment</p>
                <p className="mt-1 font-medium text-slate-900">
                  {department?.name || 'Pending Assignment'}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Status History Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Status History Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-5 border-l-2 border-slate-200 pl-5">
                {application.statusHistory
                  .slice()
                  .reverse()
                  .map((entry, idx) => (
                    <li key={idx} className="relative">
                      <span className="absolute -left-[27px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#12345A] ring-4 ring-white" />
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={entry.status} />
                        <span className="text-xs text-slate-500">
                          {formatDateTime(entry.changedAt)}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="mt-1 text-sm text-slate-700">
                          {entry.note}
                        </p>
                      )}
                    </li>
                  ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar: Applicant Info & Statutory Due Date */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Applicant Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-slate-500">Name</p>
                <p className="font-medium text-slate-900">
                  {application.applicantName}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-medium text-slate-900">{application.email}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Mobile</p>
                <p className="font-medium text-slate-900">
                  {application.mobile}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Address</p>
                <p className="font-medium text-slate-900">
                  {application.address}, {application.district},{' '}
                  {application.state} - {application.pinCode}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center gap-2 pb-2">
              <Clock className="h-4 w-4 text-[#F59E0B]" />
              <CardTitle className="text-base">Statutory Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Submitted On</span>
                <span className="font-medium">
                  {formatDate(application.createdAt)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Target Due Date</span>
                <span className="font-medium text-[#12345A]">
                  {formatDate(application.dueDate)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
