'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Filter } from 'lucide-react';
import { RTI_STATUSES } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface ReportRow {
  _id: string;
  rtiNumber: string;
  applicantName: string;
  category: string;
  priority: string;
  status: string;
  createdAt: string;
  departmentId?: { name: string };
}

export default function AdminReportsPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [departmentId, setDepartmentId] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [departments, setDepartments] = useState<Array<{ _id: string; name: string }>>([]);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    completed: 0,
    pending: 0,
    rejected: 0,
  });

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    if (departmentId !== 'ALL') params.set('departmentId', departmentId);
    if (status !== 'ALL') params.set('status', status);
    return params.toString();
  }, [startDate, endDate, departmentId, status]);

  const loadReport = useCallback(async () => {
    const res = await fetch(`/api/admin/reports?${buildQuery()}`);
    if (!res.ok) return;
    const data = await res.json();
    setRows(data.applications || []);
    setSummary(data.summary || { total: 0, completed: 0, pending: 0, rejected: 0 });
  }, [buildQuery]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/departments?includeInactive=true').then((r) =>
        r.ok ? r.json() : null
      ),
      fetch('/api/admin/reports').then((r) => (r.ok ? r.json() : null)),
    ]).then(([deptData, reportData]) => {
      if (!active) return;
      if (deptData) setDepartments(deptData.departments || []);
      if (reportData) {
        setRows(reportData.applications || []);
        setSummary(
          reportData.summary || {
            total: 0,
            completed: 0,
            pending: 0,
            rejected: 0,
          }
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#12345A]">
            Reports &amp; CSV Export
          </h1>
          <p className="text-sm text-slate-600">
            Generate filtered administrative summaries and export authorized
            records to CSV.
          </p>
        </div>
        <a href={`/api/admin/reports?${buildQuery()}&format=csv`}>
          <Button>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </a>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-4 sm:grid-cols-5 items-end">
            <div className="space-y-1.5">
              <Label>Start Date</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>End Date</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="ALL">All Departments</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                {RTI_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                ))}
              </Select>
            </div>
            <Button onClick={loadReport}>
              <Filter className="h-4 w-4" />
              Apply Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">Total</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{summary.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-700">
              {summary.completed}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#F59E0B]">
              {summary.pending}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-slate-500">Rejected</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-600">
              {summary.rejected}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Report Preview ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>RTI Number</TableHead>
                <TableHead>Citizen</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r._id}>
                  <TableCell className="font-mono text-xs font-semibold text-[#12345A]">
                    {r.rtiNumber}
                  </TableCell>
                  <TableCell>{r.applicantName}</TableCell>
                  <TableCell>{r.departmentId?.name || 'Unassigned'}</TableCell>
                  <TableCell>{r.category}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell>{formatDate(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
