import mongoose, { Model, Schema, Document } from 'mongoose';

export interface IAdminProfile extends Document {
  userId: string;
  fullName: string;
  avatarUrl: string;
  jobTitle: string;
  bio: string;
  createdAt: Date;
  updatedAt: Date;
}

const AdminProfileSchema = new Schema<IAdminProfile>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    jobTitle: { type: String, default: 'System Administrator' },
    bio: { type: String, default: '' },
  },
  { timestamps: true }
);

export const AdminProfile: Model<IAdminProfile> =
  mongoose.models.AdminProfile ||
  mongoose.model<IAdminProfile>('AdminProfile', AdminProfileSchema);
