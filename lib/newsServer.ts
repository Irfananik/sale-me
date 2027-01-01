import 'server-only';

import mongoose, { Types } from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { AdminProfile } from '@/models/AdminProfile';
import { CandidateProfile } from '@/models/CandidateProfile';
import { NewsPost, type INewsPost } from '@/models/NewsPost';
import { RecruiterProfile } from '@/models/RecruiterProfile';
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
  | 'authorAvatar'
  | 'authorDesignation'
  | 'createdAt'
  | 'likes'
  | 'comments'
>;

interface AuthDatabaseUser extends MongoDocument {
  name?: unknown;
  image?: unknown;
  avatar?: unknown;
  profilePicture?: unknown;
  role?: unknown;
  status?: unknown;
  deletedAt?: Date | null;
  designation?: unknown;
  title?: unknown;
}

interface NewsLiveProfile {
  name: string;
  avatar: string;
  designation: string;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isUserRole(role: unknown): role is UserRole {
  return role === 'candidate' || role === 'recruiter' || role === 'admin';
}

async function resolveLiveUserProfiles(
  posts: NewsPostSerializationRecord[]
): Promise<Map<string, NewsLiveProfile>> {
  const userIds = [
    ...new Set(
      posts.flatMap((post) => [
        post.authorId.toString(),
        ...(post.comments || []).flatMap((comment) => [
          comment.userId.toString(),
          ...(comment.replies || []).map((reply) => reply.userId.toString()),
        ]),
      ])
    ),
  ].filter((userId) => Types.ObjectId.isValid(userId));
  if (userIds.length === 0) return new Map();

  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  const objectIds = userIds.map((userId) => new Types.ObjectId(userId));
  const [users, candidates, recruiters, admins] = await Promise.all([
    database
      .collection<AuthDatabaseUser>('user')
      .find(
        { _id: { $in: objectIds } },
        {
          projection: {
            name: 1,
            avatar: 1,
            image: 1,
            profilePicture: 1,
            role: 1,
            designation: 1,
            title: 1,
          },
        }
      )
      .toArray(),
    CandidateProfile.find({ userId: { $in: userIds } })
      .select('userId fullName avatarUrl headline')
      .lean<
        { userId?: string; fullName?: string; avatarUrl?: string; headline?: string }[]
      >(),
    RecruiterProfile.find({ userId: { $in: userIds } })
      .select('userId fullName avatarUrl jobTitle')
      .lean<{ userId: string; fullName?: string; avatarUrl?: string; jobTitle?: string }[]>(),
    AdminProfile.find({ userId: { $in: userIds } })
      .select('userId fullName avatarUrl jobTitle')
      .lean<{ userId: string; fullName?: string; avatarUrl?: string; jobTitle?: string }[]>(),
  ]);

  const profileByUserId = new Map<
    string,
    { name: string; avatar: string; designation: string }
  >();
  for (const profile of candidates) {
    if (!profile.userId) continue;
    profileByUserId.set(profile.userId, {
      name: asTrimmedString(profile.fullName),
      avatar: asTrimmedString(profile.avatarUrl),
      designation: asTrimmedString(profile.headline),
    });
  }
  for (const profile of recruiters) {
    profileByUserId.set(profile.userId, {
      name: asTrimmedString(profile.fullName),
      avatar: asTrimmedString(profile.avatarUrl),
      designation: asTrimmedString(profile.jobTitle),
    });
  }
  for (const profile of admins) {
    profileByUserId.set(profile.userId, {
      name: asTrimmedString(profile.fullName),
      avatar: asTrimmedString(profile.avatarUrl),
      designation: asTrimmedString(profile.jobTitle),
    });
  }

  return new Map(
    users.map((user) => {
      const userId = user._id.toString();
      const profile = profileByUserId.get(userId);
      return [
        userId,
        {
          name:
            asTrimmedString(user.name) ||
            profile?.name ||
            'sale-me member',
          avatar:
            asTrimmedString(user.image) ||
            asTrimmedString(user.avatar) ||
            asTrimmedString(user.profilePicture) ||
            profile?.avatar ||
            '',
          designation:
            asTrimmedString(user.designation) ||
            asTrimmedString(user.title) ||
            profile?.designation ||
            '',
        },
      ];
    })
  );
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
  liveProfiles: Map<string, NewsLiveProfile> = new Map()
): NewsPostItem {
  const liveAuthor = liveProfiles.get(post.authorId.toString());
  const sourceComments = Array.isArray(post.comments) ? post.comments : [];
  const comments: NewsCommentItem[] = [...sourceComments]
    .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime())
    .map((comment) => {
      const commentLikes = Array.isArray(comment.likes) ? comment.likes : [];
      const liveCommentUser = liveProfiles.get(comment.userId.toString());
      const sourceReplies = Array.isArray(comment.replies)
        ? comment.replies
        : [];
      const replies = [...sourceReplies]
        .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime())
        .map((reply) => {
          const replyLikes = Array.isArray(reply.likes) ? reply.likes : [];
          const liveReplyUser = liveProfiles.get(reply.userId.toString());
          return {
            id: reply._id.toString(),
            userId: reply.userId.toString(),
            userName: liveReplyUser?.name ?? reply.userName,
            userRole: reply.userRole,
            userAvatar: liveReplyUser
              ? liveReplyUser.avatar
              : reply.userAvatar || '',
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
        userName: liveCommentUser?.name ?? comment.userName,
        userRole: comment.userRole,
        userAvatar: liveCommentUser
          ? liveCommentUser.avatar
          : comment.userAvatar || '',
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
    authorName: liveAuthor?.name ?? post.authorName,
    authorAvatar: liveAuthor
      ? liveAuthor.avatar
      : post.authorAvatar || '',
    authorDesignation: liveAuthor
      ? liveAuthor.designation || 'Platform Administrator'
      : post.authorDesignation?.trim() || 'Platform Administrator',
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

export async function serializeNewsPosts(
  posts: NewsPostSerializationRecord[],
  viewer?: NewsViewer | null
): Promise<NewsPostItem[]> {
  const liveProfiles = await resolveLiveUserProfiles(posts);
  return posts.map((post) =>
    serializeNewsPost(post, viewer, liveProfiles)
  );
}

export async function serializeNewsPostLive(
  post: NewsPostSerializationRecord,
  viewer?: NewsViewer | null
): Promise<NewsPostItem> {
  const [serialized] = await serializeNewsPosts([post], viewer);
  if (!serialized) throw new Error('News post serialization failed.');
  return serialized;
}

export async function getNewsAuthorDetails(
  userId: string
): Promise<{ name: string; avatar: string; designation: string }> {
  await connectDB();
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  if (!Types.ObjectId.isValid(userId)) {
    return {
      name: 'sale-me Official',
      avatar: '',
      designation: 'Platform Administrator',
    };
  }

  const objectId = new Types.ObjectId(userId);
  const [user, profile] = await Promise.all([
    database.collection<AuthDatabaseUser>('user').findOne(
      { _id: objectId },
      {
        projection: {
          name: 1,
          image: 1,
          avatar: 1,
          profilePicture: 1,
          designation: 1,
          title: 1,
        },
      }
    ),
    AdminProfile.findOne({ userId })
      .select('fullName avatarUrl jobTitle')
      .lean<{ fullName?: string; avatarUrl?: string; jobTitle?: string } | null>(),
  ]);
  const userName = asTrimmedString(user?.name);
  return {
    name: userName || asTrimmedString(profile?.fullName) || 'sale-me Official',
    avatar:
      asTrimmedString(user?.image) ||
      asTrimmedString(user?.avatar) ||
      asTrimmedString(user?.profilePicture) ||
      asTrimmedString(profile?.avatarUrl),
    designation:
      asTrimmedString(user?.designation) ||
      asTrimmedString(user?.title) ||
      asTrimmedString(profile?.jobTitle) ||
      'Platform Administrator',
  };
}

export async function getNewsPosts(
  viewer?: NewsViewer | null
): Promise<NewsPostItem[]> {
  await connectDB();
  const posts = await NewsPost.find().sort({ createdAt: -1 });
  return serializeNewsPosts(posts, viewer);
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
