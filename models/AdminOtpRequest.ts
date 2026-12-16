import mongoose, { Model, Schema, Document } from 'mongoose';

export interface IAdminOtpRequest extends Document {
  email: string;
  name: string;
  codeHash: string;
  requestedByUserId: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AdminOtpRequestSchema = new Schema<IAdminOtpRequest>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    codeHash: { type: String, required: true },
    requestedByUserId: { type: String, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true }
);

export const AdminOtpRequest: Model<IAdminOtpRequest> =
  mongoose.models.AdminOtpRequest ||
  mongoose.model<IAdminOtpRequest>('AdminOtpRequest', AdminOtpRequestSchema);
