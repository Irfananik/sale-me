import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { notifyNewsOwner } from '@/lib/newsNotifications';
import { getNewsViewer, serializeNewsPostLive } from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

type NewsReplyLikeRouteContext = {
  params: Promise<{ id: string; commentId: string; replyId: string }>;
};

export async function POST(
  request: Request,
  { params }: NewsReplyLikeRouteContext
) {
  try {
    const viewer = await getNewsViewer(request.headers);
    if (!viewer) {
      return NextResponse.json(
        { error: 'Authentication is required.' },
        { status: 401 }
      );
    }

    const { id, commentId, replyId } = await params;
    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(commentId) ||
      !mongoose.Types.ObjectId.isValid(replyId)
    ) {
      return NextResponse.json(
        { error: 'Invalid news post, comment, or reply ID.' },
        { status: 400 }
      );
    }
    const rawUserId = String(viewer.id ?? '');
    if (!mongoose.Types.ObjectId.isValid(rawUserId)) {
      return NextResponse.json(
        { error: 'A valid user session is required.' },
        { status: 401 }
      );
    }

    await connectDB();
    const postId = new mongoose.Types.ObjectId(id);
    const commentObjectId = new mongoose.Types.ObjectId(commentId);
    const replyObjectId = new mongoose.Types.ObjectId(replyId);
    const userObjectId = new mongoose.Types.ObjectId(rawUserId);
    const post = await NewsPost.findById(postId);
    if (!post) {
      return NextResponse.json(
        { error: 'News post not found.' },
        { status: 404 }
      );
    }
    const comment = post.comments.find(
      (item) => item._id.toString() === commentObjectId.toString()
    );
    if (!comment) {
      return NextResponse.json({ error: 'Comment not found.' }, { status: 404 });
    }
    const replies = Array.isArray(comment.replies) ? comment.replies : [];
    const reply = replies.find(
      (item) => item._id.toString() === replyObjectId.toString()
    );
    if (!reply) {
      return NextResponse.json({ error: 'Reply not found.' }, { status: 404 });
    }

    const currentLikes = Array.isArray(reply.likes)
      ? reply.likes.map((like) => String(like))
      : [];
    const alreadyLiked = currentLikes.includes(rawUserId);
    const update = alreadyLiked
      ? {
          $pull: {
            'comments.$[c].replies.$[r].likes': userObjectId,
          },
        }
      : {
          $addToSet: {
            'comments.$[c].replies.$[r].likes': userObjectId,
          },
        };
    await NewsPost.updateOne(
      { _id: postId },
      update,
      {
        arrayFilters: [
          { 'c._id': commentObjectId },
          { 'r._id': replyObjectId },
        ],
      }
    );

    const updatedPost = await NewsPost.findById(postId);
    if (!updatedPost) {
      return NextResponse.json(
        { error: 'News post not found.' },
        { status: 404 }
      );
    }
    const updatedComment = updatedPost.comments.find(
      (item) => item._id.toString() === commentObjectId.toString()
    );
    const updatedReply = updatedComment?.replies.find(
      (item) => item._id.toString() === replyObjectId.toString()
    );
    if (!updatedReply) {
      return NextResponse.json({ error: 'Reply not found.' }, { status: 404 });
    }
    if (!alreadyLiked && updatedReply.userId.toString() !== rawUserId) {
      await notifyNewsOwner({
        postId: postId.toString(),
        recipientUserId: updatedReply.userId.toString(),
        actorUserId: rawUserId,
        actorName: viewer.name,
        title: 'Your reply received a like',
        message: `${viewer.name} liked your reply.`,
      });
    }

    return NextResponse.json(
      {
        liked: !alreadyLiked,
        likeCount: alreadyLiked
          ? Math.max(0, currentLikes.length - 1)
          : currentLikes.length + 1,
        comments: (await serializeNewsPostLive(updatedPost, viewer)).comments,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[api/news/:id/comments/:commentId/replies/:replyId/like] Failed to toggle reply like.', error);
    return NextResponse.json(
      { error: 'Unable to update this like.' },
      { status: 500 }
    );
  }
}
