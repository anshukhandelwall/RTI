import { Badge } from '@/components/ui/badge';

const STATUS_CONFIG: Record<
  string,
  {
    label: string;
    variant: 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline';
  }
> = {
  SUBMITTED: { label: 'Submitted', variant: 'outline' },
  AI_PROCESSING: { label: 'AI Processing', variant: 'secondary' },
  ASSIGNED: { label: 'Assigned', variant: 'default' },
  UNDER_REVIEW: { label: 'Under Review', variant: 'warning' },
  DRAFT_GENERATED: { label: 'Draft Generated', variant: 'secondary' },
  APPROVED: { label: 'Approved', variant: 'success' },
  RESPONDED: { label: 'Responded', variant: 'success' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
  ADDITIONAL_INFORMATION_REQUIRED: {
    label: 'Info Required',
    variant: 'warning',
  },
  TRANSFERRED: { label: 'Transferred', variant: 'outline' },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    variant: 'outline' as const,
  };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
