import { ExternalLink, GraduationCap } from 'lucide-react';
import type { EducationItem, EducationType } from '@/types';

interface EducationHistoryCardProps {
  education: EducationItem[];
  educationType?: EducationType;
  practicalLearningSummary?: string;
  compact?: boolean;
}

function orderEducation(education: EducationItem[]): EducationItem[] {
  return [...education].sort((left, right) => {
    const leftIsCurrent = left.isCurrent === true;
    const rightIsCurrent = right.isCurrent === true;
    if (leftIsCurrent !== rightIsCurrent) {
      return leftIsCurrent ? -1 : 1;
    }

    const leftYear = left.graduationYear;
    const rightYear = right.graduationYear;
    if (typeof leftYear === 'number' && typeof rightYear === 'number') {
      return rightYear - leftYear;
    }
    if (typeof leftYear === 'number') return -1;
    if (typeof rightYear === 'number') return 1;
    return 0;
  });
}

export default function EducationHistoryCard({
  education,
  educationType = 'formal',
  practicalLearningSummary = '',
  compact = false,
}: EducationHistoryCardProps) {
  const entries = orderEducation(education);
  const displayedEntries = compact ? entries.slice(0, 1) : entries;

  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white shadow-xs ${
        compact ? 'p-3.5' : 'p-5'
      }`}
    >
      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <GraduationCap className="h-4 w-4 text-indigo-600" />
        <h2>Education</h2>
      </div>

      {displayedEntries.length > 0 && (
        <div className="mt-3 space-y-3">
          {displayedEntries.map((item) => {
            const program = [item.degree, item.fieldOfStudy]
              .filter(Boolean)
              .join(' in ');
            const graduationLabel = item.entryType === 'course'
              ? 'Online Course / Certification'
              : item.isCurrent
              ? item.graduationYear
                ? `Expected ${item.graduationYear} • Current Student`
                : 'Currently studying'
              : item.graduationYear
                ? `Graduated ${item.graduationYear}`
                : 'Year not provided';

            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <p className="text-xs font-bold text-slate-900">
                  {item.degree || program || item.institution || 'Education'}
                </p>
                {(item.institution || item.fieldOfStudy) && (
                  <p className="mt-0.5 text-xs text-slate-600">
                    {[item.institution, item.fieldOfStudy].filter(Boolean).join(' • ')}
                  </p>
                )}
                <span className="mt-2 inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  {graduationLabel}
                </span>
                {item.entryType === 'course' && item.certificateUrl && (
                  <a
                    href={item.certificateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    View certificate
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
      {educationType === 'self_taught' && practicalLearningSummary && (
        <p className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-600">
          {practicalLearningSummary}
        </p>
      )}
      {displayedEntries.length === 0 && !practicalLearningSummary && (
        <p className="mt-3 text-xs text-slate-500">No education history listed.</p>
      )}
    </section>
  );
}
