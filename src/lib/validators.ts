import mongoose from 'mongoose';
import { z } from 'zod';
import { RTI_CATEGORIES, RTI_PRIORITIES, RTI_STATUSES } from '@/models/RTIApplication';

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters'),
  email: z
    .string()
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password cannot exceed 100 characters'),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,15}$/, 'Please provide a valid mobile number')
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal('')),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  district: z.string().trim().max(100).optional().or(z.literal('')),
  pinCode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, 'Please enter a valid 6-digit PIN code')
    .optional()
    .or(z.literal('')),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const selfProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,15}$/, 'Please provide a valid mobile number')
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal('')),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  district: z.string().trim().max(100).optional().or(z.literal('')),
  pinCode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, 'Please enter a valid 6-digit PIN code')
    .optional()
    .or(z.literal('')),
});

export const adminUserUpdateSchema = selfProfileUpdateSchema.extend({
  role: z.enum(['CITIZEN', 'OFFICER', 'SUPER_ADMIN']).optional(),
  isActive: z.boolean().optional(),
});

export const departmentCreateSchema = z.object({
  name: z.string().trim().min(2, 'Department name is required').max(150),
  code: z
    .string()
    .trim()
    .min(2, 'Department code is required')
    .max(20)
    .toUpperCase(),
  description: z.string().trim().max(1000).optional(),
  categories: z.array(z.string().trim()).optional(),
  contactEmail: z
    .string()
    .trim()
    .email('Invalid contact email')
    .optional()
    .or(z.literal('')),
  contactNumber: z.string().trim().max(25).optional().or(z.literal('')),
  headOfficerId: z.string().trim().optional().or(z.literal('')),
  isActive: z.boolean().optional(),
});

export const departmentUpdateSchema = departmentCreateSchema.partial();

export const officerCreateSchema = z.object({
  name: z.string().trim().min(2, 'Officer name is required').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  departmentId: z.string().trim().min(1, 'Department is required'),
  designation: z.string().trim().min(2, 'Designation is required').max(120),
  employeeCode: z.string().trim().max(50).optional().or(z.literal('')),
  mobile: z.string().trim().max(20).optional().or(z.literal('')),
});

export const officerUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
  email: z.string().trim().email('Valid email is required').toLowerCase().optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,15}$/, 'Please provide a valid phone number')
    .optional()
    .or(z.literal('')),
  departmentId: z.string().trim().optional(),
  designation: z.string().trim().min(2).max(120).optional(),
  employeeCode: z.string().trim().max(50).optional().or(z.literal('')),
  isAvailable: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const attachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  fileUrl: z.string().trim().min(1).max(500),
  mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  fileSize: z.number().int().positive().max(5 * 1024 * 1024),
});

export const applicationCreateSchema = z.object({
  applicantName: z.string().trim().min(2, 'Applicant name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,15}$/, 'Please enter a valid mobile number'),
  address: z.string().trim().min(5, 'Complete address is required').max(500),
  state: z.string().trim().min(2, 'State is required').max(100),
  district: z.string().trim().min(2, 'District is required').max(100),
  pinCode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, 'Please enter a valid 6-digit PIN code'),
  departmentId: z.string().trim().optional().or(z.literal('')),
  subject: z.string().trim().min(5, 'Subject must be at least 5 characters').max(250),
  question: z
    .string()
    .trim()
    .min(20, 'Detailed RTI question must be at least 20 characters')
    .max(5000),
  category: z.enum(RTI_CATEGORIES).optional(),
  priority: z.enum(RTI_PRIORITIES).optional(),
  attachments: z.array(attachmentSchema).max(5).optional(),
});

export const applicationUpdateSchema = z.object({
  status: z.enum(RTI_STATUSES).optional(),
  priority: z.enum(RTI_PRIORITIES).optional(),
  category: z.enum(RTI_CATEGORIES).optional(),
  departmentId: z.string().trim().optional(),
  assignedOfficerId: z.string().trim().optional(),
  note: z.string().trim().max(500).optional(),
});
