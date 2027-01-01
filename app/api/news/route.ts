import mongoose, { Types } from 'mongoose';
import type { Document as MongoDocument } from 'mongodb';
import { connectDB } from '@/lib/db';
import { Notification } from '@/models/Notification';
import {
  countNewsHtmlWords,
  sanitizeNewsHtml,
} from '@/lib/sanitizeNewsHtml';
import {
  jsonError,
  readJsonObject,
  validateNewsImage,
} from '@/lib/newsApi';
import {
  getNewsAuthorDetails,
  getNewsPosts,
  getNewsViewer,
  serializeNewsPostLive,
} from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

interface NewsRecipient extends MongoDocument {
  name?: unknown;
}

async function notifyActiveUsers(postId: string, title: string, adminId: string) {
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB connection is not available.');
  const recipients = await database
    .collection<NewsRecipient>('user')
    .find(
      {
        _id: { $ne: new Types.ObjectId(adminId) },
        role: { $in: ['candidate', 'recruiter', 'admin'] },
        status: { $nin: ['suspended', 'pending_approval', 'pending_profile'] },
        deletedAt: null,
      },
      { projection: { _id: 1 } }
    )
    .toArray();
  if (recipients.length === 0) return;

  await Notification.insertMany(
    recipients.map((recipient) => ({
      recipientUserId: recipient._id.toString(),
      type: 'news_posted',
      title: 'New platform announcement',
      message: title,
      linkUrl: `/news#post-${postId}`,
      actorCompanyName: 'sale-me Official',
      dedupeKey: `news-post-${postId}-${recipient._id.toString()}`,
    }))
  );
}

export async function GET(request: Request) {
  const viewer = await getNewsViewer(request.headers);
  return Response.json(await getNewsPosts(viewer));
}

export async function POST(request: Request) {
  const viewer = await getNewsViewer(request.headers);
  if (!viewer) return jsonError('Authentication is required.', 401);
  if (viewer.role !== 'admin') {
    return jsonError('Only admins can publish news posts.', 403);
  }

  const body = await readJsonObject(request);
  if (!body) return jsonError('Request body must be a valid JSON object.', 400);
  if (typeof body.title !== 'string' || !body.title.trim()) {
    return jsonError('Title is required.', 400);
  }
  const title = body.title.trim();
  if (title.length > 160) {
    return jsonError('Title must be 160 characters or fewer.', 400);
  }
  if (typeof body.content !== 'string' || !body.content.trim()) {
    return jsonError('Post content is required.', 400);
  }
  const content = sanitizeNewsHtml(body.content);
  const contentWordCount = countNewsHtmlWords(content);
  if (contentWordCount === 0) {
    return jsonError('Post content is required.', 400);
  }
  if (contentWordCount > 500) {
    return jsonError('Post content cannot exceed 500 words.', 400);
  }

  let imageDataUrl = '';
  if (body.imageDataUrl !== undefined && body.imageDataUrl !== '') {
    const validation = validateNewsImage(body.imageDataUrl);
    if (validation.imageDataUrl === null) {
      return jsonError(validation.error, 400);
    }
    imageDataUrl = validation.imageDataUrl;
  }

  await connectDB();
  const author = await getNewsAuthorDetails(viewer.id);
  const post = await NewsPost.create({
    title,
    content,
    imageDataUrl,
    authorId: viewer.id,
    authorName: author.name || viewer.name,
    authorAvatar: author.avatar,
    authorDesignation: author.designation,
    authorRole: 'admin',
  });
  await notifyActiveUsers(post._id.toString(), post.title, viewer.id);
  return Response.json(await serializeNewsPostLive(post, viewer), { status: 201 });
}
