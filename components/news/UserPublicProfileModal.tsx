'use client';

import Image from 'next/image';
import Link from 'next/link';
import { BadgeCheck, BriefcaseBusiness, MapPin, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserPublicProfileData } from '@/types/publicProfile';

function isPublicProfile(value: unknown): value is UserPublicProfileData {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'role' in value &&
    typeof value.role === 'string' &&
    'topSkills' in value &&
    Array.isArray(value.topSkills)
  );
}

function errorMessage(value: unknown): string {
  return typeof value === 'object' && value !== null && 'error' in value &&
    typeof value.error === 'string'
    ? value.error
    : 'Unable to load this public profile.';
}

export default function UserPublicProfileModal({
  userId,
  onClose,
}: {
  userId: string | null;
  onClose: () => void;
}) {
  if (!userId) return null;
  return <LoadedPublicProfileModal key={userId} userId={userId} onClose={onClose} />;
}

function LoadedPublicProfileModal({
  userId,
  onClose,
}: {
  userId: string;
  onClose: () => void;
}) {
  const [profile, setProfile] = useState<UserPublicProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/users/${encodeURIComponent(userId)}/public-profile`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(errorMessage(result));
        }
        if (!isPublicProfile(result)) {
          throw new Error('The server returned an invalid public profile.');
        }
        setProfile(result);
      })
      .catch((fetchError: unknown) => {
        if (fetchError instanceof DOMException && fetchError.name === 'AbortError') {
          return;
        }
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : 'Unable to load this public profile.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [userId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, userId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="public-profile-title"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id="public-profile-title" className="text-sm font-bold text-slate-900">
            Public profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close public profile"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {isLoading ? (
            <p role="status" className="py-10 text-center text-sm text-slate-500">
              Loading public profile...
            </p>
          ) : error ? (
            <p role="alert" className="py-8 text-center text-sm text-rose-700">
              {error}
            </p>
          ) : profile ? (
            <div className="space-y-5">
              <div className="flex items-start gap-4">
                {profile.avatar ? (
                  <Image
                    src={profile.avatar}
                    alt=""
                    width={64}
                    height={64}
                    unoptimized
                    className="h-16 w-16 shrink-0 rounded-2xl border border-slate-200 object-cover"
                  />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-xl font-bold text-indigo-700">
                    {profile.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-lg font-bold text-slate-900">{profile.name}</h3>
                    {profile.isVerified && (
                      <span title="Verified Official">
                        <BadgeCheck
                          className="h-4 w-4 text-indigo-600"
                          aria-label="Verified Official"
                        />
                      </span>
                    )}
                  </div>
                  <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-slate-600">
                    {profile.role}
                  </span>
                  {(profile.title || profile.designation) && (
                    <p className="mt-2 text-sm font-medium text-slate-600">
                      {profile.title || profile.designation}
                    </p>
                  )}
                </div>
              </div>

              {profile.companyName && (
                <p className="flex items-center gap-2 text-sm text-slate-700">
                  <BriefcaseBusiness className="h-4 w-4 text-slate-400" />
                  {profile.companyName}
                </p>
              )}
              {profile.location && (
                <p className="flex items-center gap-2 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {profile.location}
                </p>
              )}
              {profile.headline && (
                <p className="text-sm font-semibold leading-relaxed text-slate-800">
                  {profile.headline}
                </p>
              )}
              {profile.bio && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                  {profile.bio}
                </p>
              )}
              {profile.topSkills.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {profile.topSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
              {profile.viewProfileUrl && (
                <Link
                  href={profile.viewProfileUrl}
                  className="inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  View Full Profile
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
