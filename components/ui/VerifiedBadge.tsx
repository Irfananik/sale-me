import { BadgeCheck } from 'lucide-react';

interface VerifiedBadgeProps {
  role: 'candidate' | 'recruiter';
  variant?: 'icon' | 'pill';
  className?: string;
}

const roleStyles = {
  candidate: 'bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-500',
  recruiter: 'bg-gradient-to-r from-orange-500 via-rose-400 to-amber-400',
} as const;

export default function VerifiedBadge({
  role,
  variant = 'icon',
  className = '',
}: VerifiedBadgeProps) {
  const label = role === 'candidate' ? 'Verified Candidate' : 'Verified Recruiter';
  const gradient = roleStyles[role];

  if (variant === 'icon') {
    return (
      <span
        role="img"
        title={label}
        aria-label={label}
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${gradient} text-white shadow-xs ${className}`}
      >
        <BadgeCheck aria-hidden="true" className="h-4 w-4" />
      </span>
    );
  }

  return (
    <span
      role="img"
      title={label}
      aria-label={label}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs ${gradient} ${className}`}
    >
      <BadgeCheck aria-hidden="true" className="h-3.5 w-3.5" />
      Verified
    </span>
  );
}
