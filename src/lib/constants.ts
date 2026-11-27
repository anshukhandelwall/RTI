export const RTI_CATEGORIES = [
  'Education',
  'Healthcare',
  'Agriculture',
  'Transportation',
  'Electricity',
  'Water Supply',
  'Municipal Services',
  'Police and Public Safety',
  'Government Schemes',
  'Other',
] as const;

export type RTICategory = (typeof RTI_CATEGORIES)[number];

export const RTI_STATUSES = [
  'SUBMITTED',
  'AI_PROCESSING',
  'ASSIGNED',
  'UNDER_REVIEW',
  'DRAFT_GENERATED',
  'APPROVED',
  'RESPONDED',
  'COMPLETED',
  'REJECTED',
  'ADDITIONAL_INFORMATION_REQUIRED',
  'TRANSFERRED',
] as const;

export type RTIStatus = (typeof RTI_STATUSES)[number];

export const RTI_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type RTIPriority = (typeof RTI_PRIORITIES)[number];
