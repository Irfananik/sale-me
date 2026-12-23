import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  MessageSquareText,
  MapPin,
  Briefcase,
  GraduationCap,
  PencilLine,
  CalendarClock,
} from 'lucide-react';
import { getCandidateDashboardData } from '@/actions/candidateActions';
import { getCareerFunnelData, getMyHiringPipelines } from '@/actions/pipelineActions';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import PortfolioShowcase from '@/components/candidate/PortfolioShowcase';
import CompanyWebsiteLink from '@/components/candidate/CompanyWebsiteLink';
import PublicIdTag from '@/components/ui/PublicIdTag';
import CandidateProfileInsight from '@/components/candidate/CandidateProfileInsight';
import CandidatePipelineList from '@/components/candidate/CandidatePipelineList';
import { ACTIVE_PIPELINE_STATUSES } from '@/lib/pipelineStatus';
import { formatProfessionalDateTime } from '@/lib/formatDateTime';

const AVAILABILITY_LABELS: Record<string, { label: string; badge: string }> = {
  actively_looking: {
    label: 'Actively Looking',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  open_to_offers: {
    label: 'Open to Offers',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  not_available: {
    label: 'Not Available',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

async function LiveCandidateOverview() {
  await connection();

  const pipelineItems = await getMyHiringPipelines();
  const [data, careerFunnel] = await Promise.all([
    getCandidateDashboardData(),
    getCareerFunnelData(),
  ]);
  if (!data) {
    redirect('/login');
  }

  const { candidate, feedback, recentProfileViews, totalProfileVisits } = data;
  const activePipelineCount = pipelineItems.filter((pipeline) =>
    ACTIVE_PIPELINE_STATUSES.includes(pipeline.status)
  ).length;
  const pendingOffer = pipelineItems.find((pipeline) => pipeline.status === 'offer_sent');
  const nextSlot = pipelineItems
    .flatMap((pipeline) => {
      if (
        pipeline.selectedSlot &&
        ['slot_selected', 'interview_scheduled'].includes(pipeline.status)
      ) {
        return [{
          pipeline,
          startAt: pipeline.selectedSlot.startAt,
          slotType:
            pipeline.status === 'interview_scheduled' || pipeline.track === 'direct_interview'
              ? 'Interview'
              : 'Assessment',
        }];
      }
      if (!['invited', 'interview_slots_proposed'].includes(pipeline.status)) {
        return [];
      }
      return pipeline.proposedSlots
        .filter((slot) => !slot.isBooked)
        .map((slot) => ({
          pipeline,
          startAt: slot.startAt,
          slotType:
            pipeline.status === 'interview_slots_proposed' || pipeline.track === 'direct_interview'
              ? 'Interview'
              : 'Assessment',
        }));
    })
    .sort((left, right) => left.startAt.localeCompare(right.startAt))[0];
  const availability =
    AVAILABILITY_LABELS[candidate.availability] ||
    AVAILABILITY_LABELS.actively_looking;

  return (
    <div className="space-y-6">
          {/* Profile Summary Hero Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="flex items-start gap-4">
                {candidate.avatarUrl ? (
                  <img
                    src={candidate.avatarUrl}
                    alt={candidate.fullName}
                    className="h-16 w-16 shrink-0 rounded-2xl border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-lg font-bold text-indigo-700">
                    {getInitials(candidate.fullName) || 'CN'}
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-extrabold text-slate-900">
                      {candidate.fullName}
                    </h1>
                    {candidate.isVerifiedByAdmin && (
                      <VerifiedBadge role="candidate" variant="pill" />
                    )}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${availability.badge}`}
                    >
                      {availability.label}
                    </span>
                  </div>
                  <PublicIdTag publicId={candidate.publicId} copyable />
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {candidate.headline}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {candidate.location}
                    </span>
                    <span className="flex items-center gap-1">
                      <Briefcase className="h-3.5 w-3.5" />
                      {candidate.isFreshGraduate
                        ? 'Fresh Graduate'
                        : `${candidate.experienceYears} yr(s) experience`}
                    </span>
                  </div>
                </div>
              </div>

              <Link
                href="/candidate/profile"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit Profile
              </Link>
            </div>

            {candidate.bio && (
              <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
                {candidate.bio}
              </p>
            )}

            {/* Skills */}
            <div className="mt-4">
              <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                Core Skills
              </p>
              {candidate.skills.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {candidate.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-xs font-medium text-indigo-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  No skills added yet.{' '}
                  <Link
                    href="/candidate/profile"
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Add your tech stack
                  </Link>
                </p>
              )}
            </div>
          </section>

          <PortfolioShowcase candidate={candidate} />

          {/* Live Metrics Row */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Recruiter Feedback
                </span>
                <MessageSquareText className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {feedback.length}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Active Hiring Pipelines
                </span>
                <MessageSquareText className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {activePipelineCount}
              </p>
            </div>
          </section>

          <CandidateProfileInsight
            candidate={candidate}
            careerFunnel={careerFunnel}
            recentProfileViews={recentProfileViews}
            totalProfileVisits={totalProfileVisits}
            feedback={feedback}
            pipelines={pipelineItems}
            compact
          />
          <section className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-xs">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-indigo-600" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Active Pipeline &amp; Next Steps
                  </h2>
                </div>
                {pendingOffer ? (
                  <p className="mt-2 text-xs text-slate-600">
                    Pending offer from <strong>{pendingOffer.companyName}</strong> for{' '}
                    {pendingOffer.roleTitle}. Review and respond to your offer.
                  </p>
                ) : nextSlot ? (
                  <p className="mt-2 text-xs text-slate-600">
                    Next {nextSlot.slotType.toLowerCase()} with{' '}
                    <strong>{nextSlot.pipeline.companyName}</strong> for{' '}
                    {nextSlot.pipeline.roleTitle}:{' '}
                    {formatProfessionalDateTime(nextSlot.startAt)}.
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    {activePipelineCount > 0
                      ? `${activePipelineCount} active ${activePipelineCount === 1 ? 'opportunity' : 'opportunities'} in your hiring pipeline.`
                      : 'No upcoming assessment or interview slots, or pending offers.'}
                  </p>
                )}
              </div>
              <Link
                href="#hiring-pipelines"
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                View Hiring Pipeline
              </Link>
            </div>
          </section>
          <div id="hiring-pipelines" className="scroll-mt-24">
            <CandidatePipelineList pipelines={pipelineItems} />
          </div>

          {/* Work History & Education Grid */}
          <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Work Experience */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Briefcase className="h-4 w-4 text-indigo-600" />
                <h2>Work Experience</h2>
              </div>

              {candidate.isFreshGraduate ? (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  Listed as a <strong>Fresh Graduate</strong> ready for entry-level or internship roles.
                </p>
              ) : (candidate.workHistory?.length || 0) > 0 ? (
                <div className="mt-3 space-y-3">
                  {candidate.workHistory?.map((work) => (
                    <div
                      key={work.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                    >
                      <p className="text-xs font-bold text-slate-900">
                        {work.jobTitle}
                      </p>
                      <p className="text-xs font-medium text-indigo-600">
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
                        <p className="mt-1.5 text-xs text-slate-600">
                          {work.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  No work history added yet.
                </p>
              )}
            </div>

            {/* Education */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <GraduationCap className="h-4 w-4 text-indigo-600" />
                <h2>Education</h2>
              </div>

              {candidate.education.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {candidate.education.map((edu) => (
                    <div
                      key={edu.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                    >
                      <p className="text-xs font-bold text-slate-900">
                        {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ')}
                      </p>
                      <p className="text-xs font-medium text-slate-700">
                        {edu.institution}
                      </p>
                      {edu.isCurrent ? (
                        <p className="mt-0.5 text-[11px] text-slate-500">Currently studying</p>
                      ) : typeof edu.graduationYear === 'number' ? (
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Graduation: {edu.graduationYear}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  No education entries added yet.
                </p>
              )}
            </div>
          </section>

    </div>
  );
}

export default function CandidateDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      }
    >
      <LiveCandidateOverview />
    </Suspense>
  );
}