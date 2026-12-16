import mongoose, { Schema, Model, Document } from 'mongoose';

export interface IRecruiterProfile extends Document {
  userId: string;
  fullName: string;
  avatarUrl: string;
  companyName: string;
  companyWebsite: string;
  jobTitle: string;
  location: string;
  bio: string;
  hiringFocus: string[];
  isVerifiedByAdmin: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RecruiterProfileSchema = new Schema<IRecruiterProfile>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    companyName: { type: String, required: true, trim: true },
    companyWebsite: { type: String, default: '' },
    jobTitle: { type: String, default: 'Technical Recruiter' },
    location: { type: String, default: 'Kyoto, Japan' },
    bio: { type: String, default: '' },
    hiringFocus: { type: [String], default: [] },
    isVerifiedByAdmin: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const RecruiterProfile: Model<IRecruiterProfile> =
  mongoose.models.RecruiterProfile ||
  mongoose.model<IRecruiterProfile>('RecruiterProfile', RecruiterProfileSchema);
