import { after } from 'next/server';
import { Types } from 'mongoose';
import { NewsPost } from '@/models/NewsPost';

export function scheduleNewsProfileSnapshotSync(
  userId: string,
  name: string,
  avatar: string
): void {
  if (!Types.ObjectId.isValid(userId)) {
    throw new Error('Cannot synchronize news profiles for an invalid user ID.');
  }

  const objectId = new Types.ObjectId(userId);
  after(async () => {
    try {
      await Promise.all([
        NewsPost.updateMany(
          { authorId: objectId },
          { $set: { authorName: name, authorAvatar: avatar } }
        ),
        NewsPost.updateMany(
          { 'comments.userId': objectId },
          {
            $set: {
              'comments.$[comment].userName': name,
              'comments.$[comment].userAvatar': avatar,
            },
          },
          { arrayFilters: [{ 'comment.userId': objectId }] }
        ),
        NewsPost.updateMany(
          { 'comments.replies.userId': objectId },
          {
            $set: {
              'comments.$[].replies.$[reply].userName': name,
              'comments.$[].replies.$[reply].userAvatar': avatar,
            },
          },
          { arrayFilters: [{ 'reply.userId': objectId }] }
        ),
      ]);
    } catch (error) {
      console.error('[news profile sync] Failed to update profile snapshots.', error);
    }
  });
}
