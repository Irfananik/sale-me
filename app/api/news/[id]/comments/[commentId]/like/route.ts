import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { notifyNewsOwner } from '@/lib/newsNotifications';
import { getNewsViewer, serializeNewsPostLive } from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

type NewsCommentLikeRouteContext = {
  params: Promise<{ id: string; commentId: string }>;
};

export async function POST(
  request: Request,
  { params }: NewsCommentLikeRouteContext
) {
  try {
    const viewer = await getNewsViewer(request.headers);
    if (!viewer) {
      return NextResponse.json(
        { error: 'Authentication is required.' },
        { status: 401 }
      );
    }

    const { id, commentId } = await params;
    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(commentId)
    ) {
      return NextResponse.json(
        { error: 'Invalid news post or comment ID.' },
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
    const userObjectId = new mongoose.Types.ObjectId(rawUserId);
    const post = await NewsPost.findOne({
      _id: postId,
      'comments._id': commentObjectId,
    }).select('comments._id comments.userId comments.likes');
    if (!post) {
      const postExists = await NewsPost.exists({ _id: postId });
      return postExists
        ? NextResponse.json({ error: 'Comment not found.' }, { status: 404 })
        : NextResponse.json({ error: 'News post not found.' }, { status: 404 });
    }

    const comment = post.comments.find(
      (item) => item._id.toString() === commentObjectId.toString()
    );
    if (!comment) {
      return NextResponse.json({ error: 'Comment not found.' }, { status: 404 });
    }
    const currentLikes = Array.isArray(comment.likes)
      ? comment.likes.map((like) => String(like))
      : [];
    const alreadyLiked = currentLikes.includes(rawUserId);
    const update = alreadyLiked
      ? { $pull: { 'comments.$.likes': userObjectId } }
      : { $addToSet: { 'comments.$.likes': userObjectId } };
    const updateResult = await NewsPost.updateOne(
      { _id: postId, 'comments._id': commentObjectId },
      update
    );
    if (updateResult.matchedCount === 0) {
      return NextResponse.json({ error: 'Comment not found.' }, { status: 404 });
    }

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
    if (!updatedComment) {
      return NextResponse.json({ error: 'Comment not found.' }, { status: 404 });
    }
    if (
      !alreadyLiked &&
      updatedComment.userId.toString() !== rawUserId
    ) {
      await notifyNewsOwner({
        postId: postId.toString(),
        recipientUserId: updatedComment.userId.toString(),
        actorUserId: rawUserId,
        actorName: viewer.name,
        title: 'Your comment received a like',
        message: `${viewer.name} liked your comment.`,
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
    console.error('[api/news/:id/comments/:commentId/like] Failed to toggle comment like.', error);
    return NextResponse.json(
      { error: 'Unable to update this like.' },
      { status: 500 }
    );
  }
}
