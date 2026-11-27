'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Loader2, Power, Trash2, Pencil, X } from 'lucide-react';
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

interface DepartmentItem {
  _id: string;
  name: string;
  code: string;
  description?: string;
  categories?: string[] | null;
  contactEmail?: string;
  contactNumber?: string;
  isActive?: boolean;
}

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [categoriesText, setCategoriesText] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');

  // Department Details & Edit Modal State
  const [selectedDept, setSelectedDept] = useState<DepartmentItem | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategoriesText, setEditCategoriesText] = useState('');
  const [editContactEmail, setEditContactEmail] = useState('');
  const [editContactNumber, setEditContactNumber] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);

  function openDepartmentModal(dept: DepartmentItem, startEditing = false) {
    setSelectedDept(dept);
    setEditName(dept.name || '');
    setEditCode(dept.code || '');
    setEditDescription(dept.description || '');
    setEditCategoriesText(
      Array.isArray(dept.categories) ? dept.categories.join(', ') : ''
    );
    setEditContactEmail(dept.contactEmail || '');
    setEditContactNumber(dept.contactNumber || '');
    setEditIsActive(dept.isActive ?? true);
    setIsEditing(startEditing);
  }

  function closeDepartmentModal() {
    if (savingEdit) return;
    setSelectedDept(null);
    setIsEditing(false);
  }

  const loadDepartments = useCallback(async () => {
    try {
      const res = await fetch('/api/departments?includeInactive=true');
      if (!res.ok) return;
      const data = await res.json();
      setDepartments(data.departments || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const categories = categoriesText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      const res = await fetch('/api/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          code,
          description,
          categories,
          contactEmail,
          contactNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to create department');
        return;
      }

      toast.success(`Department "${data.department.name}" created`);
      setName('');
      setCode('');
      setDescription('');
      setCategoriesText('');
      setContactEmail('');
      setContactNumber('');
      loadDepartments();
    } catch {
      toast.error('Network error while creating department');
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDept) return;
    setSavingEdit(true);
    try {
      const categories = editCategoriesText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      const res = await fetch(`/api/departments/${selectedDept._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          code: editCode,
          description: editDescription,
          categories,
          contactEmail: editContactEmail,
          contactNumber: editContactNumber,
          isActive: editIsActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update department');
        return;
      }

      toast.success(`Department "${data.department.name}" updated`);
      setSelectedDept(data.department);
      setIsEditing(false);
      await loadDepartments();
    } catch {
      toast.error('Network error while updating department');
    } finally {
      setSavingEdit(false);
    }
  }

  async function toggleStatus(dept: DepartmentItem) {
    const res = await fetch(`/api/departments/${dept._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !dept.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Failed to update department status');
      return;
    }
    toast.success(
      `${dept.name} ${!dept.isActive ? 'activated' : 'deactivated'}`
    );
    loadDepartments();
  }

  async function handleDelete(dept: DepartmentItem) {
    const res = await fetch(`/api/departments/${dept._id}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'Cannot delete department');
      return;
    }
    toast.success('Department deleted');
    loadDepartments();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12345A]">
          Department Management
        </h1>
        <p className="text-sm text-slate-600">
          Create and manage government departments used for RTI routing.
        </p>
      </div>

      {/* Create Department Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add New Department</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="deptName">Department Name *</Label>
              <Input
                id="deptName"
                required
                placeholder="e.g., Department of School Education"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deptCode">Code *</Label>
              <Input
                id="deptCode"
                required
                placeholder="e.g., EDU"
                className="uppercase"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deptCats">Categories (comma-separated)</Label>
              <Input
                id="deptCats"
                placeholder="Education, Government Schemes"
                value={categoriesText}
                onChange={(e) => setCategoriesText(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deptEmail">Contact Email</Label>
              <Input
                id="deptEmail"
                type="email"
                placeholder="pio@dept.demo"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deptPhone">Contact Number</Label>
              <Input
                id="deptPhone"
                placeholder="+91 11-23456789"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deptDesc">Description</Label>
              <Input
                id="deptDesc"
                placeholder="Department responsibilities..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <Button type="submit" disabled={creating}>
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Create Department
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Departments Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Departments ({departments.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-slate-500">Loading departments...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Categories</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((d) => {
                  const categories = Array.isArray(d.categories)
                    ? d.categories
                    : [];
                  const active = d.isActive ?? true;
                  return (
                    <TableRow
                      key={d._id}
                      onClick={() => openDepartmentModal(d, false)}
                      className="cursor-pointer"
                    >
                      <TableCell className="font-mono text-xs font-bold text-[#12345A]">
                        {d.code || '—'}
                      </TableCell>
                      <TableCell className="font-medium text-[#12345A] hover:underline">
                        {d.name}
                      </TableCell>
                      <TableCell>
                        {categories.length === 0 ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {categories.map((c) => (
                              <Badge key={c} variant="outline">
                                {c}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {d.contactEmail || d.contactNumber || '—'}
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
                          onClick={() => openDepartmentModal(d, true)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleStatus({ ...d, isActive: active })}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {active ? 'Deactivate' : 'Activate'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => handleDelete(d)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {/* Department Details & Edit Modal */}
      {selectedDept && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#12345A]">
                  {isEditing ? 'Edit Department' : 'Department Details'}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedDept.name} ({selectedDept.code})
                </p>
              </div>
              <button
                type="button"
                onClick={closeDepartmentModal}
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
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="editDeptName">Department Name *</Label>
                    <Input
                      id="editDeptName"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editDeptCode">Department Code *</Label>
                    <Input
                      id="editDeptCode"
                      required
                      className="uppercase"
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editDeptStatus">Status</Label>
                    <Select
                      id="editDeptStatus"
                      value={editIsActive ? 'true' : 'false'}
                      onChange={(e) => setEditIsActive(e.target.value === 'true')}
                    >
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="editDeptCats">
                      Categories (comma-separated)
                    </Label>
                    <Input
                      id="editDeptCats"
                      placeholder="Education, Government Schemes"
                      value={editCategoriesText}
                      onChange={(e) => setEditCategoriesText(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editDeptEmail">Contact Email</Label>
                    <Input
                      id="editDeptEmail"
                      type="email"
                      value={editContactEmail}
                      onChange={(e) => setEditContactEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editDeptPhone">Contact Number</Label>
                    <Input
                      id="editDeptPhone"
                      value={editContactNumber}
                      onChange={(e) => setEditContactNumber(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="editDeptDesc">Description</Label>
                    <Input
                      id="editDeptDesc"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openDepartmentModal(selectedDept, false)}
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
                    <p className="text-xs text-slate-500">Department Name</p>
                    <p className="font-medium text-slate-900">
                      {selectedDept.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Department Code</p>
                    <p className="font-mono font-semibold text-[#12345A]">
                      {selectedDept.code}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <Badge
                      variant={
                        selectedDept.isActive ?? true ? 'success' : 'destructive'
                      }
                      className="mt-1"
                    >
                      {selectedDept.isActive ?? true ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Contact</p>
                    <p className="text-slate-700">
                      {selectedDept.contactEmail ||
                        selectedDept.contactNumber ||
                        '—'}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Description</p>
                    <p className="text-slate-700">
                      {selectedDept.description || '—'}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Categories</p>
                    {(selectedDept.categories ?? []).length === 0 ? (
                      <p className="text-slate-400">No categories assigned</p>
                    ) : (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {(selectedDept.categories ?? []).map((c) => (
                          <Badge key={c} variant="outline">
                            {c}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeDepartmentModal}
                  >
                    Close
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setIsEditing(true)}
                  >
                    <Pencil className="h-4 w-4" />
                    Edit Department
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
