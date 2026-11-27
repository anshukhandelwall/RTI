import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type AIProcessingStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED';

export type VectorSearchMode =
  | 'ATLAS_VECTOR_SEARCH'
  | 'LOCAL_COSINE_FALLBACK';

export interface ISimilarApplicationRef {
  applicationId: Types.ObjectId;
  rtiNumber: string;
  subject: string;
  responseSummary: string;
  departmentName?: string;
  similarityScore: number;
}

export interface IAIAnalysis extends Document {
  applicationId: Types.ObjectId;
  processingStatus: AIProcessingStatus;
  summary?: string;
  predictedCategory?: string;
  classificationReason?: string;
  confidenceScore?: number;
  suggestedDepartmentId?: Types.ObjectId;
  suggestedDepartmentName?: string;
  departmentConfidence?: number;
  departmentExplanation?: string;
  manualReviewRequired: boolean;
  keywords: string[];
  embedding: number[];
  embeddingModel?: string;
  vectorSearchMode?: VectorSearchMode;
  similarApplications: ISimilarApplicationRef[];
  modelUsed: string;
  errorMessage?: string;
  retryCount: number;
  processedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SimilarApplicationSchema = new Schema<ISimilarApplicationRef>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'RTIApplication',
      required: true,
    },
    rtiNumber: { type: String, required: true },
    subject: { type: String, required: true },
    responseSummary: { type: String, required: true },
    departmentName: { type: String },
    similarityScore: { type: Number, required: true, min: 0, max: 1 },
  },
  { _id: false }
);

const AIAnalysisSchema = new Schema<IAIAnalysis>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: 'RTIApplication',
      required: true,
      unique: true,
      index: true,
    },
    processingStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    summary: { type: String, trim: true },
    predictedCategory: { type: String, trim: true },
    classificationReason: { type: String, trim: true },
    confidenceScore: { type: Number, min: 0, max: 1 },
    suggestedDepartmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
    },
    suggestedDepartmentName: { type: String, trim: true },
    departmentConfidence: { type: Number, min: 0, max: 1 },
    departmentExplanation: { type: String, trim: true },
    manualReviewRequired: { type: Boolean, default: false },
    keywords: { type: [String], default: [] },
    embedding: { type: [Number], default: [] },
    embeddingModel: { type: String },
    vectorSearchMode: {
      type: String,
      enum: ['ATLAS_VECTOR_SEARCH', 'LOCAL_COSINE_FALLBACK'],
    },
    similarApplications: { type: [SimilarApplicationSchema], default: [] },
    modelUsed: { type: String, default: 'gemini-3.8-flash' },
    errorMessage: { type: String },
    retryCount: { type: Number, default: 0, min: 0 },
    processedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

export const AIAnalysis: Model<IAIAnalysis> =
  mongoose.models.AIAnalysis ||
  mongoose.model<IAIAnalysis>('AIAnalysis', AIAnalysisSchema);
