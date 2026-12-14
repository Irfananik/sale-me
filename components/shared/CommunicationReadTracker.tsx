'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  markCandidateFeedbackRead,
  markCandidateInvitationsRead,
} from '@/actions/candidateActions';
import {
  markRecruiterFeedbackRead,
  markRecruiterInvitationsRead,
} from '@/actions/recruiterActions';

type ReadMode =
  | 'candidate-feedback'
  | 'candidate-invitations'
  | 'recruiter-feedback'
  | 'recruiter-invitations';

interface CommunicationReadTrackerProps {
  mode: ReadMode;
}

export default function CommunicationReadTracker({
  mode,
}: CommunicationReadTrackerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const markAsRead = async () => {
      try {
        const result =
          mode === 'candidate-feedback'
            ? await markCandidateFeedbackRead()
            : mode === 'candidate-invitations'
              ? await markCandidateInvitationsRead()
              : mode === 'recruiter-feedback'
                ? await markRecruiterFeedbackRead()
                : await markRecruiterInvitationsRead();

        if (!active) return;
        if (!result.success) {
          setError(result.error || 'Could not update notification status.');
          return;
        }
        router.refresh();
      } catch (actionError) {
        if (active) {
          setError(
            actionError instanceof Error
              ? actionError.message
              : 'Could not update notification status.'
          );
        }
      }
    };

    void markAsRead();
    return () => {
      active = false;
    };
  }, [mode, pathname, router]);

  if (!error) return null;

  return (
    <p
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
    >
      {error}
    </p>
  );
}
