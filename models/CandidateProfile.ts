import mongoose, { Schema, Model, Document } from 'mongoose';

export interface IEducation {
  entryType?: 'degree' | 'course';
  degree: string;
  fieldOfStudy?: string;
  institution: string;
  graduationYear?: number;
  isCurrent?: boolean;
  certificateUrl?: string;
}

export interface IWorkExperience {
  jobTitle: string;
  company: string;
  companyName?: string;
  companyWebsite: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
}

export interface IFeaturedProject {
  title: string;
  description: string;
  imageUrl: string;
  githubUrl: string;
}

export type AvailabilityStatus =
  | 'actively_looking'
  | 'open_to_offers'
  | 'not_available';

export interface ICandidateProfile extends Document {
  userId?: string;
  fullName: string;
  avatarUrl?: string;
  headline: string;
  bio: string;
  skills: string[];
  experienceYears: number;
  location: string;
  availability: AvailabilityStatus;
  education: IEducation[];
  educationType: 'formal' | 'self_taught';
  practicalLearningSummary: string;
  workHistory: IWorkExperience[];
  portfolioUrl: string;
  resumeUrl: string;
  featuredProject: IFeaturedProject;
  isFreshGraduate: boolean;
  profileViewsCount: number;
  feedbackCount: number;
  invitationsCount: number;
  isPublished: boolean;
  isVerifiedByAdmin: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const EducationSchema = new Schema<IEducation>(
  {
    entryType: { type: String, enum: ['degree', 'course'], default: 'degree' },
    degree: { type: String, required: true, trim: true },
    fieldOfStudy: { type: String, default: '', trim: true },
    institution: { type: String, required: true, trim: true },
    graduationYear: { type: Number },
    isCurrent: { type: Boolean, default: false },
    certificateUrl: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const WorkHistorySchema = new Schema<IWorkExperience>(
  {
    jobTitle: { type: String, required: true, trim: true },
    company: { type: String, default: '', trim: true },
    companyWebsite: { type: String, default: '', trim: true },
    location: { type: String, default: '' },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    isCurrent: { type: Boolean, default: false },
    description: { type: String, default: '' },
  },
  { _id: false }
);

const FeaturedProjectSchema = new Schema<IFeaturedProject>(
  {
    title: { type: String, trim: true, maxlength: 80, default: '' },
    description: { type: String, trim: true, maxlength: 240, default: '' },
    imageUrl: { type: String, default: '' },
    githubUrl: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const CandidateProfileSchema = new Schema<ICandidateProfile>(
  {
    userId: { type: String, index: true },
    fullName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    headline: { type: String, required: true, trim: true },
    bio: { type: String, default: '' },
    skills: [{ type: String, trim: true }],
    experienceYears: { type: Number, default: 0, min: 0 },
    location: { type: String, required: true, trim: true },
    availability: {
      type: String,
      enum: ['actively_looking', 'open_to_offers', 'not_available'],
      default: 'actively_looking',
    },
    education: [EducationSchema],
    educationType: {
      type: String,
      enum: ['formal', 'self_taught'],
      default: 'formal',
    },
    practicalLearningSummary: { type: String, trim: true, maxlength: 240, default: '' },
    workHistory: [WorkHistorySchema],
    portfolioUrl: { type: String, trim: true, default: '' },
    resumeUrl: { type: String, trim: true, default: '' },
    featuredProject: { type: FeaturedProjectSchema, default: () => ({}) },
    isFreshGraduate: { type: Boolean, default: false },
    profileViewsCount: { type: Number, default: 0 },
    feedbackCount: { type: Number, default: 0 },
    invitationsCount: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
    isVerifiedByAdmin: { type: Boolean, default: false },
  },
  { timestamps: true }
);

CandidateProfileSchema.index({ skills: 1, availability: 1, location: 1 });

export const CandidateProfile: Model<ICandidateProfile> =
  mongoose.models.CandidateProfile ||
  mongoose.model<ICandidateProfile>('CandidateProfile', CandidateProfileSchema);