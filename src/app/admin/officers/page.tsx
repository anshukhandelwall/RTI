'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Loader2,
  UserPlus,
  Power,
  Search,
  Pencil,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface OfficerRow {
  _id: string;
  designation: string;
  employeeCode?: string;
  isAvailable: boolean;
  userId?: {
    _id: string;
    name: string;
    email: string;
    mobile?: string;
    isActive: boolean;
  };
  departmentId?: { _id: string; name: string; code: string };
  workload?: { totalAssigned: number; completed: number; pending: number };
}

interface DeptOption {
  _id: string;
  name: string;
  code: string;
}

export default function AdminOfficersPage() {
  const [officers, setOfficers] = useState<OfficerRow[]>([]);
  const [departments, setDepartments] = useState<DeptOption[]>([]);
  const [creating, setCreating] = useState(false);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  // Create Officer state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [designation, setDesignation] = useState(
    'Public Information Officer (PIO)'
  );
  const [employeeCode, setEmployeeCode] = useState('');

  // Details & Edit Modal state
  const [selectedOfficer, setSelectedOfficer] = useState<OfficerRow | null>(
    null
  );
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editEmployeeCode, setEditEmployeeCode] = useState('');
  const [editDepartmentId, setEditDepartmentId] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);

  const loadData = useCallback(async () => {
    const [offRes, deptRes] = await Promise.all([
      fetch('/api/admin/officers'),
      fetch('/api/departments?includeInactive=true'),
    ]);
    if (offRes.ok) {
      const d = await offRes.json();
      setOfficers(d.officers || []);
    }
    if (deptRes.ok) {
      const d = await deptRes.json();
      setDepartments(d.departments || []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/admin/officers').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/departments?includeInactive=true').then((r) =>
        r.ok ? r.json() : null
      ),
    ]).then(([offData, deptData]) => {
      if (!active) return;
      if (offData) setOfficers(offData.officers || []);
      if (deptData) setDepartments(deptData.departments || []);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredOfficers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return officers.filter((o) => {
      const matchesDept =
        deptFilter === 'ALL' || o.departmentId?._id === deptFilter;
      if (!matchesDept) return false;
      if (!q) return true;
      return (
        (o.userId?.name || '').toLowerCase().includes(q) ||
        (o.userId?.email || '').toLowerCase().includes(q) ||
        (o.employeeCode || '').toLowerCase().includes(q) ||
        (o.designation || '').toLowerCase().includes(q)
      );
    });
  }, [officers, search, deptFilter]);

  function openOfficerModal(officer: OfficerRow, startEditing = false) {
    setSelectedOfficer(officer);
    setEditName(officer.userId?.name || '');
    setEditEmail(officer.userId?.email || '');
    setEditMobile(officer.userId?.mobile || '');
    setEditDesignation(officer.designation || '');
    setEditEmployeeCode(officer.employeeCode || '');
    setEditDepartmentId(officer.departmentId?._id || '');
    setEditIsActive(officer.userId?.isActive ?? true);
    setIsEditing(startEditing);
  }

  function closeOfficerModal() {
    if (savingEdit) return;
    setSelectedOfficer(null);
    setIsEditing(false);
  }

  async function handleCreateOfficer(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/admin/officers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          password,
          departmentId,
          designation,
          employeeCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to create officer');
        return;
      }

      toast.success(`Officer account created for ${name}`);
      setName('');
      setEmail('');
      setPassword('');
      setEmployeeCode('');
      loadData();
    } catch {
      toast.error('Network error while creating officer');
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOfficer) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/officers/${selectedOfficer._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          email: editEmail,
          mobile: editMobile,
          designation: editDesignation,
          employeeCode: editEmployeeCode,
          departmentId: editDepartmentId,
          isActive: editIsActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update officer');
        return;
      }

      toast.success('Officer profile updated');
      setSelectedOfficer({
        ...data.officer,
        workload: selectedOfficer.workload,
      });
      setIsEditing(false);
      await loadData();
    } catch {
      toast.error('Network error while updating officer');
    } finally {
      setSavingEdit(false);
    }
  }

  async function toggleOfficerStatus(o: OfficerRow) {
    const nextActive = !(o.userId?.isActive ?? true);
    const res = await fetch(`/api/admin/officers/${o._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: nextActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Failed to update officer status');
      return;
    }
    toast.success(
      `Officer ${o.userId?.name} ${nextActive ? 'activated' : 'deactivated'}`
    );
    loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12345A]">
          Officer Management
        </h1>
        <p className="text-sm text-slate-600">
          Create Public Information Officer accounts, assign departments, and
          monitor workload.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Officer Account</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateOfficer}
            className="grid gap-4 sm:grid-cols-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="offName">Full Name *</Label>
              <Input
                id="offName"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offEmail">Email *</Label>
              <Input
                id="offEmail"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offPass">Initial Password *</Label>
              <Input
                id="offPass"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offDept">Department *</Label>
              <Select
                id="offDept"
                required
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offDesig">Designation *</Label>
              <Input
                id="offDesig"
                required
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offCode">Employee Code</Label>
              <Input
                id="offCode"
                placeholder="e.g., PIO-EDU-01"
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <Button type="submit" disabled={creating}>
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Create Officer
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Search & Department Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by officer name, email, designation, or code..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter by department"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Officers ({filteredOfficers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredOfficers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No officers match your current filters.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Officer</TableHead>
                  <TableHead>Employee Code</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Workload (Assigned / Done / Pending)</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOfficers.map((o) => {
                  const active = o.userId?.isActive ?? true;
                  return (
                    <TableRow
                      key={o._id}
                      onClick={() => openOfficerModal(o, false)}
                      className="cursor-pointer"
                    >
                      <TableCell>
                        <p className="font-medium text-[#12345A] hover:underline">
                          {o.userId?.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {o.userId?.email}
                        </p>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {o.employeeCode || '—'}
                      </TableCell>
                      <TableCell>{o.departmentId?.name || '—'}</TableCell>
                      <TableCell>{o.designation}</TableCell>
                      <TableCell>
                        <span className="text-xs font-medium text-slate-700">
                          {o.workload?.totalAssigned || 0} /{' '}
                          {o.workload?.completed || 0} /{' '}
                          {o.workload?.pending || 0}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={active ? 'success' : 'destructive'}>
                          {active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className="text-right space-x-2 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openOfficerModal(o, true)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleOfficerStatus(o)}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Officer Details & Edit Modal */}
      {selectedOfficer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#12345A]">
                  {isEditing ? 'Edit Officer' : 'Officer Details'}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedOfficer.userId?.name} ({selectedOfficer.userId?.email})
                </p>
              </div>
              <button
                type="button"
                onClick={closeOfficerModal}
                disabled={savingEdit}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isEditing ? (
              <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="editOffName">Full Name *</Label>
                    <Input
                      id="editOffName"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editOffEmail">Email *</Label>
                    <Input
                      id="editOffEmail"
                      type="email"
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editOffPhone">Phone Number</Label>
                    <Input
                      id="editOffPhone"
                      placeholder="+91 9876543210"
                      value={editMobile}
                      onChange={(e) => setEditMobile(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editOffCode">Employee Code</Label>
                    <Input
                      id="editOffCode"
                      value={editEmployeeCode}
                      onChange={(e) => setEditEmployeeCode(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="editOffDesig">Designation *</Label>
                    <Input
                      id="editOffDesig"
                      required
                      value={editDesignation}
                      onChange={(e) => setEditDesignation(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editOffDept">Department *</Label>
                    <Select
                      id="editOffDept"
                      required
                      value={editDepartmentId}
                      onChange={(e) => setEditDepartmentId(e.target.value)}
                    >
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editOffStatus">Account Status</Label>
                    <Select
                      id="editOffStatus"
                      value={editIsActive ? 'true' : 'false'}
                      onChange={(e) =>
                        setEditIsActive(e.target.value === 'true')
                      }
                    >
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openOfficerModal(selectedOfficer, false)}
                    disabled={savingEdit}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingEdit}>
                    {savingEdit && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Save Changes
                  </Button>
                </div>
              </form>
            ) : (
              <div className="mt-4 space-y-4 text-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Full Name</p>
                    <p className="font-medium text-slate-900">
                      {selectedOfficer.userId?.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Email</p>
                    <p className="text-slate-700">
                      {selectedOfficer.userId?.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Phone Number</p>
                    <p className="text-slate-700">
                      {selectedOfficer.userId?.mobile || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Employee Code</p>
                    <p className="font-mono text-slate-700">
                      {selectedOfficer.employeeCode || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Department</p>
                    <p className="font-medium text-slate-900">
                      {selectedOfficer.departmentId?.name || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Account Status</p>
                    <Badge
                      variant={
                        selectedOfficer.userId?.isActive ?? true
                          ? 'success'
                          : 'destructive'
                      }
                      className="mt-1"
                    >
                      {selectedOfficer.userId?.isActive ?? true
                        ? 'Active'
                        : 'Inactive'}
                    </Badge>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Designation</p>
                    <p className="text-slate-700">
                      {selectedOfficer.designation}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">
                      RTI Workload (Assigned / Completed / Pending)
                    </p>
                    <p className="font-medium text-slate-900">
                      {selectedOfficer.workload?.totalAssigned || 0} /{' '}
                      {selectedOfficer.workload?.completed || 0} /{' '}
                      {selectedOfficer.workload?.pending || 0}
                    </p>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeOfficerModal}
                  >
                    Close
                  </Button>
                  <Button type="button" onClick={() => setIsEditing(true)}>
                    <Pencil className="h-4 w-4" />
                    Edit Officer
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
