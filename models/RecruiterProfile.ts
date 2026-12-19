import mongoose, { Schema, Model, Document } from 'mongoose';

export interface IRecruiterProfile extends Document {
  userId: string;
  fullName: string;
  avatarUrl: string;
  companyLogoUrl: string;
  companyName: string;
  companyWebsite: string;
  jobTitle: string;
  location: string;
  bio: string;
  hiringFocus: string[];
  shortlistedCandidates: IShortlistedCandidate[];
  savedCandidateIds?: string[];
  isVerifiedByAdmin: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IShortlistedCandidate {
  candidateUserId: string;
  note: string;
  savedAt: Date;
}

const ShortlistedCandidateSchema = new Schema<IShortlistedCandidate>(
  {
    candidateUserId: { type: String, required: true },
    note: { type: String, trim: true, maxlength: 200, default: '' },
    savedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const RecruiterProfileSchema = new Schema<IRecruiterProfile>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    companyLogoUrl: { type: String, default: '' },
    companyName: { type: String, required: true, trim: true },
    companyWebsite: { type: String, default: '' },
    jobTitle: { type: String, default: 'Technical Recruiter' },
    location: { type: String, default: 'Kyoto, Japan' },
    bio: { type: String, default: '' },
    hiringFocus: { type: [String], default: [] },
    shortlistedCandidates: { type: [ShortlistedCandidateSchema], default: [] },
    savedCandidateIds: { type: [String], default: undefined },
    isVerifiedByAdmin: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const RecruiterProfile: Model<IRecruiterProfile> =
  mongoose.models.RecruiterProfile ||
  mongoose.model<IRecruiterProfile>('RecruiterProfile', RecruiterProfileSchema);
