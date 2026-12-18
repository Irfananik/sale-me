import { Suspense } from 'react';
import { connection } from 'next/server';
import {
  getUserAnnouncementsAndUnreadCount,
  getUserSupportThreads,
} from '@/actions/supportActions';
import SupportInboxClient from '@/components/shared/SupportInboxClient';

async function LiveCandidateSupportInbox() {
  await connection();
  const [threads, announcementData] = await Promise.all([
    getUserSupportThreads(),
    getUserAnnouncementsAndUnreadCount(),
  ]);
  return (
    <SupportInboxClient
      initialThreads={threads}
      initialAnnouncements={announcementData.announcements}
    />
  );
}

export default function CandidateSupportPage() {
  return (
    <Suspense fallback={<div className="h-[30rem] animate-pulse rounded-2xl bg-slate-100" />}>
      <LiveCandidateSupportInbox />
    </Suspense>
  );
}
