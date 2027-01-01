import type { UserRole } from '@/types';

export interface NewsCommentItem {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  userAvatar: string;
  text: string;
  createdAt: string;
  canDelete: boolean;
  likeCount: number;
  isLikedByMe: boolean;
  replies: NewsReplyItem[];
}

export interface NewsReplyItem {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  userAvatar: string;
  text: string;
  createdAt: string;
  canDelete: boolean;
  likeCount: number;
  isLikedByMe: boolean;
}

export interface NewsPostItem {
  id: string;
  authorId: string;
  title: string;
  content: string;
  imageDataUrl: string;
  authorName: string;
  authorAvatar: string;
  authorDesignation: string;
  createdAt: string;
  likeCount: number;
  isLikedByMe: boolean;
  commentCount: number;
  comments: NewsCommentItem[];
}

export interface NewsViewer {
  id: string;
  name: string;
  role: UserRole;
  avatarUrl: string;
}

export interface LatestNewsItem {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  replyCount: number;
}
