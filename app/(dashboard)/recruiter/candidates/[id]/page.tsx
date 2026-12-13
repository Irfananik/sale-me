import { Suspense } from 'react';
import Link from 'next/link';
import { io } from 'next/cache';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  MapPin,
  Briefcase,
  GraduationCap,
  Eye,
  MessageSquare,
  Mail,
} from 'lucide-react';
import { getCandidateById } from '@/actions/recruiterActions';
import CandidateActionPanels from '@/components/recruiter/CandidateActionPanels';
import {
  RecruiterLeftSidebar,
  RecruiterRightSidebar,
} from '@/components/shared/RecruiterSidebars';

interface CandidateDetailPageProps {
  params: Promise<{ id: string }>;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function RecruiterCandidateDetailPage({
  params,
}: CandidateDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-xs">
            Loading candidate profile...
          </div>
        </div>
      }
    >
      <CandidateDetailContent params={params} />
    </Suspense>
  );
}

async function CandidateDetailContent({ params }: CandidateDetailPageProps) {
  await io();
  const { id } = await params;
  const result = await getCandidateById(id, true);

  if (!result) {
    notFound();
  }

  const { candidate, feedback, totalCandidates } = result;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Sticky Sidebar */}
        <div className="lg:col-span-3">
          <RecruiterLeftSidebar />
        </div>

        {/* Center Candidate Profile & Recruiter Actions */}
        <main className="space-y-4 lg:col-span-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:self-start lg:pr-2">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Talent Feed
            </Link>

            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" />
                {candidate.profileViewsCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                {candidate.feedbackCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />
                {candidate.invitationsCount}
              </span>
            </div>
          </div>

          {/* Profile Overview Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-start gap-4">
              {candidate.avatarUrl ? (
                <img
                  src={candidate.avatarUrl}
                  alt={candidate.fullName}
                  className="h-20 w-20 shrink-0 rounded-2xl border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-xl font-bold text-indigo-700">
                  {getInitials(candidate.fullName)}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h1 className="text-lg font-bold text-slate-900">{candidate.fullName}</h1>
                <p className="text-xs font-semibold text-indigo-700">{candidate.headline}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {candidate.location}
                  </span>
                  <span>{candidate.experienceYears} years experience</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    {candidate.availability.replaceAll('_', ' ')}
                  </span>
                </div>
              </div>
            </div>

            {candidate.bio && (
              <p className="mt-4 text-xs leading-relaxed text-slate-600">{candidate.bio}</p>
            )}

            {/* Skills */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {candidate.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700"
                >
                  {skill}
                </span>
              ))}
            </div>

            {/* Work History */}
            {candidate.workHistory && candidate.workHistory.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  <Briefcase className="h-4 w-4 text-indigo-600" />
                  <span>Work History</span>
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {candidate.workHistory.map((work) => (
                    <div
                      key={work.id}
                      className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="font-bold text-slate-800">{work.jobTitle}</p>
                        <span className="text-[11px] text-slate-500">
                          {work.startDate || 'Start'} —{' '}
                          {work.isCurrent ? 'Present' : work.endDate || 'End'}
                        </span>
                      </div>
                      <p className="font-medium text-indigo-600">
                        {work.company}
                        {work.location ? ` • ${work.location}` : ''}
                      </p>
                      {work.description && (
                        <p className="mt-1 leading-relaxed text-slate-600">{work.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Academic Background */}
            {candidate.education && candidate.education.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  <GraduationCap className="h-4 w-4 text-indigo-600" />
                  <span>Academic Background</span>
                </div>
                <div className="mt-2.5 space-y-2">
                  {candidate.education.map((edu) => (
                    <div
                      key={edu.id}
                      className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"
                    >
                      <p className="font-bold text-slate-800">
                        {edu.degree} in {edu.fieldOfStudy}
                      </p>
                      <p className="text-slate-600">
                        {edu.institution} • {edu.graduationYear}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Recruiter Invite & Feedback Forms */}
          <CandidateActionPanels
            candidateId={candidate.id}
            candidateName={candidate.fullName}
          />

          {/* Existing Recruiter Feedback Notes */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">
              Recruiter Feedback Notes ({feedback.length})
            </h2>
            {feedback.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No feedback notes posted yet.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {feedback.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{item.recruiterName}</span>
                      <span className="text-[11px] text-slate-400">{item.createdAt}</span>
                    </div>
                    <p className="text-[11px] font-medium text-indigo-600">{item.companyName}</p>
                    <p className="mt-1 leading-relaxed text-slate-600">{item.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>

        {/* Right Sticky Sidebar */}
        <div className="lg:col-span-3">
          <RecruiterRightSidebar totalCandidates={totalCandidates} />
        </div>
      </div>
    </div>
  );
}