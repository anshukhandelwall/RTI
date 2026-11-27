'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  RTI_CATEGORIES,
  RTI_PRIORITIES,
  RTI_STATUSES,
} from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { Skeleton } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface AdminAppRow {
  _id: string;
  rtiNumber: string;
  applicantName: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  aiProcessingStatus?: string;
  createdAt: string;
  departmentId?: { _id: string; name: string };
  assignedOfficerId?: { _id: string; userId?: { name: string } };
}

interface OfficerOption {
  _id: string;
  userId?: { name: string };
  departmentId?: { name: string };
}

export default function AdminApplicationsPage() {
  const [applications, setApplications] = useState<AdminAppRow[]>([]);
  const [officers, setOfficers] = useState<OfficerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      if (priorityFilter !== 'ALL') params.set('priority', priorityFilter);

      const res = await fetch(`/api/applications?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setApplications(data.applications || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotal(data.pagination?.total || 0);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, categoryFilter, priorityFilter]);

  useEffect(() => {
    fetch('/api/admin/officers')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setOfficers(d.officers || []);
      });
  }, []);

  useEffect(() => {
    const t = setTimeout(loadApplications, 200);
    return () => clearTimeout(t);
  }, [loadApplications]);

  async function assignOfficer(appId: string, officerId: string) {
    if (!officerId) return;
    const res = await fetch(`/api/applications/${appId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignedOfficerId: officerId,
        note: 'Assigned/reassigned by Super Admin',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Failed to assign officer');
      return;
    }
    toast.success('Officer assigned successfully');
    loadApplications();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12345A]">
          RTI Application Management
        </h1>
        <p className="text-sm text-slate-600">
          Monitor all RTI applications, AI processing status, and officer
          assignments.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-3 md:grid-cols-5">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search RTI number, subject, or citizen..."
                className="pl-9"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All Statuses</option>
              {RTI_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>

            <Select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All Categories</option>
              {RTI_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>

            <Select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All Priorities</option>
              {RTI_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            All Applications ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>RTI Number</TableHead>
                    <TableHead>Citizen</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>AI Status</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Assign / Reassign Officer</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applications.map((app) => (
                    <TableRow key={app._id}>
                      <TableCell className="font-mono text-xs font-semibold text-[#12345A]">
                        {app.rtiNumber}
                      </TableCell>
                      <TableCell>{app.applicantName}</TableCell>
                      <TableCell>
                        {app.departmentId?.name || 'Unassigned'}
                      </TableCell>
                      <TableCell>{app.category}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{app.priority}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {app.aiProcessingStatus || 'PENDING'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={app.status} />
                      </TableCell>
                      <TableCell>{formatDate(app.createdAt)}</TableCell>
                      <TableCell className="min-w-[200px]">
                        <Select
                          value={app.assignedOfficerId?._id || ''}
                          onChange={(e) => assignOfficer(app._id, e.target.value)}
                          aria-label={`Assign officer for ${app.rtiNumber}`}
                        >
                          <option value="">-- Select Officer --</option>
                          {officers.map((o) => (
                            <option key={o._id} value={o._id}>
                              {o.userId?.name} ({o.departmentId?.name})
                            </option>
                          ))}
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
