import { Suspense } from 'react';
import { connection } from 'next/server';
import { getUserSupportThreads } from '@/actions/supportActions';
import SupportInboxClient from '@/components/shared/SupportInboxClient';

async function LiveCandidateSupportInbox() {
  await connection();
  const threads = await getUserSupportThreads();
  return <SupportInboxClient initialThreads={threads} />;
}

export default function CandidateSupportPage() {
  return (
    <Suspense fallback={<div className="h-[30rem] animate-pulse rounded-2xl bg-slate-100" />}>
      <LiveCandidateSupportInbox />
    </Suspense>
  );
}
