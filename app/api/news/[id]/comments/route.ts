import { Types } from 'mongoose';
import { connectDB } from '@/lib/db';
import { jsonError, readJsonObject } from '@/lib/newsApi';
import { notifyNewsOwner } from '@/lib/newsNotifications';
import { getNewsViewer, serializeNewsPostLive } from '@/lib/newsServer';
import { NewsPost } from '@/models/NewsPost';

type NewsPostRouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: NewsPostRouteContext) {
  const viewer = await getNewsViewer(request.headers);
  if (!viewer) return jsonError('Authentication is required.', 401);

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return jsonError('Invalid news post ID.', 400);
  const body = await readJsonObject(request);
  if (!body) return jsonError('Request body must be a valid JSON object.', 400);
  if (typeof body.text !== 'string' || !body.text.trim()) {
    return jsonError('Comment text is required.', 400);
  }
  const text = body.text.trim();
  if (text.length > 500) {
    return jsonError('Comment must be 500 characters or fewer.', 400);
  }

  await connectDB();
  const post = await NewsPost.findByIdAndUpdate(
    new Types.ObjectId(id),
    {
      $push: {
        comments: {
          userId: new Types.ObjectId(viewer.id),
          userName: viewer.name,
          userRole: viewer.role,
          userAvatar: viewer.avatarUrl,
          text,
          createdAt: new Date(),
        },
      },
    },
    { new: true, runValidators: true }
  );
  if (!post) return jsonError('News post not found.', 404);
  await notifyNewsOwner({
    postId: post._id.toString(),
    recipientUserId: post.authorId.toString(),
    actorUserId: viewer.id,
    actorName: viewer.name,
    title: 'Your announcement received a comment',
    message: `${viewer.name} commented on your announcement.`,
  });
  return Response.json({
    comments: (await serializeNewsPostLive(post, viewer)).comments,
  });
}
