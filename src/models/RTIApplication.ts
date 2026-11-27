import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  RTI_CATEGORIES,
  RTI_STATUSES,
  RTI_PRIORITIES,
  type RTICategory,
  type RTIStatus,
  type RTIPriority,
} from '@/lib/constants';

export {
  RTI_CATEGORIES,
  RTI_STATUSES,
  RTI_PRIORITIES,
  type RTICategory,
  type RTIStatus,
  type RTIPriority,
};

export interface IAttachment {
  fileName: string;
  fileUrl: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: Date;
}

export interface IStatusHistoryEntry {
  status: RTIStatus;
  changedBy: Types.ObjectId;
  changedByRole: string;
  note?: string;
  changedAt: Date;
}

export interface IRTIApplication extends Document {
  rtiNumber: string;
  citizenId: Types.ObjectId;
  applicantName: string;
  email: string;
  mobile: string;
  address: string;
  state: string;
  district: string;
  pinCode: string;
  departmentId?: Types.ObjectId;
  assignedOfficerId?: Types.ObjectId;
  subject: string;
  question: string;
  category: RTICategory;
  priority: RTIPriority;
  status: RTIStatus;
  aiProcessingStatus: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  attachments: IAttachment[];
  statusHistory: IStatusHistoryEntry[];
  dueDate: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AttachmentSchema = new Schema<IAttachment>(
  {
    fileName: { type: String, required: true, trim: true },
    fileUrl: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    fileSize: { type: Number, required: true, min: 0 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const StatusHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: { type: String, enum: RTI_STATUSES, required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    changedByRole: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 500 },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const RTIApplicationSchema = new Schema<IRTIApplication>(
  {
    rtiNumber: {
      type: String,
      required: true,
      unique: true,
      sparse: true,
      trim: true,
      index: true,
    },
    citizenId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    applicantName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true },
    mobile: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    district: { type: String, required: true, trim: true, maxlength: 100 },
    pinCode: { type: String, required: true, trim: true, maxlength: 10 },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
      index: true,
    },
    assignedOfficerId: {
      type: Schema.Types.ObjectId,
      ref: 'Officer',
      index: true,
    },
    subject: {
      type: String,
      required: [true, 'RTI Subject is required'],
      trim: true,
      minlength: [5, 'Subject must be at least 5 characters'],
      maxlength: [250, 'Subject cannot exceed 250 characters'],
    },
    question: {
      type: String,
      required: [true, 'RTI Question is required'],
      trim: true,
      minlength: [20, 'Question must be at least 20 characters'],
      maxlength: [5000, 'Question cannot exceed 5000 characters'],
    },
    category: {
      type: String,
      enum: RTI_CATEGORIES,
      default: 'Other',
      index: true,
    },
    priority: {
      type: String,
      enum: RTI_PRIORITIES,
      default: 'MEDIUM',
      index: true,
    },
    status: {
      type: String,
      enum: RTI_STATUSES,
      default: 'SUBMITTED',
      index: true,
    },
    aiProcessingStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    attachments: {
      type: [AttachmentSchema],
      default: [],
    },
    statusHistory: {
      type: [StatusHistorySchema],
      default: [],
    },
    dueDate: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

RTIApplicationSchema.index({ citizenId: 1, createdAt: -1 });
RTIApplicationSchema.index({ assignedOfficerId: 1, status: 1 });
RTIApplicationSchema.index({ departmentId: 1, status: 1 });

export const RTIApplication: Model<IRTIApplication> =
  mongoose.models.RTIApplication ||
  mongoose.model<IRTIApplication>('RTIApplication', RTIApplicationSchema);
