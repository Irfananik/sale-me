import mongoose, { Schema, type Document, type Model, Types } from 'mongoose';
import type { UserRole } from '@/types';
import { countNewsHtmlWords } from '@/lib/sanitizeNewsHtml';
import { validateDataUrlImage } from '@/lib/validateDataUrlImage';

export type NewsCommentRole = UserRole;

export interface INewsReply {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  userName: string;
  userRole: NewsCommentRole;
  userAvatar: string;
  text: string;
  likes: Types.ObjectId[];
  createdAt: Date;
}

export interface INewsComment extends INewsReply {
  replies: INewsReply[];
}

export interface INewsPost extends Document {
  title: string;
  content: string;
  imageDataUrl: string;
  authorId: Types.ObjectId;
  authorName: string;
  authorAvatar: string;
  authorDesignation?: string;
  authorRole: 'admin';
  likes: Types.ObjectId[];
  comments: INewsComment[];
  createdAt: Date;
  updatedAt: Date;
}

const ReplySchema = new Schema<INewsReply>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true, trim: true },
    userRole: {
      type: String,
      enum: ['candidate', 'recruiter', 'admin'],
      required: true,
    },
    userAvatar: { type: String, default: '' },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    likes: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const CommentSchema = new Schema<INewsComment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true, trim: true },
    userRole: {
      type: String,
      enum: ['candidate', 'recruiter', 'admin'],
      required: true,
    },
    userAvatar: { type: String, default: '' },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    likes: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    replies: { type: [ReplySchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const NewsPostSchema = new Schema<INewsPost>(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    content: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: (value: string) => countNewsHtmlWords(value) <= 500,
        message: 'Post content cannot exceed 500 words.',
      },
    },
    imageDataUrl: {
      type: String,
      default: '',
      validate: {
        validator: (value: string) =>
          value === '' || validateDataUrlImage(value).valid,
        message:
          'Image must be a JPEG, PNG, WebP, or GIF Data URL no larger than 100 KB.',
      },
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    authorName: { type: String, required: true, trim: true },
    authorAvatar: { type: String, default: '' },
    authorDesignation: {
      type: String,
      trim: true,
    },
    authorRole: { type: String, enum: ['admin'], default: 'admin', required: true },
    likes: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    comments: { type: [CommentSchema], default: [] },
  },
  { timestamps: true }
);

NewsPostSchema.index({ likes: 1 });

const cachedNewsPostModel = mongoose.models.NewsPost as
  | Model<INewsPost>
  | undefined;
const cachedCommentsPath = cachedNewsPostModel?.schema.path('comments');
const cachedCommentSchema =
  cachedCommentsPath instanceof Schema.Types.DocumentArray
    ? cachedCommentsPath.schema
    : null;

if (
  process.env.NODE_ENV !== 'production' &&
  cachedNewsPostModel &&
  !cachedCommentSchema?.path('replies')
) {
  delete mongoose.models.NewsPost;
}

export const NewsPost: Model<INewsPost> =
  mongoose.models.NewsPost ||
  mongoose.model<INewsPost>('NewsPost', NewsPostSchema);
