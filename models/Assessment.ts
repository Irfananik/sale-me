import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { AssessmentQuestionType } from '@/types';

export interface IAssessmentQuestion {
  questionId: string;
  type: AssessmentQuestionType;
  prompt: string;
  points: number;
  options: string[];
  correctOptionIndex: number | null;
  expectedKeywords: string[];
}

export interface IAssessment extends Document {
  recruiterUserId: string;
  title: string;
  description: string;
  durationMinutes: number;
  passingScorePercent: number;
  questions: IAssessmentQuestion[];
  createdAt: Date;
}

const AssessmentQuestionSchema = new Schema<IAssessmentQuestion>(
  {
    questionId: { type: String, required: true },
    type: { type: String, enum: ['mcq', 'short_answer'], required: true },
    prompt: { type: String, required: true, trim: true },
    points: { type: Number, required: true, min: 1, default: 10 },
    options: { type: [String], default: [] },
    correctOptionIndex: { type: Number, default: null },
    expectedKeywords: { type: [String], default: [] },
  },
  { _id: false }
);

const AssessmentSchema = new Schema<IAssessment>({
  recruiterUserId: { type: String, required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  durationMinutes: { type: Number, required: true, min: 5, max: 180 },
  passingScorePercent: { type: Number, default: 60, min: 1, max: 100 },
  questions: { type: [AssessmentQuestionSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
});

export const Assessment: Model<IAssessment> =
  mongoose.models.Assessment ||
  mongoose.model<IAssessment>('Assessment', AssessmentSchema);
