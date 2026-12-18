'use client';

import { useState } from 'react';
import RecruiterProfileModal from '@/components/candidate/RecruiterProfileModal';
import VerifiedBadge from '@/components/ui/VerifiedBadge';

interface RecruiterProfileButtonProps {
  recruiterUserId?: string;
  recruiterName: string;
  isVerifiedByAdmin?: boolean;
}

export default function RecruiterProfileButton({
  recruiterUserId,
  recruiterName,
  isVerifiedByAdmin,
}: RecruiterProfileButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const profileId = recruiterUserId?.trim() || null;

  return (
    <span className="inline-flex items-center gap-1.5">
      {profileId ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={`View recruiter profile for ${recruiterName}`}
          className="text-indigo-700 underline-offset-2 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {recruiterName}
        </button>
      ) : (
        <span>{recruiterName}</span>
      )}
      {isVerifiedByAdmin && (
        <VerifiedBadge role="recruiter" variant="icon" />
      )}
      {profileId && (
        <RecruiterProfileModal
          recruiterUserId={isOpen ? profileId : null}
          onClose={() => setIsOpen(false)}
        />
      )}
    </span>
  );
}
