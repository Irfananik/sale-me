import { Types } from 'mongoose';
import { connectDB } from '@/lib/db';
import { jsonError, readJsonObject } from '@/lib/newsApi';
import { notifyNewsOwner } from '@/lib/newsNotifications';
import {
  getNewsViewer,
  serializeNewsPostLive,
  type NewsPostSerializationRecord,
} from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

type NewsReplyRouteContext = {
  params: Promise<{ id: string; commentId: string }>;
};

export async function POST(request: Request, { params }: NewsReplyRouteContext) {
  const viewer = await getNewsViewer(request.headers);
  if (!viewer) return jsonError('Authentication is required.', 401);

  const { id, commentId } = await params;
  if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(commentId)) {
    return jsonError('Invalid news post or comment ID.', 400);
  }

  const body = await readJsonObject(request);
  if (!body) return jsonError('Request body must be a valid JSON object.', 400);
  if (typeof body.text !== 'string' || !body.text.trim()) {
    return jsonError('Reply text is required.', 400);
  }
  const trimmedText = body.text.trim();
  if (trimmedText.length > 500) {
    return jsonError('Reply must be 500 characters or fewer.', 400);
  }

  await connectDB();
  const postId = new Types.ObjectId(id);
  const commentObjectId = new Types.ObjectId(commentId);
  const replyId = new Types.ObjectId();
  const userObjectId = new Types.ObjectId(String(viewer.id ?? ''));
  const newReply = {
    _id: replyId,
    userId: userObjectId,
    userName: viewer.name,
    userRole: viewer.role,
    userAvatar: viewer.avatarUrl,
    text: trimmedText,
    likes: [],
    createdAt: new Date(),
  };
  const updateResult = await NewsPost.updateOne(
    { _id: postId, 'comments._id': commentObjectId },
    { $push: { 'comments.$.replies': newReply } }
  );
  if (updateResult.matchedCount === 0) {
    const postExists = await NewsPost.exists({ _id: postId });
    return postExists
      ? jsonError('Comment not found.', 404)
      : jsonError('News post not found.', 404);
  }

  const post = await NewsPost.findById(postId).lean<NewsPostSerializationRecord | null>();
  if (!post) return jsonError('News post not found.', 404);
  const comment = post.comments.find(
    (item) => item._id.toString() === commentObjectId.toString()
  );
  if (!comment) return jsonError('Comment not found.', 404);
  const serialized = await serializeNewsPostLive(post, viewer);
  const serializedComment = serialized.comments.find(
    (item) => item.id === commentObjectId.toString()
  );
  const serializedReply = serializedComment?.replies.find(
    (item) => item.id === replyId.toString()
  );
  const replyForResponse = serializedReply || {
    id: replyId.toString(),
    userId: userObjectId.toString(),
    userName: viewer.name,
    userRole: viewer.role,
    userAvatar: viewer.avatarUrl,
    text: trimmedText,
    createdAt: newReply.createdAt.toISOString(),
    canDelete: true,
    likeCount: 0,
    isLikedByMe: false,
  };
  const comments = serializedReply
    ? serialized.comments
    : serialized.comments.map((item) =>
        item.id === commentObjectId.toString()
          ? { ...item, replies: [...item.replies, replyForResponse] }
          : item
      );
  await notifyNewsOwner({
    postId: post._id.toString(),
    recipientUserId: comment.userId.toString(),
    actorUserId: viewer.id,
    actorName: viewer.name,
    title: 'Your comment received a reply',
    message: `${viewer.name} replied to your comment.`,
  });
  return Response.json(
    { reply: replyForResponse, comments },
    { status: 201 }
  );
}
