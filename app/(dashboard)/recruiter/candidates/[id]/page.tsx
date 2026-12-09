'use client';

import { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  MapPin,
  Briefcase,
  GraduationCap,
  MessageSquarePlus,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { MOCK_CANDIDATES, MOCK_FEEDBACK_NOTES, FeedbackNoteItem } from '@/lib/mockData';
import { RecruiterLeftSidebar, RecruiterRightSidebar } from '@/components/shared/RecruiterSidebars';

export default function CandidateDetailPage() {
  const params = useParams<{ id: string }>();
  const candidate = useMemo(
    () => MOCK_CANDIDATES.find((c) => c.id === params?.id) || MOCK_CANDIDATES[0],
    [params?.id]
  );

  const [feedbackList, setFeedbackList] = useState<FeedbackNoteItem[]>(
    MOCK_FEEDBACK_NOTES.slice(0, 1)
  );
  const [commentText, setCommentText] = useState('');
  const [recruiterName, setRecruiterName] = useState('Haruka Sato');
  const [companyName, setCompanyName] = useState('Kyoto Cloud Labs');

  const [jobRole, setJobRole] = useState('Full-Stack Engineer');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteSentToast, setInviteSentToast] = useState<string | null>(null);

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    const newNote: FeedbackNoteItem = {
      id: `fb-${Date.now()}`,
      recruiterName: recruiterName.trim() || 'Recruiter',
      companyName: companyName.trim() || 'Hiring Company',
      comment: commentText.trim(),
      createdAt: 'Just now',
    };

    setFeedbackList([newNote, ...feedbackList]);
    setCommentText('');
  };

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobRole.trim()) return;

    setInviteSentToast(
      `Interview invitation sent to ${candidate.fullName} for "${jobRole.trim()}"!`
    );
    setInviteMessage('');
    setTimeout(() => setInviteSentToast(null), 4000);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {inviteSentToast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {inviteSentToast}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Sticky Sidebar */}
        <div className="lg:col-span-3">
          <RecruiterLeftSidebar />
        </div>

        {/* Center Main Content */}
        <section className="space-y-5 lg:col-span-6">
          {/* Top Back Bar */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-600"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Talent Feed
            </Link>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              Candidate Profile
            </span>
          </div>

          {/* Candidate Full Profile Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h1 className="text-xl font-bold text-slate-900">{candidate.fullName}</h1>
            <p className="text-sm font-medium text-indigo-600">{candidate.headline}</p>

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {candidate.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                {candidate.experienceYears} years experience
              </span>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600">{candidate.bio}</p>

            {/* Skills */}
            <div className="mt-4">
              <h2 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Core Skills
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {candidate.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {/* Education */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                <GraduationCap className="h-4 w-4 text-indigo-600" />
                <span>Education</span>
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
                    <p className="text-slate-500">
                      {edu.institution} • Class of {edu.graduationYear}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Direct Interview Invitation Form */}
          <form
            onSubmit={handleSendInvite}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Send className="h-4 w-4 text-indigo-600" />
              <span>Send Direct Interview Invitation</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Shortlist {candidate.fullName} and notify their dashboard immediately
            </p>

            <div className="mt-3 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Target Role *</label>
                <input
                  type="text"
                  required
                  value={jobRole}
                  onChange={(e) => setJobRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Invitation Message
                </label>
                <textarea
                  rows={2}
                  value={inviteMessage}
                  onChange={(e) => setInviteMessage(e.target.value)}
                  placeholder="Share interview format, timeline, or role details..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send Invitation
                </button>
              </div>
            </div>
          </form>

          {/* Recruiter Feedback & Inline Notes */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <MessageSquarePlus className="h-4 w-4 text-indigo-600" />
              <span>Feedback &amp; Screening Notes</span>
            </div>

            <form onSubmit={handleAddComment} className="mt-3 space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={recruiterName}
                  onChange={(e) => setRecruiterName(e.target.value)}
                  placeholder="Your Name"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Company Name"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>

              <textarea
                rows={2}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write constructive feedback or screening notes for this candidate..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Post Feedback Note
                </button>
              </div>
            </form>

            <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
              {feedbackList.map((note) => (
                <div
                  key={note.id}
                  className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      {note.recruiterName} • {note.companyName}
                    </span>
                    <span className="text-slate-400">{note.createdAt}</span>
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-600">{note.comment}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Sticky Sidebar */}
        <div className="lg:col-span-3">
          <RecruiterRightSidebar totalCandidates={MOCK_CANDIDATES.length} />
        </div>
      </div>
    </div>
  );
}