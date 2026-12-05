import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { MOCK_CANDIDATES } from '@/lib/mockData';
import CandidateProfileForm from '@/components/form/CandidateProfileForm';
import { LeftSubContent, RightSubContent } from '@/components/shared/Sidebars';

export default function CandidateProfilePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Sticky Sidebar */}
        <div className="lg:col-span-3">
          <LeftSubContent />
        </div>

        {/* Center Main Content */}
        <section className="space-y-4 lg:col-span-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:self-start lg:pr-2">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <h1 className="text-base font-bold text-slate-900">Edit Candidate Profile</h1>
              <p className="text-xs text-slate-500">
                Keep your skills and availability updated for recruiters
              </p>
            </div>
            <Link
              href="/candidate"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hub
            </Link>
          </div>

          <CandidateProfileForm initialData={MOCK_CANDIDATES[0]} />
        </section>

        {/* Right Sticky Sidebar */}
        <div className="lg:col-span-3">
          <RightSubContent totalCandidates={MOCK_CANDIDATES.length} />
        </div>
      </div>
    </div>
  );
}