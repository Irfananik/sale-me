import type { LatestEducationSummary } from '@/types';

export interface EducationSummaryInput {
  degree?: string;
  institution?: string;
  fieldOfStudy?: string;
  graduationYear?: number;
  isCurrent?: boolean;
}

export function formatLatestEducation(
  educationListOrItem:
    | EducationSummaryInput
    | readonly EducationSummaryInput[]
    | null
    | undefined
): LatestEducationSummary | null {
  const entries = Array.isArray(educationListOrItem)
    ? educationListOrItem
    : educationListOrItem
      ? [educationListOrItem]
      : [];
  if (entries.length === 0) return null;

  const selected =
    entries.find((entry) => entry.isCurrent === true) ||
    entries.reduce<EducationSummaryInput | undefined>((latest, entry) => {
      if (typeof entry.graduationYear !== 'number' || !Number.isFinite(entry.graduationYear)) {
        return latest;
      }
      return !latest ||
        typeof latest.graduationYear !== 'number' ||
        entry.graduationYear > latest.graduationYear
        ? entry
        : latest;
    }, undefined) ||
    entries[0];

  const degree = (selected.degree || '').trim();
  const fieldOfStudy = (selected.fieldOfStudy || '').trim();
  const institution = (selected.institution || '').trim();
  const qualification = [degree, fieldOfStudy].filter(Boolean).join(' ');
  const summaryParts = [qualification, institution].filter(Boolean);
  if (summaryParts.length === 0) return null;

  const graduationYear =
    typeof selected.graduationYear === 'number' &&
    Number.isFinite(selected.graduationYear)
      ? selected.graduationYear
      : undefined;
  let summary = summaryParts.join(' • ');
  if (selected.isCurrent) {
    summary += ' (Current)';
  } else if (graduationYear !== undefined) {
    summary += ` (${graduationYear})`;
  }

  return {
    summary,
    degree,
    institution,
    ...(fieldOfStudy ? { fieldOfStudy } : {}),
    ...(graduationYear !== undefined ? { graduationYear } : {}),
    isCurrent: selected.isCurrent === true,
  };
}
