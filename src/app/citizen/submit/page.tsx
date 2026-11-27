'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  FileUp,
  Loader2,
  Send,
  Trash2,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { RTI_CATEGORIES } from '@/lib/constants';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';

const submitSchema = z.object({
  applicantName: z.string().trim().min(2, 'Applicant name is required').max(120),
  email: z.string().trim().email('Please enter a valid email'),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,15}$/, 'Please enter a valid mobile number'),
  address: z
    .string()
    .trim()
    .min(5, 'Complete address must be at least 5 characters')
    .max(500),
  state: z.string().trim().min(2, 'State is required').max(100),
  district: z.string().trim().min(2, 'District is required').max(100),
  pinCode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, 'Please enter a valid 6-digit PIN code'),
  departmentId: z.string().optional(),
  category: z.enum(RTI_CATEGORIES),
  subject: z
    .string()
    .trim()
    .min(5, 'Subject must be at least 5 characters')
    .max(250),
  question: z
    .string()
    .trim()
    .min(20, 'Detailed RTI question must be at least 20 characters')
    .max(5000),
});

type SubmitFormValues = z.infer<typeof submitSchema>;

interface DepartmentOption {
  _id: string;
  name: string;
  code: string;
}

interface UploadedAttachment {
  fileName: string;
  fileUrl: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  fileSize: number;
}

export default function SubmitRTIPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedLock, setSubmittedLock] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubmitFormValues>({
    resolver: zodResolver(submitSchema),
    defaultValues: {
      applicantName: '',
      email: '',
      mobile: '',
      address: '',
      state: '',
      district: '',
      pinCode: '',
      departmentId: '',
      category: 'Other',
      subject: '',
      question: '',
    },
  });

  useEffect(() => {
    async function loadInitialData() {
      try {
        const [meRes, deptRes] = await Promise.all([
          fetch('/api/auth/me'),
          fetch('/api/departments'),
        ]);

        if (meRes.ok) {
          const meData = await meRes.json();
          const u = meData.user;
          reset({
            applicantName: u.name || '',
            email: u.email || '',
            mobile: u.mobile || '',
            address: u.address || '',
            state: u.state || '',
            district: u.district || '',
            pinCode: u.pinCode || '',
            departmentId: '',
            category: 'Other',
            subject: '',
            question: '',
          });
        }

        if (deptRes.ok) {
          const deptData = await deptRes.json();
          setDepartments(deptData.departments || []);
        }
      } catch {
        toast.error('Failed to load profile or department list');
      }
    }

    loadInitialData();
  }, [reset]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (attachments.length + files.length > 5) {
      toast.error('You can upload a maximum of 5 supporting documents.');
      return;
    }

    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || `Failed to upload ${file.name}`);
          continue;
        }
        setAttachments((prev) => [...prev, data.attachment]);
        toast.success(`Uploaded ${data.attachment.fileName}`);
      }
    } catch {
      toast.error('Error uploading supporting document');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function removeAttachment(fileUrl: string) {
    setAttachments((prev) => prev.filter((a) => a.fileUrl !== fileUrl));
  }

  async function onSubmit(values: SubmitFormValues) {
    if (submittedLock) return;
    setServerError(null);
    setSubmittedLock(true);

    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          attachments,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Failed to submit RTI application.';
        setServerError(msg);
        toast.error(msg);
        setSubmittedLock(false);
        return;
      }

      toast.success(
        `RTI Application Submitted! Number: ${data.application.rtiNumber}`
      );
      router.push(`/citizen/applications/${data.application._id}`);
      router.refresh();
    } catch {
      const msg = 'Network error while submitting application.';
      setServerError(msg);
      toast.error(msg);
      setSubmittedLock(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12345A]">
          Submit RTI Application
        </h1>
        <p className="text-sm text-slate-600">
          Complete all required fields below. A unique RTI tracking number will
          be generated upon submission.
        </p>
      </div>

      {serverError && <Alert variant="destructive">{serverError}</Alert>}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        {/* Section 1: Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle>1. Personal Information</CardTitle>
            <CardDescription>
              Applicant contact and correspondence details
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="applicantName">Applicant Name *</Label>
              <Input id="applicantName" {...register('applicantName')} />
              {errors.applicantName && (
                <p className="text-xs text-red-600">
                  {errors.applicantName.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input id="email" type="email" {...register('email')} />
              {errors.email && (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="mobile">Mobile Number *</Label>
              <Input
                id="mobile"
                placeholder="+91 9876543210"
                {...register('mobile')}
              />
              {errors.mobile && (
                <p className="text-xs text-red-600">{errors.mobile.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="pinCode">PIN Code *</Label>
              <Input
                id="pinCode"
                placeholder="6-digit PIN code"
                maxLength={6}
                {...register('pinCode')}
              />
              {errors.pinCode && (
                <p className="text-xs text-red-600">{errors.pinCode.message}</p>
              )}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address">Complete Address *</Label>
              <Input
                id="address"
                placeholder="House/Flat No., Street, Locality"
                {...register('address')}
              />
              {errors.address && (
                <p className="text-xs text-red-600">{errors.address.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="state">State *</Label>
              <Input
                id="state"
                placeholder="e.g., Maharashtra"
                {...register('state')}
              />
              {errors.state && (
                <p className="text-xs text-red-600">{errors.state.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="district">District *</Label>
              <Input
                id="district"
                placeholder="e.g., Pune"
                {...register('district')}
              />
              {errors.district && (
                <p className="text-xs text-red-600">
                  {errors.district.message}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Section 2: RTI Information */}
        <Card>
          <CardHeader>
            <CardTitle>2. RTI Information</CardTitle>
            <CardDescription>
              Specify the public authority, category, and your detailed query
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="departmentId">Select Department</Label>
                <Select id="departmentId" {...register('departmentId')}>
                  <option value="">-- Let Department Be Assigned --</option>
                  {departments.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Application Category *</Label>
                <Select id="category" {...register('category')}>
                  {RTI_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subject">RTI Subject *</Label>
              <Input
                id="subject"
                placeholder="Brief subject of your information request"
                {...register('subject')}
              />
              {errors.subject && (
                <p className="text-xs text-red-600">{errors.subject.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="question">Detailed RTI Question *</Label>
              <Textarea
                id="question"
                rows={6}
                placeholder="Clearly state the specific information you are requesting (minimum 20 characters)..."
                {...register('question')}
              />
              {errors.question && (
                <p className="text-xs text-red-600">
                  {errors.question.message}
                </p>
              )}
            </div>

            {/* Supporting Documents */}
            <div className="space-y-2">
              <Label htmlFor="documents">
                Supporting Documents (Optional — PDF, JPG, PNG, max 5 MB each)
              </Label>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileUp className="h-4 w-4 text-[#12345A]" />
                  )}
                  <span>{uploading ? 'Uploading...' : 'Choose Files'}</span>
                  <input
                    id="documents"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    multiple
                    className="hidden"
                    onChange={handleFileUpload}
                    disabled={uploading || isSubmitting}
                  />
                </label>
                <span className="text-xs text-slate-500">
                  {attachments.length}/5 files attached
                </span>
              </div>

              {attachments.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {attachments.map((att) => (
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
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAttachment(att.fileUrl)}
                        className="text-slate-400 hover:text-red-600"
                        aria-label={`Remove ${att.fileName}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            disabled={isSubmitting || submittedLock}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || submittedLock || uploading}
          >
            {isSubmitting || submittedLock ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Submitting Application...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Submit RTI Application
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
