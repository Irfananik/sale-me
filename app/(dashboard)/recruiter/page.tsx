import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { Building2, BriefcaseBusiness, CheckCircle2, Clock3, MessageSquareText } from 'lucide-react';
import {
  getActiveRecruiterProfile,
  getRecruiterCommunications,
  getRecruiterShortlistedCandidates,
  getRecruiterOverviewStats,
} from '@/actions/recruiterActions';
import { getHiringFunnelData, getMyHiringPipelines } from '@/actions/pipelineActions';
import { getRecruiterAssessments } from '@/actions/assessmentActions';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import ShortlistedCandidatesCard from '@/components/recruiter/ShortlistedCandidatesCard';
import PublicIdTag from '@/components/ui/PublicIdTag';
import LocalizedText from '@/components/shared/LocalizedText';
import RecruiterHiringChart from '@/components/charts/RecruiterHiringChart';
import HiringPipelineManager from '@/components/recruiter/HiringPipelineManager';
import FeedbackListClient from '@/components/candidate/FeedbackListClient';

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'RC';
}

async function RecruiterOverviewContent({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  await connection();
  const { notice } = await searchParams;
  const [hiringPipelines, assessments, profile, stats, hiringFunnel, communications] = await Promise.all([
    getMyHiringPipelines(),
    getRecruiterAssessments(),
    getActiveRecruiterProfile(),
    getRecruiterOverviewStats(),
    getHiringFunnelData(),
    getRecruiterCommunications(),
  ]);
  const shortlistedCandidates = await getRecruiterShortlistedCandidates();
  if (!profile || !stats || !communications) {
    redirect('/login');
  }

  const pipelineMessages = hiringPipelines
    .flatMap((pipeline) => [
      {
        id: `${pipeline.id}-interview-message`,
        type: 'Interview update',
        companyName: pipeline.companyName,
        roleTitle: pipeline.roleTitle,
        message: pipeline.interviewDetails.formalMessage,
        createdAt: pipeline.interviewDetails.sharedAt || pipeline.updatedAt,
      },
      {
        id: `${pipeline.id}-outcome-reason`,
        type: 'Hiring outcome',
        companyName: pipeline.companyName,
        roleTitle: pipeline.roleTitle,
        message: pipeline.outcomeReason,
        createdAt: pipeline.updatedAt,
      },
    ])
    .filter((message) => message.message.trim().length > 0);

  const metrics = [
    {
      label: 'Total Invites Sent',
      value: stats.totalInvitesSent,
      icon: BriefcaseBusiness,
      style: 'text-indigo-600',
    },
    {
      label: 'Pending Replies',
      value: stats.pendingReplies,
      icon: Clock3,
      style: 'text-amber-600',
    },
    {
      label: 'Accepted Interviews',
      value: stats.acceptedInterviews,
      icon: CheckCircle2,
      style: 'text-emerald-600',
    },
    {
      label: 'Feedback Notes Given',
      value: stats.totalFeedbackNotesGiven,
      icon: MessageSquareText,
      style: 'text-violet-600',
    },
  ];
  let safeWebsite: string | null = null;
  if (profile.companyWebsite) {
    try {
      const websiteUrl = new URL(profile.companyWebsite);
      if (websiteUrl.protocol === 'http:' || websiteUrl.protocol === 'https:') {
        safeWebsite = websiteUrl.href;
      }
    } catch {
      safeWebsite = null;
    }
  }

  return (
    <section className="space-y-5">
      {notice === 'pending_approval' && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          Your recruiter account is awaiting administrator approval. Outreach unlocks once an administrator approves your account.
        </div>
      )}
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            <LocalizedText messageKey="dashboard.recruiter" />
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Your company profile and communication activity.
          </p>
        </div>
        <Link
          href="/recruiter/profile"
          className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Edit Profile
        </Link>
      </div>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          {profile.avatarUrl ? (
            <Image
              src={profile.avatarUrl}
              alt={profile.fullName}
              width={72}
              height={72}
              unoptimized
              className="h-18 w-18 shrink-0 rounded-2xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-lg font-bold text-indigo-700">
              {getInitials(profile.fullName)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{profile.fullName}</h2>
              {profile.isVerifiedByAdmin && (
                <VerifiedBadge role="recruiter" variant="pill" />
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                {profile.companyLogoUrl && (
                  <Image
                    src={profile.companyLogoUrl}
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="h-5 w-5 rounded-full border border-white bg-white object-contain p-0.5"
                  />
                )}
                {profile.companyName}
              </span>
            </div>
            <PublicIdTag publicId={profile.publicId} copyable />
            <p className="mt-1 text-sm font-medium text-slate-700">{profile.jobTitle}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              {profile.location}
            </p>
            {safeWebsite && (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:underline"
              >
                {profile.companyWebsite}
              </a>
            )}
          </div>
        </div>
        {profile.bio && (
          <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
            {profile.bio}
          </p>
        )}
        {profile.hiringFocus.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {profile.hiringFocus.map((focus) => (
              <span key={focus} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                {focus}
              </span>
            ))}
          </div>
        )}
      </article>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {metrics.map(({ label, value, icon: Icon, style }) => (
          <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{label}</span>
              <Icon className={`h-4 w-4 ${style}`} />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Recruiter Feedback &amp; Pipeline Updates</h2>
        <div className="mt-3">
          <FeedbackListClient
            feedback={communications.feedback}
            pipelineMessages={pipelineMessages}
          />
        </div>
      </section>

      <RecruiterHiringChart data={hiringFunnel} />
      <HiringPipelineManager pipelines={hiringPipelines} assessments={assessments} />
      <ShortlistedCandidatesCard candidates={shortlistedCandidates} />
    </section>
  );
}

export default function RecruiterOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100" />}>
      <RecruiterOverviewContent searchParams={searchParams} />
    </Suspense>
  );
}
