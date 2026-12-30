import 'server-only';

import mongoose, { Types } from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { AdminProfile } from '@/models/AdminProfile';
import { NewsPost, type INewsPost } from '@/models/NewsPost';
import type {
  LatestNewsItem,
  NewsCommentItem,
  NewsPostItem,
  NewsViewer,
} from '@/types/news';
import type { UserRole } from '@/types';

export type NewsPostSerializationRecord = Pick<
  INewsPost,
  | '_id'
  | 'title'
  | 'content'
  | 'imageDataUrl'
  | 'authorId'
  | 'authorName'
  | 'authorDesignation'
  | 'createdAt'
  | 'likes'
  | 'comments'
>;

interface AuthDatabaseUser extends MongoDocument {
  name?: unknown;
  image?: unknown;
  role?: unknown;
  status?: unknown;
  deletedAt?: Date | null;
  designation?: unknown;
  title?: unknown;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isUserRole(role: unknown): role is UserRole {
  return role === 'candidate' || role === 'recruiter' || role === 'admin';
}

export async function getNewsViewer(
  requestHeaders?: Headers
): Promise<NewsViewer | null> {
  const session = await auth.api.getSession({
    headers: requestHeaders ?? (await headers()),
  });
  type SessionUserWithAliases = NonNullable<typeof session>['user'] & {
    _id?: unknown;
    userId?: unknown;
  };
  const sessionUser = session?.user as SessionUserWithAliases | undefined;
  const rawUserId = String(
    sessionUser?.id ?? sessionUser?._id ?? sessionUser?.userId ?? ''
  );
  if (!sessionUser || !rawUserId || !Types.ObjectId.isValid(rawUserId)) return null;

  await connectDB();
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB connection is not available.');
  }

  const user = await database
    .collection<AuthDatabaseUser>('user')
    .findOne(
      { _id: new Types.ObjectId(rawUserId) },
      { projection: { name: 1, image: 1, role: 1, status: 1, deletedAt: 1 } }
    );

  if (
    !user ||
    user.deletedAt != null ||
    user.status === 'suspended' ||
    !isUserRole(user.role)
  ) {
    return null;
  }

  return {
    id: rawUserId,
    name:
      typeof user.name === 'string' && user.name.trim()
        ? user.name
        : sessionUser.name,
    role: user.role,
    avatarUrl:
      typeof user.image === 'string'
        ? user.image
        : typeof sessionUser.image === 'string'
          ? sessionUser.image
          : '',
  };
}

export function serializeNewsPost(
  post: NewsPostSerializationRecord,
  viewer?: NewsViewer | null,
  authorDesignation?: string
): NewsPostItem {
  const sourceComments = Array.isArray(post.comments) ? post.comments : [];
  const comments: NewsCommentItem[] = [...sourceComments]
    .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime())
    .map((comment) => {
      const commentLikes = Array.isArray(comment.likes) ? comment.likes : [];
      const sourceReplies = Array.isArray(comment.replies)
        ? comment.replies
        : [];
      const replies = [...sourceReplies]
        .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime())
        .map((reply) => {
          const replyLikes = Array.isArray(reply.likes) ? reply.likes : [];
          return {
            id: reply._id.toString(),
            userId: reply.userId.toString(),
            userName: reply.userName,
            userRole: reply.userRole,
            userAvatar: reply.userAvatar || '',
            text: reply.text,
            createdAt: reply.createdAt.toISOString(),
            canDelete:
              viewer?.role === 'admin' || reply.userId.toString() === viewer?.id,
            likeCount: replyLikes.length,
            isLikedByMe:
              viewer !== null &&
              viewer !== undefined &&
              replyLikes.some((like) => like.toString() === viewer.id),
          };
        });

      return {
        id: comment._id.toString(),
        userId: comment.userId.toString(),
        userName: comment.userName,
        userRole: comment.userRole,
        userAvatar: comment.userAvatar || '',
        text: comment.text,
        createdAt: comment.createdAt.toISOString(),
        canDelete:
          viewer?.role === 'admin' || comment.userId.toString() === viewer?.id,
        likeCount: commentLikes.length,
        isLikedByMe:
          viewer !== null &&
          viewer !== undefined &&
          commentLikes.some((like) => like.toString() === viewer.id),
        replies,
      };
    });

  const likes = Array.isArray(post.likes) ? post.likes : [];
  return {
    id: post._id.toString(),
    authorId: post.authorId.toString(),
    title: post.title,
    content: post.content,
    imageDataUrl: post.imageDataUrl || '',
    authorName: post.authorName,
    authorDesignation:
      post.authorDesignation?.trim() ||
      authorDesignation?.trim() ||
      'Platform Administrator',
    createdAt: post.createdAt.toISOString(),
    likeCount: likes.length,
    isLikedByMe:
      viewer !== null &&
      viewer !== undefined &&
      likes.some((like) => like.toString() === viewer.id),
    commentCount: comments.length,
    comments,
  };
}

export async function getNewsAuthorDetails(
  userId: string
): Promise<{ name: string; designation: string }> {
  await connectDB();
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  if (!Types.ObjectId.isValid(userId)) {
    return { name: 'sale-me Official', designation: 'Platform Administrator' };
  }

  const objectId = new Types.ObjectId(userId);
  const [user, profile] = await Promise.all([
    database.collection<AuthDatabaseUser>('user').findOne(
      { _id: objectId },
      { projection: { name: 1, designation: 1, title: 1 } }
    ),
    AdminProfile.findOne({ userId })
      .select('fullName jobTitle')
      .lean<{ fullName?: string; jobTitle?: string } | null>(),
  ]);
  const userName = asTrimmedString(user?.name);
  return {
    name: asTrimmedString(profile?.fullName) || userName || 'sale-me Official',
    designation:
      asTrimmedString(user?.designation) ||
      asTrimmedString(user?.title) ||
      asTrimmedString(profile?.jobTitle) ||
      'Platform Administrator',
  };
}

async function resolveMissingAuthorDesignations(
  posts: INewsPost[]
): Promise<Map<string, string>> {
  const missingUserIds = [
    ...new Set(
      posts
        .filter((post) => !post.authorDesignation?.trim())
        .map((post) => post.authorId.toString())
        .filter((userId) => Types.ObjectId.isValid(userId))
    ),
  ];
  if (missingUserIds.length === 0) return new Map();

  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  const objectIds = missingUserIds.map((userId) => new Types.ObjectId(userId));
  const [users, profiles] = await Promise.all([
    database
      .collection<AuthDatabaseUser>('user')
      .find(
        { _id: { $in: objectIds } },
        { projection: { designation: 1, title: 1 } }
      )
      .toArray(),
    AdminProfile.find({ userId: { $in: missingUserIds } })
      .select('userId jobTitle')
      .lean<{ userId: string; jobTitle?: string }[]>(),
  ]);
  const userDesignations = new Map(
    users.map((user) => [
      user._id.toString(),
      asTrimmedString(user.designation) || asTrimmedString(user.title),
    ])
  );
  const profileDesignations = new Map(
    profiles.map((profile) => [profile.userId, asTrimmedString(profile.jobTitle)])
  );

  return new Map(
    missingUserIds.map((userId) => [
      userId,
      userDesignations.get(userId) ||
        profileDesignations.get(userId) ||
        'Platform Administrator',
    ])
  );
}

export async function getNewsPosts(
  viewer?: NewsViewer | null
): Promise<NewsPostItem[]> {
  await connectDB();
  const posts = await NewsPost.find().sort({ createdAt: -1 });
  const designations = await resolveMissingAuthorDesignations(posts);
  return posts.map((post) =>
    serializeNewsPost(post, viewer, designations.get(post.authorId.toString()))
  );
}

export async function getLatestNewsWidgetItems(
  limit = 2
): Promise<LatestNewsItem[]> {
  await connectDB();
  const posts = await NewsPost.find()
    .select({
      title: 1,
      content: 1,
      createdAt: 1,
      likes: 1,
      'comments._id': 1,
      'comments.replies._id': 1,
    })
    .sort({ createdAt: -1 })
    .limit(Math.max(0, Math.floor(limit)));
  return posts.map((post) => ({
    id: post._id.toString(),
    title: post.title,
    content: post.content,
    createdAt: post.createdAt.toISOString(),
    likeCount: Array.isArray(post.likes) ? post.likes.length : 0,
    commentCount: Array.isArray(post.comments) ? post.comments.length : 0,
    replyCount: Array.isArray(post.comments)
      ? post.comments.reduce(
          (count, comment) =>
            count + (Array.isArray(comment.replies) ? comment.replies.length : 0),
          0
        )
      : 0,
  }));
}

export function isAdminViewer(
  viewer: NewsViewer | null
): viewer is NewsViewer & { role: 'admin' } {
  return viewer?.role === 'admin';
}
