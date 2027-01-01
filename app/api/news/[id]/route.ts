import { Types } from 'mongoose';
import { connectDB } from '@/lib/db';
import {
  countNewsHtmlWords,
  sanitizeNewsHtml,
} from '@/lib/sanitizeNewsHtml';
import {
  jsonError,
  readJsonObject,
  validateNewsImage,
} from '@/lib/newsApi';
import { getNewsViewer, serializeNewsPostLive } from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

type NewsPostRouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: NewsPostRouteContext) {
  const viewer = await getNewsViewer(request.headers);
  if (!viewer) return jsonError('Authentication is required.', 401);
  if (viewer.role !== 'admin') {
    return jsonError('Only admins can edit news posts.', 403);
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return jsonError('Invalid news post ID.', 400);
  const body = await readJsonObject(request);
  if (!body) return jsonError('Request body must be a valid JSON object.', 400);

  const update: {
    title?: string;
    content?: string;
    imageDataUrl?: string;
  } = {};

  if (Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return jsonError('Title is required.', 400);
    }
    update.title = body.title.trim();
    if (update.title.length > 160) {
      return jsonError('Title must be 160 characters or fewer.', 400);
    }
  }

  if (Object.hasOwn(body, 'content')) {
    if (typeof body.content !== 'string' || !body.content.trim()) {
      return jsonError('Post content is required.', 400);
    }
    update.content = sanitizeNewsHtml(body.content);
    const contentWordCount = countNewsHtmlWords(update.content);
    if (contentWordCount === 0) {
      return jsonError('Post content is required.', 400);
    }
    if (contentWordCount > 500) {
      return jsonError('Post content cannot exceed 500 words.', 400);
    }
  }

  if (Object.hasOwn(body, 'imageDataUrl')) {
    if (body.imageDataUrl === null || body.imageDataUrl === '') {
      update.imageDataUrl = '';
    } else {
      const validation = validateNewsImage(body.imageDataUrl);
      if (validation.imageDataUrl === null) {
        return jsonError(validation.error, 400);
      }
      update.imageDataUrl = validation.imageDataUrl;
    }
  }

  if (Object.keys(update).length === 0) {
    return jsonError('Provide a title, content, or image update.', 400);
  }

  await connectDB();
  const post = await NewsPost.findByIdAndUpdate(
    new Types.ObjectId(id),
    { $set: update },
    { new: true, runValidators: true }
  );
  if (!post) return jsonError('News post not found.', 404);
  return Response.json(await serializeNewsPostLive(post, viewer));
}

export async function DELETE(request: Request, { params }: NewsPostRouteContext) {
  const viewer = await getNewsViewer(request.headers);
  if (!viewer) return jsonError('Authentication is required.', 401);
  if (viewer.role !== 'admin') {
    return jsonError('Only admins can delete news posts.', 403);
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return jsonError('Invalid news post ID.', 400);
  await connectDB();
  const post = await NewsPost.findByIdAndDelete(new Types.ObjectId(id));
  if (!post) return jsonError('News post not found.', 404);
  return Response.json({ success: true });
}
