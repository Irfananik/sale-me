'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import { BriefcaseBusiness, Building2, ExternalLink, Loader2, MapPin, X } from 'lucide-react';
import { getRecruiterPublicProfile } from '@/actions/candidateActions';
import type { RecruiterPublicProfile } from '@/types';
import VerifiedBadge from '@/components/ui/VerifiedBadge';
import PublicIdTag from '@/components/ui/PublicIdTag';

interface RecruiterProfileModalProps {
  recruiterUserId: string | null;
  onClose: () => void;
}

type RecruiterProfileLoadState =
  | { userId: string; profile: RecruiterPublicProfile | null }
  | { userId: string; error: true };

function getWebsiteHref(website?: string): string | null {
  if (!website) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function RecruiterProfileModal({
  recruiterUserId,
  onClose,
}: RecruiterProfileModalProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const [loadState, setLoadState] = useState<RecruiterProfileLoadState | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!recruiterUserId) return;

    let cancelled = false;
    void getRecruiterPublicProfile(recruiterUserId)
      .then((result) => {
        if (!cancelled) setLoadState({ userId: recruiterUserId, profile: result });
      })
      .catch((error: unknown) => {
        console.error('[recruiter-profile]', error);
        if (!cancelled) setLoadState({ userId: recruiterUserId, error: true });
      });

    return () => {
      cancelled = true;
    };
  }, [recruiterUserId]);

  useEffect(() => {
    if (!recruiterUserId) return;

    const previousFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [recruiterUserId]);

  if (!recruiterUserId) return null;

  const currentLoadState =
    loadState?.userId === recruiterUserId ? loadState : null;
  const profile =
    currentLoadState && 'profile' in currentLoadState
      ? currentLoadState.profile
      : null;
  const isLoading = currentLoadState === null;
  const hasError =
    currentLoadState !== null && 'error' in currentLoadState;
  const websiteHref = getWebsiteHref(profile?.companyWebsite);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={isLoading}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
          <div className="flex min-w-0 items-center gap-3">
            {profile?.avatarUrl ? (
              <Image
                src={profile.avatarUrl}
                alt={profile.fullName}
                width={56}
                height={56}
                unoptimized
                className="h-14 w-14 shrink-0 rounded-2xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-sm font-bold text-indigo-700">
                {profile ? getInitials(profile.fullName) : <Building2 className="h-6 w-6" />}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={titleId} className="text-base font-bold text-slate-900">
                  {profile?.fullName || 'Recruiter profile'}
                </h2>
                {profile?.isVerifiedByAdmin && (
                  <VerifiedBadge role="recruiter" variant="pill" />
                )}
              </div>
              <PublicIdTag publicId={profile?.publicId} />
              <p className="mt-1 text-xs text-slate-500">
                {profile?.jobTitle || profile?.companyName || 'Recruiter'}
                {profile?.jobTitle && profile.companyName ? ` · ${profile.companyName}` : ''}
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close recruiter profile"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="p-5">
          {isLoading ? (
            <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Loading recruiter profile...
            </div>
          ) : hasError ? (
            <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
              Could not load recruiter profile. Please try again.
            </p>
          ) : !profile ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              Recruiter profile details are not available yet.
            </p>
          ) : (
            <div className="space-y-4">
              <dl className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm">
                <div className="flex items-start gap-2">
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Company
                    </dt>
                    <dd className="mt-0.5 flex items-center gap-2 font-medium text-slate-800">
                      {profile.companyLogoUrl && (
                        <Image
                          src={profile.companyLogoUrl}
                          alt=""
                          width={28}
                          height={28}
                          unoptimized
                          className="h-7 w-7 rounded-md border border-slate-200 bg-white object-contain p-0.5"
                        />
                      )}
                      {profile.companyName || 'Not provided'}
                    </dd>
                  </div>
                </div>
                {profile.jobTitle && (
                  <div className="flex items-start gap-2">
                    <BriefcaseBusiness className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Position
                      </dt>
                      <dd className="mt-0.5 font-medium text-slate-800">{profile.jobTitle}</dd>
                    </div>
                  </div>
                )}
                {profile.location && (
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Location
                      </dt>
                      <dd className="mt-0.5 font-medium text-slate-800">{profile.location}</dd>
                    </div>
                  </div>
                )}
                {websiteHref && (
                  <div className="flex items-start gap-2">
                    <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Website
                      </dt>
                      <dd className="mt-0.5">
                        <a
                          href={websiteHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all font-medium text-indigo-600 hover:underline"
                        >
                          {profile.companyWebsite}
                        </a>
                      </dd>
                    </div>
                  </div>
                )}
              </dl>
              {profile.bio && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    About
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {profile.bio}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
