import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';

async function CandidateProfileRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ invite?: string }>;
}) {
  await connection();
  const [{ id }, { invite }] = await Promise.all([params, searchParams]);
  const query = invite === 'true' ? '?invite=true' : '';
  return redirect(`/recruiter/candidates/${encodeURIComponent(id)}${query}`);
}

export default function CandidateProfileAlias({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ invite?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-[34rem] animate-pulse rounded-2xl bg-slate-100" />}>
      <CandidateProfileRedirect params={params} searchParams={searchParams} />
    </Suspense>
  );
}
