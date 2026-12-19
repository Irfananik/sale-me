import { Suspense } from 'react';
import Image from 'next/image';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  Eye,
  MessageSquareText,
  Mail,
  MapPin,
  Briefcase,
  GraduationCap,
  PencilLine,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { getCandidateDashboardData } from '@/actions/candidateActions';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import RecruiterProfileButton from '@/components/candidate/RecruiterProfileButton';
import PortfolioShowcase from '@/components/candidate/PortfolioShowcase';
import CompanyWebsiteLink from '@/components/candidate/CompanyWebsiteLink';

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

  const data = await getCandidateDashboardData();
  if (!data) {
    redirect('/login');
  }

  const { candidate, feedback, invitations } = data;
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
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Profile Views
                </span>
                <Eye className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {candidate.profileViewsCount}
              </p>
            </div>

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
                  Interview Invites
                </span>
                <Mail className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {invitations.length}
              </p>
            </div>
          </section>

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

          {/* Recent Invitations & Recruiter Feedback */}
          <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Invitations */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Recent Interview Invitations
                </h2>
                <Link
                  href="/candidate/invitations"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  View all
                </Link>
              </div>

              {invitations.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {invitations.slice(0, 3).map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-xl border border-slate-100 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900">
                          {inv.jobRole}
                        </p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 capitalize">
                          {inv.status === 'accepted' ? (
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Clock className="h-3 w-3 text-amber-600" />
                          )}
                          {inv.status}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-indigo-600">
                        {inv.companyLogoUrl && (
                          <Image
                            src={inv.companyLogoUrl}
                            alt=""
                            width={18}
                            height={18}
                            unoptimized
                            className="mr-1 inline-block h-[18px] w-[18px] rounded border border-slate-200 bg-white object-contain p-0.5 align-middle"
                          />
                        )}
                        {inv.companyName} ·{' '}
                        <RecruiterProfileButton
                          recruiterUserId={inv.recruiterId}
                          recruiterName={inv.recruiterName}
                          isVerifiedByAdmin={inv.isVerifiedByAdmin}
                        />
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {inv.message}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  No interview invitations yet. Keep your profile updated to attract recruiters.
                </p>
              )}
            </div>

            {/* Feedback Notes */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Recruiter Feedback Notes
                </h2>
                <Link
                  href="/candidate/insights"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Insights
                </Link>
              </div>

              {feedback.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {feedback.slice(0, 3).map((note) => (
                    <div
                      key={note.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                    >
                      <p className="text-xs font-bold text-slate-900">
                        <RecruiterProfileButton
                          recruiterUserId={note.recruiterId}
                          recruiterName={note.recruiterName}
                          isVerifiedByAdmin={note.isVerifiedByAdmin}
                        />{' '}
                        <span className="font-normal text-slate-500">
                          ({note.companyName})
                        </span>
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        “{note.comment}”
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  No recruiter feedback notes yet.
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