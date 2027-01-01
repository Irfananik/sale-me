import { Types } from 'mongoose';
import { connectDB } from '@/lib/db';
import { jsonError } from '@/lib/newsApi';
import { getNewsViewer, serializeNewsPostLive } from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

type NewsCommentRouteContext = {
  params: Promise<{ id: string; commentId: string }>;
};

export async function DELETE(
  request: Request,
  { params }: NewsCommentRouteContext
) {
  const viewer = await getNewsViewer(request.headers);
  if (!viewer) return jsonError('Authentication is required.', 401);

  const { id, commentId } = await params;
  if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(commentId)) {
    return jsonError('Invalid news post or comment ID.', 400);
  }

  await connectDB();
  const postId = new Types.ObjectId(id);
  const commentObjectId = new Types.ObjectId(commentId);
  const post = await NewsPost.findById(postId);
  if (!post) return jsonError('News post not found.', 404);

  const comment = post.comments.find(
    (item) => item._id.toString() === commentObjectId.toString()
  );
  if (!comment) return jsonError('Comment not found.', 404);
  if (viewer.role !== 'admin' && comment.userId.toString() !== viewer.id) {
    return jsonError('You can only delete your own comments.', 403);
  }

  const updatedPost = await NewsPost.findOneAndUpdate(
    { _id: postId, 'comments._id': commentObjectId },
    { $pull: { comments: { _id: commentObjectId } } },
    { new: true }
  );
  if (!updatedPost) return jsonError('Comment not found.', 404);
  return Response.json({
    comments: (await serializeNewsPostLive(updatedPost, viewer)).comments,
  });
}
