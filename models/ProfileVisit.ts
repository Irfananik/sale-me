import mongoose, { Schema, type Model } from 'mongoose';

export interface IProfileVisit {
  candidateUserId: string;
  recruiterUserId: string;
  companyName: string;
  visitDateKey: string;
  visitedAt: Date;
}

const ProfileVisitSchema = new Schema<IProfileVisit>({
  candidateUserId: { type: String, required: true, index: true },
  recruiterUserId: { type: String, required: true },
  companyName: { type: String, required: true, trim: true },
  visitDateKey: { type: String, required: true },
  visitedAt: { type: Date, default: Date.now },
});

ProfileVisitSchema.index(
  { candidateUserId: 1, recruiterUserId: 1, visitDateKey: 1 },
  { unique: true }
);

export const ProfileVisit: Model<IProfileVisit> =
  mongoose.models.ProfileVisit ||
  mongoose.model<IProfileVisit>('ProfileVisit', ProfileVisitSchema);
