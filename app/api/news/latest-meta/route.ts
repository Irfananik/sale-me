import { connectDB } from '@/lib/db';
import { NewsPost } from '@/models/NewsPost';

export async function GET() {
  await connectDB();
  const latestPost = await NewsPost.findOne()
    .sort({ createdAt: -1 })
    .select({ createdAt: 1 })
    .lean();

  return Response.json({
    latestPostId: latestPost?._id.toString() ?? null,
    latestCreatedAt: latestPost?.createdAt.toISOString() ?? null,
  });
}
