import { Suspense } from 'react';
import { headers } from 'next/headers';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { getAdminDashboardData } from '@/actions/adminActions';
import AdminDashboardClient from '@/components/admin/AdminDashboardClient';
import { auth } from '@/lib/auth';

async function LiveAdminConsole() {
  await connection();

  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id) {
    redirect('/login');
  }

  const role = (session.user as { role?: string }).role;
  if (role !== 'admin') {
    redirect('/');
  }

  const data = await getAdminDashboardData();
  return (
    <AdminDashboardClient
      initialUsers={data.users}
      initialComments={data.comments}
      initialActivities={data.activities}
    />
  );
}

function AdminConsoleSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8" aria-hidden="true">
      <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.8fr)]">
        <div className="h-[34rem] animate-pulse rounded-xl bg-slate-100" />
        <div className="space-y-6">
          <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminConsoleSkeleton />}>
      <LiveAdminConsole />
    </Suspense>
  );
}
