'use client';

import Link from 'next/link';
import { CornerDownRight, Heart, MessageCircle, Newspaper } from 'lucide-react';
import { formatRelativeTime } from '@/lib/formatDateTime';
import { newsHtmlToPlainText } from '@/lib/sanitizeNewsHtml';
import type { LatestNewsItem } from '@/types/news';

export default function LatestNewsWidget({
  items,
}: {
  items: LatestNewsItem[];
}) {
  if (items.length === 0) return null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
        <Newspaper className="h-3.5 w-3.5 text-indigo-600" />
        <h3>Latest Platform News</h3>
      </div>
      <div className="mt-3 space-y-3">
        {items.slice(0, 2).map((item) => (
          <article key={item.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="min-w-0 truncate text-xs font-semibold text-slate-800">
                {item.title}
              </h4>
              <time
                dateTime={item.createdAt}
                className="shrink-0 text-[10px] text-slate-400"
              >
                {formatRelativeTime(item.createdAt)}
              </time>
            </div>
            <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">
              {newsHtmlToPlainText(item.content)}
            </p>
            <div className="mt-1.5 flex items-center gap-3 text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Heart className="h-3 w-3" />
                {item.likeCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="h-3 w-3" />
                {item.commentCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <CornerDownRight className="h-3 w-3" />
                {item.replyCount}
              </span>
            </div>
          </article>
        ))}
      </div>
      <Link
        href="/news"
        className="mt-3 inline-flex items-center text-xs font-semibold text-indigo-700 hover:underline"
      >
        View All News →
      </Link>
    </section>
  );
}
