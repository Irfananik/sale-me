'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { updateRecruiterProfile } from '@/actions/recruiterActions';
import { authClient } from '@/lib/auth-client';
import { compressImageFile, getDataUrlByteSize } from '@/lib/imageCompressor';
import type { RecruiterProfileData } from '@/types';

interface RecruiterProfileFormProps {
  initialData: RecruiterProfileData;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function RecruiterProfileForm({
  initialData,
}: RecruiterProfileFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialData.fullName);
  const [avatarUrl, setAvatarUrl] = useState(initialData.avatarUrl);
  const [avatarSize, setAvatarSize] = useState<number | null>(
    getDataUrlByteSize(initialData.avatarUrl)
  );
  const [isPhotoOptimizing, setIsPhotoOptimizing] = useState(false);
  const [companyLogoUrl, setCompanyLogoUrl] = useState(initialData.companyLogoUrl);
  const [companyLogoSize, setCompanyLogoSize] = useState<number | null>(
    getDataUrlByteSize(initialData.companyLogoUrl)
  );
  const [isLogoOptimizing, setIsLogoOptimizing] = useState(false);
  const [companyName, setCompanyName] = useState(initialData.companyName);
  const [companyWebsite, setCompanyWebsite] = useState(initialData.companyWebsite);
  const [jobTitle, setJobTitle] = useState(initialData.jobTitle);
  const [location, setLocation] = useState(initialData.location);
  const [bio, setBio] = useState(initialData.bio);
  const [hiringFocus, setHiringFocus] = useState(initialData.hiringFocus);
  const [focusInput, setFocusInput] = useState('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [companyLogoError, setCompanyLogoError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handlePhotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setPhotoError(null);
    setSubmitError(null);
    if (!file) return;

    setIsPhotoOptimizing(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 512,
        fallbackDimension: 320,
        maxBytes: 100 * 1024,
      });
      setAvatarUrl(compressed.dataUrl);
      setAvatarSize(compressed.sizeBytes);
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Could not optimize this photo.');
    } finally {
      setIsPhotoOptimizing(false);
    }
  };

  const handleCompanyLogoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setCompanyLogoError(null);
    setSubmitError(null);
    if (!file) return;

    setIsLogoOptimizing(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 400,
        fallbackDimension: 256,
        maxBytes: 100 * 1024,
      });
      setCompanyLogoUrl(compressed.dataUrl);
      setCompanyLogoSize(compressed.sizeBytes);
    } catch (error) {
      setCompanyLogoError(
        error instanceof Error ? error.message : 'Could not optimize the company logo.'
      );
    } finally {
      setIsLogoOptimizing(false);
    }
  };

  const handleAddFocus = () => {
    const focus = focusInput.trim();
    if (focus && !hiringFocus.some((item) => item.toLowerCase() === focus.toLowerCase())) {
      setHiringFocus((current) => [...current, focus]);
      setFocusInput('');
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (photoError || companyLogoError || isPhotoOptimizing || isLogoOptimizing || isPending) return;

    setSubmitError(null);
    setSavedNotice(false);
    startTransition(async () => {
      try {
        const result = await updateRecruiterProfile({
          fullName,
          avatarUrl,
          companyLogoUrl,
          companyName,
          companyWebsite,
          jobTitle,
          location,
          bio,
          hiringFocus,
        });

        if (!result.success) {
          setSubmitError(result.error || 'Could not save your recruiter profile.');
          return;
        }

        const authResult = await authClient.updateUser({
          name: fullName.trim(),
          image: avatarUrl || '',
        });
        if (authResult.error) {
          setSubmitError(authResult.error.message || 'Profile saved, but account details did not refresh.');
          router.refresh();
          return;
        }

        setSavedNotice(true);
        router.refresh();
      } catch (error) {
        setSubmitError(
          error instanceof Error ? error.message : 'Could not save your recruiter profile.'
        );
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {savedNotice && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          Recruiter profile saved and published.
        </div>
      )}
      {submitError && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{submitError}</span>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Profile Photo</h2>
        <p className="text-xs text-slate-500">JPG, PNG, or WebP. Photos are optimized to 100 KB or less.</p>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={`${fullName} profile preview`}
              width={80}
              height={80}
              unoptimized
              className="h-20 w-20 shrink-0 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-indigo-700">
              {getInitials(fullName)}
            </div>
          )}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5 text-indigo-600" />
                Choose Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => void handlePhotoChange(event)}
                  className="hidden"
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarUrl('');
                    setAvatarSize(null);
                    setPhotoError(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
            {isPhotoOptimizing && (
              <p role="status" className="text-xs font-medium text-indigo-600">Optimizing photo...</p>
            )}
            {avatarUrl && avatarSize !== null && !photoError && (
              <p className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                Optimized • {(avatarSize / 1024).toFixed(1)} KB
              </p>
            )}
            {photoError && <p className="text-xs font-semibold text-rose-600">{photoError}</p>}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Recruiter and Company Details</h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {companyLogoUrl ? (
            <Image
              src={companyLogoUrl}
              alt={`${companyName || 'Company'} logo preview`}
              width={64}
              height={64}
              unoptimized
              className="h-16 w-16 rounded-xl border border-slate-200 bg-white object-contain p-1"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-[10px] text-slate-400">
              No logo
            </div>
          )}
          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5 text-indigo-600" />
              Choose Company Logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => void handleCompanyLogoChange(event)}
                className="hidden"
              />
            </label>
            {companyLogoUrl && (
              <button
                type="button"
                onClick={() => {
                  setCompanyLogoUrl('');
                  setCompanyLogoSize(null);
                  setCompanyLogoError(null);
                }}
                className="ml-2 inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove logo
              </button>
            )}
            {isLogoOptimizing && (
              <p role="status" className="text-xs font-medium text-indigo-600">Optimizing logo...</p>
            )}
            {companyLogoUrl && companyLogoSize !== null && (
              <p className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                Optimized • {(companyLogoSize / 1024).toFixed(1)} KB
              </p>
            )}
            {companyLogoError && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {companyLogoError}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="recruiter-full-name" className="block text-xs font-semibold text-slate-700">Full Name *</label>
            <input id="recruiter-full-name" required value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="recruiter-job-title" className="block text-xs font-semibold text-slate-700">Job Title</label>
            <input id="recruiter-job-title" value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="recruiter-company-name" className="block text-xs font-semibold text-slate-700">Company Name *</label>
            <input id="recruiter-company-name" required value={companyName} onChange={(event) => setCompanyName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="recruiter-company-website" className="block text-xs font-semibold text-slate-700">Company Website</label>
            <input id="recruiter-company-website" type="url" value={companyWebsite} onChange={(event) => setCompanyWebsite(event.target.value)} placeholder="https://example.com" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="recruiter-location" className="block text-xs font-semibold text-slate-700">Location</label>
            <input id="recruiter-location" value={location} onChange={(event) => setLocation(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="recruiter-bio" className="block text-xs font-semibold text-slate-700">Recruiter Bio</label>
            <textarea id="recruiter-bio" rows={4} value={bio} onChange={(event) => setBio(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Hiring Focus</h2>
        <p className="text-xs text-slate-500">Add roles, skills, or teams you recruit for.</p>
        <div className="mt-3 flex gap-2">
          <input
            value={focusInput}
            onChange={(event) => setFocusInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                handleAddFocus();
              }
            }}
            placeholder="e.g., Backend Engineering"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="button" onClick={handleAddFocus} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800">
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {hiringFocus.map((focus) => (
            <span key={focus} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              {focus}
              <button
                type="button"
                aria-label={`Remove ${focus}`}
                onClick={() => setHiringFocus((current) => current.filter((item) => item !== focus))}
                className="rounded-full p-0.5 hover:bg-indigo-200"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </section>

      <button
        type="submit"
        disabled={
          isPending ||
          isPhotoOptimizing ||
          isLogoOptimizing ||
          Boolean(photoError) ||
          Boolean(companyLogoError)
        }
        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {isPending ? 'Saving Profile...' : 'Save Recruiter Profile'}
      </button>
    </form>
  );
}
