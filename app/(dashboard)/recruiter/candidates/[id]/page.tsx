import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Briefcase, Clock3, MapPin } from 'lucide-react';
import { getActiveRecruiterProfile, getCandidateById } from '@/actions/recruiterActions';
import { getRecruiterAssessments } from '@/actions/assessmentActions';
import { getMyHiringPipelines } from '@/actions/pipelineActions';
import CandidateActionPanels from '@/components/recruiter/CandidateActionPanels';
import InviteCandidateModal from '@/components/recruiter/InviteCandidateModal';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import PortfolioShowcase from '@/components/candidate/PortfolioShowcase';
import CompanyWebsiteLink from '@/components/candidate/CompanyWebsiteLink';
import EducationHistoryCard from '@/components/candidate/EducationHistoryCard';
import PublicIdTag from '@/components/ui/PublicIdTag';
import { recordCandidateProfileVisit } from '@/actions/visitActions';
import { ACTIVE_PIPELINE_STATUSES } from '@/lib/pipelineStatus';

async function CandidateDetails({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ invite?: string }>;
}) {
  await connection();
  const [{ id }, { invite }] = await Promise.all([params, searchParams]);
  const [data, recruiter, assessments, pipelines] = await Promise.all([
    getCandidateById(id, true),
    getActiveRecruiterProfile(),
    getRecruiterAssessments(),
    getMyHiringPipelines(),
  ]);
  if (!data || !recruiter) notFound();

  const { candidate } = data;
  const activePipeline = pipelines.find(
    (pipeline) =>
      pipeline.candidateUserId === candidate.userId &&
      ACTIVE_PIPELINE_STATUSES.includes(pipeline.status)
  );
  if (candidate.userId && candidate.userId !== recruiter.userId) {
    await recordCandidateProfileVisit(candidate.userId);
  }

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
            <PublicIdTag publicId={candidate.publicId} copyable />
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
                <Clock3 className="h-3.5 w-3.5" />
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

      </article>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Briefcase className="h-4 w-4 text-indigo-600" />
            <h2>Work History</h2>
          </div>
          {candidate.workHistory && candidate.workHistory.length > 0 ? (
            <div className="mt-3 space-y-3">
              {candidate.workHistory.map((work) => (
                <article
                  key={work.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <p className="text-xs font-bold text-slate-900">{work.jobTitle}</p>
                  <p className="text-xs text-slate-600">
                    {work.company}
                    {work.companyWebsite && (
                      <CompanyWebsiteLink url={work.companyWebsite} />
                    )}
                    {work.location ? ` · ${work.location}` : ''}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {work.startDate} – {work.isCurrent ? 'Present' : work.endDate}
                  </p>
                  {work.description && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {work.description}
                    </p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">No work history added yet.</p>
          )}
        </section>
        <EducationHistoryCard
          education={candidate.education}
          educationType={candidate.educationType}
          practicalLearningSummary={candidate.practicalLearningSummary}
        />
      </section>

      <PortfolioShowcase candidate={candidate} />

      <CandidateActionPanels
        candidateId={candidate.id}
        candidateName={candidate.fullName}
        candidateIsVerified={candidate.isVerifiedByAdmin === true}
        recruiterName={recruiter.fullName}
        companyName={recruiter.companyName}
      />
      {candidate.userId && (
        <div className="flex justify-end">
          <InviteCandidateModal
            candidate={{
              userId: candidate.userId,
              fullName: candidate.fullName,
              publicId: candidate.publicId,
              isVerifiedByAdmin: candidate.isVerifiedByAdmin === true,
            }}
            assessments={assessments}
            activePipelineStatus={activePipeline?.status}
            initialOpen={invite === 'true' && !activePipeline}
          />
        </div>
      )}
    </div>
  );
}

export default function CandidateDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ invite?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-[34rem] animate-pulse rounded-2xl bg-slate-100" />}>
      <CandidateDetails params={params} searchParams={searchParams} />
    </Suspense>
  );
}
