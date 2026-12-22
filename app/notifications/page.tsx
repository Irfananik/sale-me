import { Suspense } from 'react';
import { connection } from 'next/server';
import { getMyNotifications } from '@/actions/notificationActions';
import NotificationInbox from '@/components/layout/NotificationInbox';

async function NotificationPageContent() {
  await connection();
  const { items } = await getMyNotifications(100);
  return <NotificationInbox initialItems={items} />;
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<div className="mx-auto mt-8 h-96 max-w-3xl animate-pulse rounded-2xl bg-slate-100" />}>
      <NotificationPageContent />
    </Suspense>
  );
}
