import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export const RESPONSE_STATUSES = [
  'DRAFT',
  'EDITED',
  'APPROVED',
  'REJECTED',
  'SENT',
] as const;

export type ResponseStatus = (typeof RESPONSE_STATUSES)[number];

export interface IRTIResponse extends Document {
  applicationId: Types.ObjectId;
  aiDraft: string;
  finalResponse?: string;
  status: ResponseStatus;
  reviewedByOfficerId?: Types.ObjectId;
  reviewedByUserId?: Types.ObjectId;
  reviewNotes?: string;
  approvedAt?: Date;
  sentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RTIResponseSchema = new Schema<IRTIResponse>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'RTIApplication',
      required: true,
      index: true,
    },
    aiDraft: {
      type: String,
      required: true,
    },
    finalResponse: {
      type: String,
    },
    status: {
      type: String,
      enum: RESPONSE_STATUSES,
      default: 'DRAFT',
      index: true,
    },
    reviewedByOfficerId: {
      type: Schema.Types.ObjectId,
      ref: 'Officer',
    },
    reviewedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Review notes cannot exceed 2000 characters'],
    },
    approvedAt: {
      type: Date,
    },
    sentAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const RTIResponse: Model<IRTIResponse> =
  mongoose.models.RTIResponse ||
  mongoose.model<IRTIResponse>('RTIResponse', RTIResponseSchema);
