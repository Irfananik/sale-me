import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { getActiveRecruiterProfile } from '@/actions/recruiterActions';
import RecruiterProfileForm from '@/components/recruiter/RecruiterProfileForm';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

async function RecruiterProfileContent() {
  await connection();
  const profile = await getActiveRecruiterProfile();
  if (!profile) {
    redirect('/login');
  }

  return (
    <section className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-bold text-slate-900">Edit Recruiter Profile</h1>
          {profile.isVerifiedByAdmin && (
            <VerifiedBadge role="recruiter" variant="pill" />
          )}
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Keep your company details and hiring focus current for candidates.
        </p>
      </div>
      <RecruiterProfileForm initialData={profile} />
    </section>
  );
}

export default function RecruiterProfilePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
      <RecruiterProfileContent />
    </Suspense>
  );
}
