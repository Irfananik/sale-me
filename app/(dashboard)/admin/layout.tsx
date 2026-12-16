import { Suspense, type ReactNode } from 'react';
import { requireRoleSession } from '@/lib/authGuard';

async function AdminAccessGuard({ children }: { children: ReactNode }) {
  await requireRoleSession(['admin']);
  return children;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-64 animate-pulse rounded-2xl bg-slate-100" />}>
      <AdminAccessGuard>{children}</AdminAccessGuard>
    </Suspense>
  );
}
