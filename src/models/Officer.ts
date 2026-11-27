import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IOfficer extends Document {
  userId: Types.ObjectId;
  departmentId: Types.ObjectId;
  designation: string;
  employeeCode?: string;
  assignedCount: number;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const OfficerSchema = new Schema<IOfficer>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      unique: true,
      index: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department reference is required'],
      index: true,
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
      default: 'Public Information Officer (PIO)',
      maxlength: [120, 'Designation cannot exceed 120 characters'],
    },
    employeeCode: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      maxlength: [50, 'Employee code cannot exceed 50 characters'],
    },
    assignedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Officer: Model<IOfficer> =
  mongoose.models.Officer || mongoose.model<IOfficer>('Officer', OfficerSchema);
