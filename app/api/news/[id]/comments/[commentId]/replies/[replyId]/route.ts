import { Types } from 'mongoose';
import { connectDB } from '@/lib/db';
import { jsonError } from '@/lib/newsApi';
import { getNewsViewer, serializeNewsPostLive } from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

type NewsReplyRouteContext = {
  params: Promise<{ id: string; commentId: string; replyId: string }>;
};

export async function DELETE(
  request: Request,
  { params }: NewsReplyRouteContext
) {
  const viewer = await getNewsViewer(request.headers);
  if (!viewer) return jsonError('Authentication is required.', 401);

  const { id, commentId, replyId } = await params;
  if (
    !Types.ObjectId.isValid(id) ||
    !Types.ObjectId.isValid(commentId) ||
    !Types.ObjectId.isValid(replyId)
  ) {
    return jsonError('Invalid news post, comment, or reply ID.', 400);
  }

  await connectDB();
  const postId = new Types.ObjectId(id);
  const commentObjectId = new Types.ObjectId(commentId);
  const replyObjectId = new Types.ObjectId(replyId);
  const post = await NewsPost.findById(postId);
  if (!post) return jsonError('News post not found.', 404);
  const comment = post.comments.find(
    (item) => item._id.toString() === commentObjectId.toString()
  );
  if (!comment) return jsonError('Comment not found.', 404);
  const replies = Array.isArray(comment.replies) ? comment.replies : [];
  const reply = replies.find(
    (item) => item._id.toString() === replyObjectId.toString()
  );
  if (!reply) return jsonError('Reply not found.', 404);
  if (viewer.role !== 'admin' && reply.userId.toString() !== viewer.id) {
    return jsonError('You can only delete your own replies.', 403);
  }

  const updatedPost = await NewsPost.findOneAndUpdate(
    { _id: postId, 'comments._id': commentObjectId },
    { $pull: { 'comments.$.replies': { _id: replyObjectId } } },
    { new: true }
  );
  if (!updatedPost) return jsonError('Reply not found.', 404);
  return Response.json({
    comments: (await serializeNewsPostLive(updatedPost, viewer)).comments,
  });
}
