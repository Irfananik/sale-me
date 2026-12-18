import mongoose, { Document, Model, Schema } from 'mongoose';

export type PlatformAnnouncementAudience = 'all' | 'candidate' | 'recruiter';
export type PlatformAnnouncementSeverity = 'info' | 'warning' | 'urgent';

export interface IPlatformAnnouncement extends Document {
  title: string;
  message: string;
  audience: PlatformAnnouncementAudience;
  severity: PlatformAnnouncementSeverity;
  createdByAdminName: string;
  readByUserIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const PlatformAnnouncementSchema = new Schema<IPlatformAnnouncement>(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    audience: {
      type: String,
      enum: ['all', 'candidate', 'recruiter'],
      default: 'all',
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'urgent'],
      default: 'info',
    },
    createdByAdminName: { type: String, required: true, trim: true },
    readByUserIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

PlatformAnnouncementSchema.index({ createdAt: -1 });

export const PlatformAnnouncement: Model<IPlatformAnnouncement> =
  mongoose.models.PlatformAnnouncement ||
  mongoose.model<IPlatformAnnouncement>('PlatformAnnouncement', PlatformAnnouncementSchema);
