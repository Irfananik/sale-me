import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Briefcase, GraduationCap, MapPin } from 'lucide-react';
import { getActiveRecruiterProfile, getCandidateById } from '@/actions/recruiterActions';
import CandidateActionPanels from '@/components/recruiter/CandidateActionPanels';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

async function CandidateDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const [data, recruiter] = await Promise.all([
    getCandidateById(id, true),
    getActiveRecruiterProfile(),
  ]);
  if (!data || !recruiter) notFound();

  const { candidate } = data;

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900">Candidate Profile</h1>
          <p className="text-xs text-slate-500">Review profile details and connect with this candidate.</p>
        </div>
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Talent Hub
        </Link>
      </header>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start gap-4">
          {candidate.avatarUrl ? (
            <Image
              src={candidate.avatarUrl}
              alt={candidate.fullName}
              width={64}
              height={64}
              unoptimized
              className="h-16 w-16 shrink-0 rounded-2xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-lg font-bold text-indigo-700">
              {candidate.fullName
                .split(/\s+/)
                .filter(Boolean)
                .map((part) => part[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{candidate.fullName}</h2>
              {candidate.isVerifiedByAdmin && (
                <VerifiedBadge role="candidate" variant="pill" />
              )}
            </div>
            <p className="mt-1 text-sm font-medium text-slate-700">{candidate.headline}</p>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {candidate.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5" />
                {candidate.isFreshGraduate
                  ? 'Fresh Graduate'
                  : `${candidate.experienceYears} years experience`}
              </span>
              <span className="inline-flex items-center gap-1">
                <GraduationCap className="h-3.5 w-3.5" />
                {candidate.availability.replaceAll('_', ' ')}
              </span>
            </div>
          </div>
        </div>

        {candidate.bio && (
          <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
            {candidate.bio}
          </p>
        )}

        {candidate.skills.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {candidate.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        {candidate.workHistory && candidate.workHistory.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-bold text-slate-900">Work Experience</h3>
            <div className="mt-3 space-y-3">
              {candidate.workHistory.map((work) => (
                <div key={work.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-900">{work.jobTitle}</p>
                  <p className="text-xs text-slate-600">
                    {work.company}{work.location ? ` · ${work.location}` : ''}
                  </p>
                  {work.description && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{work.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </article>

      <CandidateActionPanels
        candidateId={candidate.id}
        candidateName={candidate.fullName}
        recruiterName={recruiter.fullName}
        companyName={recruiter.companyName}
      />
    </div>
  );
}

export default function CandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-[34rem] animate-pulse rounded-2xl bg-slate-100" />}>
      <CandidateDetails params={params} />
    </Suspense>
  );
}
