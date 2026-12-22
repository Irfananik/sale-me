import mongoose, { Schema, Model, Document } from 'mongoose';

export type UserRole = 'candidate' | 'recruiter' | 'admin';

export interface IUser extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  publicId?: string;
  preferredTheme: 'light' | 'dark' | 'system';
  preferredLocale: 'en' | 'ja';
  deletedAt: Date | null;
  avatarUrl?: string;
  companyName?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    publicId: { type: String, unique: true, sparse: true, trim: true },
    role: {
      type: String,
      enum: ['candidate', 'recruiter', 'admin'],
      default: 'candidate',
    },
    avatarUrl: { type: String, default: '' },
    companyName: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    preferredTheme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
    preferredLocale: { type: String, enum: ['en', 'ja'], default: 'en' },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);