'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  CornerUpLeft,
  Heart,
  ImagePlus,
  MessageCircle,
  Newspaper,
  Send,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { compressImageFile } from '@/lib/imageCompressor';
import { formatProfessionalDateTime, formatRelativeTime } from '@/lib/formatDateTime';
import {
  countNewsHtmlWords,
  sanitizeNewsHtml,
  truncateNewsHtmlWords,
} from '@/lib/sanitizeNewsHtml';
import type {
  NewsCommentItem,
  NewsPostItem,
  NewsReplyItem,
  NewsViewer,
} from '@/types/news';
import type { UserRole } from '@/types';
import RichTextEditor from '@/components/news/RichTextEditor';
import UserPublicProfileModal from '@/components/news/UserPublicProfileModal';

const MAX_IMAGE_BYTES = 100 * 1024;

const roleStyles: Record<UserRole, string> = {
  candidate: 'bg-emerald-50 text-emerald-700',
  recruiter: 'bg-violet-50 text-violet-700',
  admin: 'bg-indigo-50 text-indigo-700',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function responseError(value: unknown, fallback: string): string {
  if (typeof value !== 'object' || value === null) return fallback;
  const error = 'error' in value && typeof value.error === 'string'
    ? value.error
    : '';
  const message = 'message' in value && typeof value.message === 'string'
    ? value.message
    : '';
  return error || message || fallback;
}

async function readResponseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('The server returned an invalid response.');
  }
}

function isLikeResponse(
  value: unknown
): value is { liked: boolean; likeCount: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'liked' in value &&
    typeof value.liked === 'boolean' &&
    'likeCount' in value &&
    typeof value.likeCount === 'number' &&
    Number.isFinite(value.likeCount)
  );
}

function hasComments(
  value: unknown
): value is { comments: NewsPostItem['comments'] } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'comments' in value &&
    Array.isArray(value.comments)
  );
}

export default function NewsFeedClient({
  initialPosts,
  viewer,
}: {
  initialPosts: NewsPostItem[];
  viewer: NewsViewer | null;
}) {
  const [posts, setPosts] = useState(initialPosts);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageSizeBytes, setImageSizeBytes] = useState<number | null>(null);
  const [isOptimizingImage, setIsOptimizingImage] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [pendingLikeId, setPendingLikeId] = useState<string | null>(null);
  const [pendingCommentId, setPendingCommentId] = useState<string | null>(null);
  const [pendingCommentLikeId, setPendingCommentLikeId] = useState<string | null>(null);
  const [pendingReplyLikeId, setPendingReplyLikeId] = useState<string | null>(null);
  const [pendingReplyKey, setPendingReplyKey] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingToComment, setReplyingToComment] = useState<string | null>(null);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});
  const [expandedRepliesByCommentId, setExpandedRepliesByCommentId] = useState<
    Record<string, boolean>
  >({});
  const [expandedPostContent, setExpandedPostContent] = useState<Record<string, boolean>>({});
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<{
    id: string;
    title: string;
    content: string;
    imageDataUrl: string;
    originalImageDataUrl: string;
  } | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const wordCount = countNewsHtmlWords(content);
  const getReplyKey = (postId: string, commentId: string) =>
    `${postId}:${commentId}`;
  const toggleCommentThread = (postId: string) => {
    setExpandedThreads((current) => ({
      ...current,
      [postId]: !current[postId],
    }));
  };
  const applyComments = (
    postId: string,
    comments: NewsPostItem['comments']
  ) => {
    setPosts((current) =>
      current.map((item) =>
        item.id === postId
          ? { ...item, comments, commentCount: comments.length }
          : item
      )
    );
  };

  const handleImageSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    setComposerError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageDataUrl('');
      setImageSizeBytes(null);
      setComposerError('Choose a JPEG, PNG, or WebP image.');
      return;
    }

    setIsOptimizingImage(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1200,
        fallbackDimension: 320,
        dimensions: [1200, 1024, 900, 768, 640, 512, 384, 320],
        qualitySteps: [0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.44, 0.36, 0.28, 0.2, 0.12, 0.08],
        maxBytes: MAX_IMAGE_BYTES,
        maxSourceBytes: Number.MAX_SAFE_INTEGER,
      });
      setImageDataUrl(compressed.dataUrl);
      setImageSizeBytes(compressed.sizeBytes);
    } catch (error) {
      setImageDataUrl('');
      setImageSizeBytes(null);
      setComposerError(
        error instanceof Error
          ? error.message
          : 'Could not optimize the selected image below 100 KB.'
      );
    } finally {
      setIsOptimizingImage(false);
    }
  };

  const handlePublish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (viewer?.role !== 'admin' || isPublishing) return;
    setComposerError(null);

    if (!title.trim()) {
      setComposerError('Headline is required.');
      return;
    }
    if (wordCount === 0) {
      setComposerError('Post body is required.');
      return;
    }
    if (wordCount > 500) {
      setComposerError('Post body cannot exceed 500 words.');
      return;
    }

    const temporaryId = `temporary-${crypto.randomUUID()}`;
    const optimisticPost: NewsPostItem = {
      id: temporaryId,
      title: title.trim(),
      content: sanitizeNewsHtml(content.trim()),
      imageDataUrl,
      authorId: viewer.id,
      authorName: viewer.name,
      authorAvatar: viewer.avatarUrl,
      authorDesignation: 'Platform Administrator',
      createdAt: new Date().toISOString(),
      likeCount: 0,
      isLikedByMe: false,
      commentCount: 0,
      comments: [],
    };
    setPosts((current) => [optimisticPost, ...current]);
    setIsPublishing(true);

    try {
      const response = await fetch('/api/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          content: sanitizeNewsHtml(content.trim()),
          imageDataUrl,
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to publish this post.'));
      }

      setPosts((current) =>
        current.map((post) =>
          post.id === temporaryId ? (result as NewsPostItem) : post
        )
      );
      setTitle('');
      setContent('');
      setImageDataUrl('');
      setImageSizeBytes(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
    } catch (error) {
      setPosts((current) => current.filter((post) => post.id !== temporaryId));
      setComposerError(
        error instanceof Error ? error.message : 'Unable to publish this post.'
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const handleToggleLike = async (post: NewsPostItem) => {
    if (!viewer || pendingLikeId) return;
    setFeedError(null);
    setPendingLikeId(post.id);
    setPosts((current) =>
      current.map((item) =>
        item.id === post.id
          ? {
              ...item,
              isLikedByMe: !post.isLikedByMe,
              likeCount: item.likeCount + (post.isLikedByMe ? -1 : 1),
            }
          : item
      )
    );

    try {
      const response = await fetch(`/api/news/${post.id}/like`, {
        method: 'POST',
        credentials: 'include',
      });
      const result = await readResponseJson(response);
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to update your like.'));
      }
      if (!isLikeResponse(result)) {
        throw new Error('The server returned an invalid like response.');
      }
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? {
                ...item,
                isLikedByMe: result.liked,
                likeCount: result.likeCount,
              }
            : item
        )
      );
    } catch (error) {
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? {
                ...item,
                isLikedByMe: post.isLikedByMe,
                likeCount: post.likeCount,
              }
            : item
        )
      );
      setFeedError(
        error instanceof Error ? error.message : 'Unable to update your like.'
      );
    } finally {
      setPendingLikeId(null);
    }
  };

  const handleToggleCommentLike = async (
    post: NewsPostItem,
    comment: NewsCommentItem
  ) => {
    if (!viewer || pendingCommentLikeId) return;
    const pendingKey = getReplyKey(post.id, comment.id);
    setPendingCommentLikeId(pendingKey);
    setFeedError(null);
    applyComments(
      post.id,
      post.comments.map((item) =>
        item.id === comment.id
          ? {
              ...item,
              isLikedByMe: !comment.isLikedByMe,
              likeCount: Math.max(
                0,
                item.likeCount + (comment.isLikedByMe ? -1 : 1)
              ),
            }
          : item
      )
    );

    try {
      const response = await fetch(
        `/api/news/${post.id}/comments/${comment.id}/like`,
        { method: 'POST', credentials: 'include' }
      );
      const result = await readResponseJson(response);
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to update this like.'));
      }
      if (!isLikeResponse(result)) {
        throw new Error('The server returned an invalid like response.');
      }
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? {
                ...item,
                comments: item.comments.map((commentItem) =>
                  commentItem.id === comment.id
                    ? {
                        ...commentItem,
                        isLikedByMe: result.liked,
                        likeCount: result.likeCount,
                      }
                    : commentItem
                ),
              }
            : item
        )
      );
    } catch (error) {
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? {
                ...item,
                comments: item.comments.map((commentItem) =>
                  commentItem.id === comment.id
                    ? {
                        ...commentItem,
                        isLikedByMe: comment.isLikedByMe,
                        likeCount: comment.likeCount,
                      }
                    : commentItem
                ),
              }
            : item
        )
      );
      setFeedError(
        error instanceof Error ? error.message : 'Unable to update this like.'
      );
    } finally {
      setPendingCommentLikeId(null);
    }
  };

  const handleToggleReplyLike = async (
    post: NewsPostItem,
    comment: NewsCommentItem,
    reply: NewsReplyItem
  ) => {
    if (!viewer || pendingReplyLikeId) return;
    const pendingKey = getReplyKey(post.id, reply.id);
    setPendingReplyLikeId(pendingKey);
    setFeedError(null);
    const updateReply = (
      comments: NewsPostItem['comments'],
      isLikedByMe: boolean,
      likeCount: number
    ) =>
      comments.map((item) =>
        item.id === comment.id
          ? {
              ...item,
              replies: item.replies.map((replyItem) =>
                replyItem.id === reply.id
                  ? { ...replyItem, isLikedByMe, likeCount }
                  : replyItem
              ),
            }
          : item
      );
    applyComments(
      post.id,
      updateReply(
        post.comments,
        !reply.isLikedByMe,
        Math.max(0, reply.likeCount + (reply.isLikedByMe ? -1 : 1))
      )
    );

    try {
      const response = await fetch(
        `/api/news/${post.id}/comments/${comment.id}/replies/${reply.id}/like`,
        { method: 'POST', credentials: 'include' }
      );
      const result = await readResponseJson(response);
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to update this like.'));
      }
      if (!isLikeResponse(result)) {
        throw new Error('The server returned an invalid like response.');
      }
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? {
                ...item,
                comments: updateReply(
                  item.comments,
                  result.liked,
                  result.likeCount
                ),
              }
            : item
        )
      );
    } catch (error) {
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? {
                ...item,
                comments: updateReply(
                  item.comments,
                  reply.isLikedByMe,
                  reply.likeCount
                ),
              }
            : item
        )
      );
      setFeedError(
        error instanceof Error ? error.message : 'Unable to update this like.'
      );
    } finally {
      setPendingReplyLikeId(null);
    }
  };

  const submitComment = async (post: NewsPostItem) => {
    const text = (commentDrafts[post.id] || '').trim();
    if (!viewer || !text || pendingCommentId) return;
    if (text.length > 500) {
      setFeedError('Comment must be 500 characters or fewer.');
      return;
    }

    setFeedError(null);
    setPendingCommentId(post.id);
    try {
      const response = await fetch(`/api/news/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to post your comment.'));
      }
      const comments = (result as { comments: NewsPostItem['comments'] }).comments;
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, comments, commentCount: comments.length }
            : item
        )
      );
      setCommentDrafts((current) => ({ ...current, [post.id]: '' }));
      setExpandedThreads((current) => ({ ...current, [post.id]: true }));
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : 'Unable to post your comment.'
      );
    } finally {
      setPendingCommentId(null);
    }
  };

  const handleCommentKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    post: NewsPostItem
  ) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void submitComment(post);
    }
  };

  const submitReply = async (
    post: NewsPostItem,
    comment: NewsCommentItem
  ) => {
    const replyKey = getReplyKey(post.id, comment.id);
    const text = (replyDrafts[replyKey] || '').trim();
    if (!viewer || !text || pendingReplyKey) return;
    if (text.length > 500) {
      setFeedError('Reply must be 500 characters or fewer.');
      return;
    }

    setPendingReplyKey(replyKey);
    setFeedError(null);
    try {
      const response = await fetch(
        `/api/news/${post.id}/comments/${comment.id}/replies`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        }
      );
      const result = await readResponseJson(response);
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to post your reply.'));
      }
      if (!hasComments(result)) {
        throw new Error('The server returned an invalid reply response.');
      }
      applyComments(post.id, result.comments);
      setReplyDrafts((current) => ({ ...current, [replyKey]: '' }));
      setExpandedRepliesByCommentId((current) => ({
        ...current,
        [comment.id]: true,
      }));
      setReplyingToComment(null);
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : 'Unable to post your reply.'
      );
    } finally {
      setPendingReplyKey(null);
    }
  };

  const handleReplyKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    post: NewsPostItem,
    comment: NewsCommentItem
  ) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void submitReply(post, comment);
    }
  };

  const deleteComment = async (post: NewsPostItem, commentId: string) => {
    setFeedError(null);
    try {
      const response = await fetch(
        `/api/news/${post.id}/comments/${commentId}`,
        { method: 'DELETE' }
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to delete this comment.'));
      }
      const comments = (result as { comments: NewsPostItem['comments'] }).comments;
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, comments, commentCount: comments.length }
            : item
        )
      );
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : 'Unable to delete this comment.'
      );
    }
  };

  const deleteReply = async (
    post: NewsPostItem,
    comment: NewsCommentItem,
    reply: NewsReplyItem
  ) => {
    setFeedError(null);
    try {
      const response = await fetch(
        `/api/news/${post.id}/comments/${comment.id}/replies/${reply.id}`,
        { method: 'DELETE' }
      );
      const result = await readResponseJson(response);
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to delete this reply.'));
      }
      if (!hasComments(result)) {
        throw new Error('The server returned an invalid reply response.');
      }
      applyComments(post.id, result.comments);
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : 'Unable to delete this reply.'
      );
    }
  };

  const deletePost = async (post: NewsPostItem) => {
    if (!window.confirm('Delete this news post? This cannot be undone.')) return;
    setFeedError(null);
    try {
      const response = await fetch(`/api/news/${post.id}`, { method: 'DELETE' });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to delete this post.'));
      }
      setPosts((current) => current.filter((item) => item.id !== post.id));
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : 'Unable to delete this post.'
      );
    }
  };

  const beginEdit = (post: NewsPostItem) => {
    setEditingPost({
      id: post.id,
      title: post.title,
      content: post.content,
      imageDataUrl: post.imageDataUrl,
      originalImageDataUrl: post.imageDataUrl,
    });
  };

  const saveEdit = async () => {
    if (!editingPost || isSavingEdit) return;
    if (!editingPost.title.trim() || countNewsHtmlWords(editingPost.content) === 0) {
      setFeedError('Headline and post body are required.');
      return;
    }
    if (countNewsHtmlWords(editingPost.content) > 500) {
      setFeedError('Post body cannot exceed 500 words.');
      return;
    }

    setIsSavingEdit(true);
    setFeedError(null);
    try {
      const response = await fetch(`/api/news/${editingPost.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editingPost.title.trim(),
          content: sanitizeNewsHtml(editingPost.content.trim()),
          ...(editingPost.imageDataUrl !== editingPost.originalImageDataUrl
            ? { imageDataUrl: editingPost.imageDataUrl }
            : {}),
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(responseError(result, 'Unable to save this post.'));
      }
      const updatedPost = result as NewsPostItem;
      setPosts((current) =>
        current.map((post) => (post.id === updatedPost.id ? updatedPost : post))
      );
      setEditingPost(null);
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : 'Unable to save this post.'
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-6">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Newspaper className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">News Feed</h1>
            <p className="text-sm text-slate-500">
              Official updates and announcements from sale-me.
            </p>
          </div>
        </div>
      </header>

      {viewer?.role === 'admin' && (
        <section className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Publish an announcement</h2>
          </div>
          <form className="space-y-4" onSubmit={(event) => void handlePublish(event)}>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Headline / Title</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={160}
                required
                placeholder="What would you like everyone to know?"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Post Body</span>
              <RichTextEditor
                value={content}
                onChange={setContent}
                placeholder="Write your announcement..."
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                <ImagePlus className="h-4 w-4 text-indigo-600" />
                Optional image
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => void handleImageSelection(event)}
                  className="sr-only"
                />
              </label>
              {isOptimizingImage && (
                <span role="status" className="text-xs font-medium text-indigo-700">
                  Optimizing image...
                </span>
              )}
              {imageSizeBytes !== null && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  {Math.ceil(imageSizeBytes / 1024)} KB
                </span>
              )}
              {imageDataUrl && (
                <div className="relative h-16 w-24 overflow-hidden rounded-lg border border-slate-200">
                  <Image
                    src={imageDataUrl}
                    alt="Announcement image preview"
                    width={96}
                    height={64}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageDataUrl('');
                      setImageSizeBytes(null);
                      if (imageInputRef.current) imageInputRef.current.value = '';
                    }}
                    aria-label="Remove selected image"
                    className="absolute top-1 right-1 rounded-full bg-white/90 p-1 text-slate-700 shadow-sm hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
            {composerError && (
              <p role="alert" className="text-xs font-medium text-rose-700">
                {composerError}
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  isPublishing ||
                  isOptimizingImage ||
                  wordCount === 0 ||
                  wordCount > 500 ||
                  !title.trim() ||
                  !content.trim()
                }
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {isPublishing ? 'Publishing...' : 'Publish post'}
              </button>
            </div>
          </form>
        </section>
      )}

      {feedError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {feedError}
        </p>
      )}

      {posts.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Newspaper className="mx-auto h-8 w-8 text-slate-300" />
          <h2 className="mt-3 text-sm font-semibold text-slate-800">No news yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Official sale-me updates will appear here.
          </p>
        </section>
      ) : (
        posts.map((post) => {
          const postWordCount = countNewsHtmlWords(post.content);
          const needsExpansion = postWordCount > 100;
          const isExpanded = expandedPostContent[post.id] === true;
          const isThreadExpanded = expandedThreads[post.id] === true;
          const previewHtml = truncateNewsHtmlWords(post.content, 100);
          return (
            <article
              key={post.id}
              id={`post-${post.id}`}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
            >
              <div className="flex items-start justify-between gap-3 p-5 pb-3">
                <div className="flex min-w-0 items-center gap-3">
                  {post.authorAvatar ? (
                    <Image
                      src={post.authorAvatar}
                      alt=""
                      width={40}
                      height={40}
                      unoptimized
                      className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 ring-1 ring-slate-200">
                      {getInitials(post.authorName)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setProfileUserId(post.authorId)}
                        className="truncate text-sm font-bold text-slate-900 hover:underline"
                      >
                        {post.authorName}
                      </button>
                      <span title="Verified Official">
                        <BadgeCheck
                          className="h-4 w-4 text-indigo-600"
                          aria-label="Verified Official"
                        />
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        {post.authorDesignation}
                      </span>
                    </div>
                    <time
                      dateTime={post.createdAt}
                      title={formatProfessionalDateTime(post.createdAt)}
                      className="text-xs text-slate-500"
                    >
                      {formatRelativeTime(post.createdAt)}
                    </time>
                  </div>
                </div>
                {viewer?.role === 'admin' && !post.id.startsWith('temporary-') && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => beginEdit(post)}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void deletePost(post)}
                      aria-label={`Delete ${post.title}`}
                      className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {editingPost?.id === post.id ? (
                <div className="space-y-3 px-5 pb-5">
                  <input
                    value={editingPost.title}
                    onChange={(event) =>
                      setEditingPost({ ...editingPost, title: event.target.value })
                    }
                    maxLength={160}
                    aria-label="Edit headline"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-400"
                  />
                  <RichTextEditor
                    value={editingPost.content}
                    onChange={(nextContent) =>
                      setEditingPost({ ...editingPost, content: nextContent })
                    }
                    placeholder="Edit post body..."
                  />
                  {editingPost.imageDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPost({ ...editingPost, imageDataUrl: '' })
                      }
                      className="text-xs font-semibold text-rose-700 hover:underline"
                    >
                      Remove attached image
                    </button>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingPost(null)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void saveEdit()}
                      disabled={
                        isSavingEdit ||
                        countNewsHtmlWords(editingPost.content) === 0 ||
                        countNewsHtmlWords(editingPost.content) > 500 ||
                        !editingPost.title.trim() ||
                        !editingPost.content.trim()
                      }
                      className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {isSavingEdit ? 'Saving...' : 'Save changes'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="px-5 pb-4">
                  <h2 className="text-base font-bold leading-snug text-slate-900">
                    {post.title}
                  </h2>
                  {needsExpansion && !isExpanded ? (
                    <>
                      <div
                        className="mt-2 break-words text-sm leading-relaxed text-slate-700 [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-bold [&_h4]:my-2 [&_h4]:text-base [&_h4]:font-semibold [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                        dangerouslySetInnerHTML={{ __html: previewHtml }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPostContent((current) => ({
                            ...current,
                            [post.id]: true,
                          }))
                        }
                        className="mt-1 text-sm font-medium text-indigo-600 hover:underline"
                      >
                        Expand
                      </button>
                    </>
                  ) : (
                    <div
                      className="mt-2 break-words text-sm leading-relaxed text-slate-700 [&_h3]:my-2 [&_h3]:text-lg [&_h3]:font-bold [&_h4]:my-2 [&_h4]:text-base [&_h4]:font-semibold [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                      dangerouslySetInnerHTML={{
                        __html: sanitizeNewsHtml(post.content),
                      }}
                    />
                  )}
                  {needsExpansion && isExpanded && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPostContent((current) => ({
                          ...current,
                          [post.id]: false,
                        }))
                      }
                      className="mt-1 text-sm font-medium text-indigo-600 hover:underline"
                    >
                      Show less
                    </button>
                  )}
                  {post.imageDataUrl && (
                    <Image
                      src={post.imageDataUrl}
                      alt=""
                      width={960}
                      height={640}
                      unoptimized
                      className="mt-4 max-h-96 w-full rounded-xl border border-slate-100 object-cover"
                    />
                  )}
                </div>
              )}

              <div className="border-t border-slate-100 px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(post)}
                    disabled={!viewer || pendingLikeId === post.id || post.id.startsWith('temporary-')}
                    title={viewer ? (post.isLikedByMe ? 'Unlike' : 'Like') : 'Sign in to like'}
                    className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      post.isLikedByMe
                        ? 'bg-rose-50 text-rose-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-rose-600'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${post.isLikedByMe ? 'fill-current' : ''}`}
                    />
                    {post.likeCount} {post.likeCount === 1 ? 'Like' : 'Likes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCommentThread(post.id)}
                    aria-expanded={isThreadExpanded}
                    className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-indigo-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {post.commentCount} {post.commentCount === 1 ? 'Comment' : 'Comments'}
                  </button>
                </div>

                <div
                  className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
                    isThreadExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                  aria-hidden={!isThreadExpanded}
                  inert={!isThreadExpanded}
                >
                  <div className="overflow-hidden">
                    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                    {post.comments.map((comment) => {
                      const replyKey = getReplyKey(post.id, comment.id);
                      return (
                        <div key={comment.id}>
                          <div className="flex items-start gap-2.5">
                            {comment.userAvatar ? (
                              <Image
                                src={comment.userAvatar}
                                alt=""
                                width={32}
                                height={32}
                                unoptimized
                                className="h-8 w-8 shrink-0 rounded-full border border-slate-200 object-cover"
                              />
                            ) : (
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                                {comment.userName.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setProfileUserId(comment.userId)}
                                  className="text-xs font-semibold text-slate-800 hover:underline"
                                >
                                  {comment.userName}
                                </button>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${roleStyles[comment.userRole]}`}
                                >
                                  {comment.userRole}
                                </span>
                                <time
                                  dateTime={comment.createdAt}
                                  title={formatProfessionalDateTime(comment.createdAt)}
                                  className="text-[10px] text-slate-500"
                                >
                                  {formatRelativeTime(comment.createdAt)}
                                </time>
                                {comment.canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => void deleteComment(post, comment.id)}
                                    aria-label={`Delete comment by ${comment.userName}`}
                                    className="ml-auto rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-700"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                              <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700">
                                {comment.text}
                              </p>
                              <div className="mt-2 flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleCommentLike(post, comment)}
                                  disabled={!viewer || pendingCommentLikeId === replyKey}
                                  className={`inline-flex items-center gap-1 text-[10px] font-semibold disabled:opacity-50 ${
                                    comment.isLikedByMe
                                      ? 'text-indigo-700'
                                      : 'text-slate-500 hover:text-indigo-700'
                                  }`}
                                >
                                  <ThumbsUp
                                    className={`h-3 w-3 ${comment.isLikedByMe ? 'fill-current' : ''}`}
                                  />
                                  Like · {comment.likeCount}
                                </button>
                                {viewer && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReplyingToComment((current) =>
                                        current === replyKey ? null : replyKey
                                      )
                                    }
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-indigo-700"
                                  >
                                    <CornerUpLeft className="h-3 w-3" />
                                    Reply
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {comment.replies.length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRepliesByCommentId((current) => ({
                                    ...current,
                                    [comment.id]:
                                      current[comment.id] !== true,
                                  }))
                                }
                                aria-label="Toggle replies"
                                aria-expanded={
                                  expandedRepliesByCommentId[comment.id] === true
                                }
                                title={
                                  expandedRepliesByCommentId[comment.id] === true
                                    ? 'Collapse replies'
                                    : 'Expand replies'
                                }
                                className="ml-8 mt-1 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-700"
                              >
                                {expandedRepliesByCommentId[comment.id] === true ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                              {expandedRepliesByCommentId[comment.id] === true && (
                                <div className="ml-8 mt-2 space-y-2 border-l-2 border-slate-200 pl-3">
                              {comment.replies.map((reply) => {
                                const pendingKey = getReplyKey(post.id, reply.id);
                                return (
                                  <div key={reply.id} className="flex items-start gap-2">
                                    {reply.userAvatar ? (
                                      <Image
                                        src={reply.userAvatar}
                                        alt=""
                                        width={26}
                                        height={26}
                                        unoptimized
                                        className="h-7 w-7 shrink-0 rounded-full border border-slate-200 object-cover"
                                      />
                                    ) : (
                                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                                        {reply.userName.slice(0, 1).toUpperCase()}
                                      </span>
                                    )}
                                    <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setProfileUserId(reply.userId)}
                                          className="text-[11px] font-semibold text-slate-800 hover:underline"
                                        >
                                          {reply.userName}
                                        </button>
                                        <span
                                          className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase ${roleStyles[reply.userRole]}`}
                                        >
                                          {reply.userRole}
                                        </span>
                                        <time
                                          dateTime={reply.createdAt}
                                          title={formatProfessionalDateTime(reply.createdAt)}
                                          className="text-[9px] text-slate-500"
                                        >
                                          {formatRelativeTime(reply.createdAt)}
                                        </time>
                                        {reply.canDelete && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void deleteReply(post, comment, reply)
                                            }
                                            aria-label={`Delete reply by ${reply.userName}`}
                                            className="ml-auto rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-700"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </button>
                                        )}
                                      </div>
                                      <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700">
                                        {reply.text}
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleToggleReplyLike(post, comment, reply)
                                        }
                                        disabled={
                                          !viewer ||
                                          pendingReplyLikeId === pendingKey
                                        }
                                        className={`mt-2 inline-flex items-center gap-1 text-[10px] font-semibold disabled:opacity-50 ${
                                          reply.isLikedByMe
                                            ? 'text-indigo-700'
                                            : 'text-slate-500 hover:text-indigo-700'
                                        }`}
                                      >
                                        <ThumbsUp
                                          className={`h-3 w-3 ${reply.isLikedByMe ? 'fill-current' : ''}`}
                                        />
                                        Like · {reply.likeCount}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                                </div>
                              )}
                            </>
                          )}

                          {viewer && replyingToComment === replyKey && (
                            <div className="ml-8 mt-2 flex gap-2">
                              <input
                                value={replyDrafts[replyKey] || ''}
                                onChange={(event) =>
                                  setReplyDrafts((current) => ({
                                    ...current,
                                    [replyKey]: event.target.value,
                                  }))
                                }
                                onKeyDown={(event) =>
                                  handleReplyKeyDown(event, post, comment)
                                }
                                maxLength={500}
                                placeholder={`Reply to ${comment.userName}...`}
                                aria-label={`Reply to comment by ${comment.userName}`}
                                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-400"
                              />
                              <button
                                type="button"
                                onClick={() => void submitReply(post, comment)}
                                disabled={
                                  pendingReplyKey === replyKey ||
                                  !(replyDrafts[replyKey] || '').trim()
                                }
                                className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {pendingReplyKey === replyKey ? 'Replying...' : 'Reply'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {viewer ? (
                      <div className="flex gap-2">
                        <input
                          value={commentDrafts[post.id] || ''}
                          onChange={(event) =>
                            setCommentDrafts((current) => ({
                              ...current,
                              [post.id]: event.target.value,
                            }))
                          }
                          onKeyDown={(event) => handleCommentKeyDown(event, post)}
                          maxLength={500}
                          placeholder="Write a comment..."
                          aria-label={`Comment on ${post.title}`}
                          className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-400"
                        />
                        <button
                          type="button"
                          onClick={() => void submitComment(post)}
                          disabled={
                            pendingCommentId === post.id ||
                            !(commentDrafts[post.id] || '').trim()
                          }
                          className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {pendingCommentId === post.id ? 'Posting...' : 'Post'}
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        <Link href="/login" className="font-semibold text-indigo-700 hover:underline">
                          Sign in
                        </Link>{' '}
                        to join the conversation.
                      </p>
                    )}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })
      )}
      <UserPublicProfileModal
        userId={profileUserId}
        onClose={() => setProfileUserId(null)}
      />
    </main>
  );
}
