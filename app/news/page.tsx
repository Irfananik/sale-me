import { Suspense } from 'react';
import { connection } from 'next/server';
import NewsFeedClient from '@/components/news/NewsFeedClient';
import { getNewsPosts, getNewsViewer } from '@/lib/newsServer';

async function LiveNewsFeed() {
  await connection();
  const viewer = await getNewsViewer();
  const posts = await getNewsPosts(viewer);
  return <NewsFeedClient initialPosts={posts} viewer={viewer} />;
}

function NewsFeedFallback() {
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-6">
      <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
    </main>
  );
}

export default function NewsPage() {
  return (
    <Suspense fallback={<NewsFeedFallback />}>
      <LiveNewsFeed />
    </Suspense>
  );
}
