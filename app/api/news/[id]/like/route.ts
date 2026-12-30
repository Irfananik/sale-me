import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { notifyNewsOwner } from '@/lib/newsNotifications';
import { getNewsViewer } from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

type NewsPostRouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: NewsPostRouteContext) {
  try {
    const viewer = await getNewsViewer(request.headers);
    if (!viewer) {
      return NextResponse.json(
        { error: 'Authentication is required.' },
        { status: 401 }
      );
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Invalid news post ID.' },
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
    const userObjectId = new mongoose.Types.ObjectId(rawUserId);
    const post = await NewsPost.findById(postId).select('likes authorId');
    if (!post) {
      return NextResponse.json(
        { error: 'News post not found.' },
        { status: 404 }
      );
    }

    const alreadyLiked = (post.likes || []).some(
      (like) => like.toString() === rawUserId
    );
    const update = alreadyLiked
      ? { $pull: { likes: userObjectId } }
      : { $addToSet: { likes: userObjectId } };
    const updateResult = await NewsPost.updateOne({ _id: postId }, update);
    if (updateResult.matchedCount === 0) {
      return NextResponse.json(
        { error: 'News post not found.' },
        { status: 404 }
      );
    }

    const updatedPost = await NewsPost.findById(postId).select('likes authorId');
    if (!updatedPost) {
      return NextResponse.json(
        { error: 'News post not found.' },
        { status: 404 }
      );
    }
    const likeCount = (updatedPost.likes || []).length;
    if (!alreadyLiked && updatedPost.authorId.toString() !== rawUserId) {
      await notifyNewsOwner({
        postId: postId.toString(),
        recipientUserId: updatedPost.authorId.toString(),
        actorUserId: rawUserId,
        actorName: viewer.name,
        title: 'Your announcement received a like',
        message: `${viewer.name} liked your announcement.`,
      });
    }
    return NextResponse.json({ liked: !alreadyLiked, likeCount }, { status: 200 });
  } catch (error) {
    console.error('[api/news/:id/like] Failed to toggle post like.', error);
    return NextResponse.json(
      { error: 'Unable to update this like.' },
      { status: 500 }
    );
  }
}
