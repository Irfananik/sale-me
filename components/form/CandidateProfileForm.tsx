'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  BookOpen,
  Plus,
  X,
  Save,
  CheckCircle2,
  GraduationCap,
  Upload,
  AlertCircle,
  Trash2,
  Briefcase,
  Loader2,
} from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { CandidateProfileData, EducationItem, WorkHistoryItem } from '@/types';
import { updateCandidateProfile } from '@/actions/candidateActions';
import type { FeaturedProjectData } from '@/types';

interface CandidateProfileFormProps {
  initialData: CandidateProfileData;
}

const MAX_PHOTO_SIZE_BYTES = 100 * 1024; // 100 KB (102,400 bytes)
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function getDataUrlByteSize(dataUrl: string): number | null {
  const base64 = dataUrl.split(',')[1];
  if (!base64) return null;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

async function compressProjectImage(
  file: File
): Promise<{ dataUrl: string; sizeBytes: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not read the selected image.'));
      image.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image compression is not available in this browser.');

    const startingScale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    let width = Math.max(1, Math.round(image.naturalWidth * startingScale));
    let height = Math.max(1, Math.round(image.naturalHeight * startingScale));

    for (let attempt = 0; attempt < 15; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);

      const quality = Math.max(0.4, 0.86 - attempt * 0.04);
      const dataUrl = canvas.toDataURL('image/webp', quality);
      const sizeBytes = getDataUrlByteSize(dataUrl);
      if (sizeBytes !== null && sizeBytes < MAX_PHOTO_SIZE_BYTES) {
        return { dataUrl, sizeBytes };
      }

      width = Math.max(1, Math.floor(width * 0.82));
      height = Math.max(1, Math.floor(height * 0.82));
    }

    throw new Error('The image could not be compressed below 100 KB. Choose a smaller image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function CandidateProfileForm({ initialData }: CandidateProfileFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialData.fullName);
  const [avatarUrl, setAvatarUrl] = useState(initialData.avatarUrl || '');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoMeta, setPhotoMeta] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [headline, setHeadline] = useState(initialData.headline);
  const [bio, setBio] = useState(initialData.bio);
  const [location, setLocation] = useState(initialData.location);
  const [experienceYears, setExperienceYears] = useState(initialData.experienceYears);
  const [availability, setAvailability] = useState(initialData.availability);
  const [skills, setSkills] = useState<string[]>(initialData.skills);
  const [skillInput, setSkillInput] = useState('');
  const [education, setEducation] = useState<EducationItem[]>(initialData.education);
  const [educationType, setEducationType] = useState(initialData.educationType || 'formal');
  const [practicalLearningSummary, setPracticalLearningSummary] = useState(
    initialData.practicalLearningSummary || ''
  );
  const [workHistory, setWorkHistory] = useState<WorkHistoryItem[]>(initialData.workHistory || []);
  const [isFreshGraduate, setIsFreshGraduate] = useState(initialData.isFreshGraduate || false);
  const [portfolioUrl, setPortfolioUrl] = useState(initialData.portfolioUrl || '');
  const [resumeUrl, setResumeUrl] = useState(initialData.resumeUrl || '');
  const [featuredProject, setFeaturedProject] = useState<FeaturedProjectData>(
    initialData.featuredProject || {
      title: '',
      description: '',
      imageUrl: '',
      githubUrl: '',
    }
  );
  const [featuredImageError, setFeaturedImageError] = useState<string | null>(null);
  const [featuredImageSize, setFeaturedImageSize] = useState<number | null>(
    initialData.featuredProject?.imageUrl
      ? getDataUrlByteSize(initialData.featuredProject.imageUrl)
      : null
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPhotoError(null);
    setSubmitError(null);

    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      e.target.value = '';
      setPhotoError('Please choose a JPG, PNG, or WebP image file.');
      return;
    }

    if (file.size >= MAX_PHOTO_SIZE_BYTES) {
      e.target.value = '';
      const sizeKb = (file.size / 1024).toFixed(1);
      setPhotoError(`Photo is ${sizeKb} KB. It must be less than 100 KB.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
        setPhotoMeta(`${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setAvatarUrl('');
    setPhotoMeta(null);
    setPhotoError(null);
  };

  const handleProjectImageChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setFeaturedImageError(null);
    setSubmitError(null);
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFeaturedImageError('Please choose a JPG, PNG, or WebP image file.');
      return;
    }

    try {
      const compressed = await compressProjectImage(file);
      setFeaturedProject((current) => ({ ...current, imageUrl: compressed.dataUrl }));
      setFeaturedImageSize(compressed.sizeBytes);
    } catch (error) {
      setFeaturedImageError(
        error instanceof Error ? error.message : 'Could not compress the selected image.'
      );
    }
  };

  const handleRemoveProjectImage = () => {
    setFeaturedProject((current) => ({ ...current, imageUrl: '' }));
    setFeaturedImageSize(null);
    setFeaturedImageError(null);
  };

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (trimmed && !skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills([...skills, trimmed]);
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleAddEducation = () => {
    setEducation([
      ...education,
      {
        id: `edu-${Date.now()}`,
        entryType: educationType === 'self_taught' ? 'course' : 'degree',
        degree: '',
        fieldOfStudy: '',
        institution: '',
        graduationYear: undefined,
        isCurrent: false,
        certificateUrl: '',
      },
    ]);
  };

  const handleUpdateEducation = (
    id: string,
    field: keyof EducationItem,
    value: string | number | boolean | undefined
  ) => {
    setEducation((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveEducation = (id: string) => {
    setEducation((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddWorkHistory = () => {
    setWorkHistory([
      ...workHistory,
      {
        id: `work-${Date.now()}`,
        jobTitle: '',
        company: '',
        companyWebsite: '',
        location: '',
        startDate: '',
        endDate: '',
        isCurrent: false,
        description: '',
      },
    ]);
  };

  const handleUpdateWorkHistory = (
    id: string,
    field: keyof WorkHistoryItem,
    value: string | boolean
  ) => {
    setWorkHistory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveWorkHistory = (id: string) => {
    setWorkHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (photoError || featuredImageError || isPending) return;

    setSubmitError(null);

    startTransition(async () => {
      const normalizedWorkHistory = isFreshGraduate
        ? []
        : workHistory.map((item) => ({
            ...item,
            endDate: item.isCurrent ? 'Present' : item.endDate,
          }));

      try {
        const result = await updateCandidateProfile(initialData.id, {
          fullName,
          avatarUrl,
          headline,
          bio,
          location,
          experienceYears,
          availability,
          skills,
          education,
          educationType,
          practicalLearningSummary,
          workHistory: normalizedWorkHistory,
          isFreshGraduate,
          portfolioUrl,
          resumeUrl,
          featuredProject,
        });

        if (result.success) {
          const saved = result.profile;
          if (saved) {
            setFullName(saved.fullName);
            setAvatarUrl(saved.avatarUrl || '');
            setHeadline(saved.headline);
            setBio(saved.bio);
            setLocation(saved.location);
            setExperienceYears(saved.experienceYears);
            setAvailability(saved.availability);
            setSkills(saved.skills);
            setEducation(saved.education);
            setEducationType(saved.educationType);
            setPracticalLearningSummary(saved.practicalLearningSummary);
            setWorkHistory(saved.workHistory || []);
            setIsFreshGraduate(saved.isFreshGraduate || false);
            setPortfolioUrl(saved.portfolioUrl || '');
            setResumeUrl(saved.resumeUrl || '');
            setFeaturedProject(saved.featuredProject);
            setFeaturedImageSize(
              saved.featuredProject.imageUrl
                ? getDataUrlByteSize(saved.featuredProject.imageUrl)
                : null
            );
          }

          await authClient.updateUser({
            name: fullName.trim(),
            image: avatarUrl || '',
          });

          setSavedNotice(true);
          setTimeout(() => setSavedNotice(false), 3500);
          router.refresh();
        } else {
          setSubmitError(result.error || 'Failed to save profile to MongoDB.');
        }
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : 'Failed to save profile to MongoDB.');
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          Profile saved to MongoDB and published!
        </div>
      )}

      {submitError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Profile Photo Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Profile Photo</h2>
        <p className="text-xs text-slate-500">
          JPG, PNG, or WebP — must be less than 100 KB
        </p>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={fullName || 'Candidate preview'}
              className="h-20 w-20 shrink-0 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-lg font-bold text-indigo-700 ring-1 ring-indigo-200">
              {getInitials(fullName)}
            </div>
          )}

          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5 text-indigo-600" />
                <span>Choose Photo (&lt; 100 KB)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>

              {avatarUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>

            {photoMeta && !photoError && (
              <p className="text-xs font-medium text-emerald-700">Selected: {photoMeta}</p>
            )}

            {photoError && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{photoError}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Basic Details Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Basic Information</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Professional Headline *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Full-Stack Next.js & TypeScript Developer"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Summary / Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Highlight your strengths, core stack, and what roles you are targeting..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Location *</label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Experience (Years)
              </label>
              <input
                type="number"
                min={0}
                max={40}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Availability</label>
              <select
                value={availability}
                onChange={(e) =>
                  setAvailability(
                    e.target.value as 'actively_looking' | 'open_to_offers' | 'not_available'
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="actively_looking">Actively Looking</option>
                <option value="open_to_offers">Open to Offers</option>
                <option value="not_available">Not Available</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Portfolio Links & Featured Project Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">
          Portfolio, Resume &amp; Best Project Showcase
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Add links recruiters can use to review your work and a compact preview of your best project.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="candidate-portfolio-url" className="block text-xs font-semibold text-slate-700">
              Portfolio Link
            </label>
            <input
              id="candidate-portfolio-url"
              type="url"
              value={portfolioUrl}
              onChange={(event) => setPortfolioUrl(event.target.value)}
              placeholder="https://your-portfolio.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="candidate-resume-url" className="block text-xs font-semibold text-slate-700">
              CV / Resume Link
            </label>
            <input
              id="candidate-resume-url"
              type="url"
              value={resumeUrl}
              onChange={(event) => setResumeUrl(event.target.value)}
              placeholder="https://drive.google.com/..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="featured-project-title" className="block text-xs font-semibold text-slate-700">
              Best Project Title
            </label>
            <input
              id="featured-project-title"
              type="text"
              maxLength={80}
              value={featuredProject.title}
              onChange={(event) =>
                setFeaturedProject((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="e.g., Real-time collaboration platform"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="featured-project-github" className="block text-xs font-semibold text-slate-700">
              GitHub Repository URL
            </label>
            <input
              id="featured-project-github"
              type="url"
              value={featuredProject.githubUrl}
              onChange={(event) =>
                setFeaturedProject((current) => ({ ...current, githubUrl: event.target.value }))
              }
              placeholder="https://github.com/username/project"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="featured-project-description" className="block text-xs font-semibold text-slate-700">
                Short Description
              </label>
              <span className="text-[11px] text-slate-500">
                {featuredProject.description.length}/240
              </span>
            </div>
            <textarea
              id="featured-project-description"
              rows={3}
              maxLength={240}
              value={featuredProject.description}
              onChange={(event) =>
                setFeaturedProject((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              placeholder="What did you build, and what was your contribution?"
              className="mt-1 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Project Preview Image (&lt; 100 KB)
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start">
              {featuredProject.imageUrl ? (
                <Image
                  src={featuredProject.imageUrl}
                  alt={featuredProject.title ? `${featuredProject.title} preview` : 'Project preview'}
                  width={352}
                  height={224}
                  unoptimized
                  className="h-28 w-full rounded-lg border border-slate-200 object-cover sm:w-44"
                />
              ) : null}
              <div className="space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-indigo-600" />
                  Choose Project Image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => void handleProjectImageChange(event)}
                    className="hidden"
                  />
                </label>
                {featuredProject.imageUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveProjectImage}
                    className="ml-2 inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove image
                  </button>
                )}
                {featuredImageSize !== null && !featuredImageError && (
                  <p className="text-xs font-medium text-slate-600">
                    Preview size: {(featuredImageSize / 1024).toFixed(1)} KB
                  </p>
                )}
                {featuredImageError && (
                  <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {featuredImageError}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Skills Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900">Technical &amp; Core Skills</h2>
        <p className="text-xs text-slate-500">
          Employers use these tags to filter and discover your profile
        </p>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddSkill();
              }
            }}
            placeholder="Add a skill (e.g., Next.js, MongoDB, Python)"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddSkill}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <span
              key={skill}
              className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
            >
              {skill}
              <button
                type="button"
                onClick={() => handleRemoveSkill(skill)}
                className="rounded-full p-0.5 hover:bg-indigo-200"
                aria-label={`Remove ${skill}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Work History Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Work History</h2>
          </div>
          {!isFreshGraduate && (
            <button
              type="button"
              onClick={handleAddWorkHistory}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Position
            </button>
          )}
        </div>

        <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <input
            type="checkbox"
            checked={isFreshGraduate}
            onChange={(e) => setIsFreshGraduate(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-violet-600"
          />
          <span>
            <span className="block text-xs font-semibold text-slate-800">
              I am a fresh graduate or do not have work experience
            </span>
            <span className="mt-0.5 block text-[11px] text-slate-500">
              Select this if you are starting your career or have not worked professionally yet.
            </span>
          </span>
        </label>

        <div className="mt-4 space-y-4">
          {isFreshGraduate ? (
            <div className="rounded-lg border border-pink-100 bg-gradient-to-r from-orange-50 to-violet-50 px-4 py-3 text-xs text-violet-700">
              Work history is optional. Recruiters can review your education, skills, projects, and
              availability.
            </div>
          ) : workHistory.length === 0 ? (
            <button
              type="button"
              onClick={handleAddWorkHistory}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 py-4 text-xs font-semibold text-slate-500 transition hover:border-pink-300 hover:bg-orange-50 hover:text-violet-700"
            >
              <Plus className="h-4 w-4" />
              Add your first work experience
            </button>
          ) : (
            workHistory.map((work) => (
              <div
                key={work.id}
                className="relative rounded-lg border border-slate-200 bg-slate-50 p-3.5"
              >
                <button
                  type="button"
                  onClick={() => handleRemoveWorkHistory(work.id)}
                  className="absolute top-3 right-3 text-slate-400 hover:text-rose-600"
                  aria-label="Remove work history entry"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="grid grid-cols-1 gap-3 pr-6 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Job Title</label>
                    <input
                      type="text"
                      placeholder="e.g., Full-Stack Developer"
                      value={work.jobTitle}
                      onChange={(e) =>
                        handleUpdateWorkHistory(work.id, 'jobTitle', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Company Website
                    </label>
                    <input
                      type="url"
                      placeholder="https://company.com"
                      value={work.companyWebsite}
                      onChange={(e) =>
                        handleUpdateWorkHistory(work.id, 'companyWebsite', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Company</label>
                    <input
                      type="text"
                      placeholder="Company name"
                      value={work.company}
                      onChange={(e) =>
                        handleUpdateWorkHistory(work.id, 'company', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Location</label>
                    <input
                      type="text"
                      placeholder="City, Country"
                      value={work.location}
                      onChange={(e) =>
                        handleUpdateWorkHistory(work.id, 'location', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                      <input
                        type="checkbox"
                        checked={work.isCurrent}
                        onChange={(e) => {
                          handleUpdateWorkHistory(work.id, 'isCurrent', e.target.checked);
                          if (e.target.checked) {
                            handleUpdateWorkHistory(work.id, 'endDate', 'Present');
                          }
                        }}
                        className="h-3.5 w-3.5 accent-violet-600"
                      />
                      I currently work here
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Start Date</label>
                    <input
                      type="month"
                      value={work.startDate}
                      onChange={(e) =>
                        handleUpdateWorkHistory(work.id, 'startDate', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600">End Date</label>
                    <input
                      type="month"
                      value={work.endDate === 'Present' ? '' : work.endDate}
                      disabled={work.isCurrent}
                      onChange={(e) =>
                        handleUpdateWorkHistory(work.id, 'endDate', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600">
                      Responsibilities &amp; Achievements
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Describe your responsibilities, projects, and measurable achievements..."
                      value={work.description}
                      onChange={(e) =>
                        handleUpdateWorkHistory(work.id, 'description', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Academic Background Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {educationType === 'formal' ? (
              <GraduationCap className="h-4 w-4 text-indigo-600" />
            ) : (
              <BookOpen className="h-4 w-4 text-indigo-600" />
            )}
            <h2 className="text-sm font-bold text-slate-900">Education Background</h2>
          </div>
          <button
            type="button"
            onClick={handleAddEducation}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {educationType === 'formal' ? 'Add Degree' : 'Add Course'}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Your latest education appears on recruiter views and feedback threads.
        </p>

        <div className="mt-4">
          <label htmlFor="education-type" className="block text-xs font-semibold text-slate-700">
            Education background
          </label>
          <select
            id="education-type"
            value={educationType}
            onChange={(event) => {
              const nextType = event.target.value as 'formal' | 'self_taught';
              setEducationType(nextType);
              setEducation((current) =>
                current.map((item) => ({
                  ...item,
                  entryType: nextType === 'formal' ? 'degree' : 'course',
                  isCurrent: nextType === 'formal' ? item.isCurrent : false,
                }))
              );
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 sm:max-w-md"
          >
            <option value="formal">Formal Education (School / College / University)</option>
            <option value="self_taught">Practical Skills / Online Courses &amp; Bootcamps (No Degree)</option>
          </select>
        </div>

        {educationType === 'self_taught' && (
          <div className="mt-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="practical-learning-summary" className="block text-xs font-semibold text-slate-700">
                Practical Learning &amp; Skills Summary
              </label>
              <span className="text-[11px] text-slate-500">
                {practicalLearningSummary.length}/240
              </span>
            </div>
            <textarea
              id="practical-learning-summary"
              rows={3}
              maxLength={240}
              value={practicalLearningSummary}
              onChange={(event) => setPracticalLearningSummary(event.target.value)}
              placeholder="Describe hands-on projects, self-directed learning, and practical skills."
              className="mt-1 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
        )}

        <div className="mt-4 space-y-4">
          {education.map((edu) => (
            <div
              key={edu.id}
              className="relative rounded-lg border border-slate-200 bg-slate-50 p-3.5"
            >
              <button
                type="button"
                onClick={() => handleRemoveEducation(edu.id)}
                className="absolute top-3 right-3 text-slate-400 hover:text-rose-600"
                aria-label="Remove education entry"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    {educationType === 'formal' ? 'Degree / Program' : 'Course / Certification Title'}
                  </label>
                  <input
                    type="text"
                    placeholder={educationType === 'formal' ? 'e.g., MSc / B.Sc.' : 'e.g., Advanced React Development'}
                    value={edu.degree}
                    onChange={(e) => handleUpdateEducation(edu.id, 'degree', e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    {educationType === 'formal' ? 'Institution' : 'Platform / Provider'}
                  </label>
                  <input
                    type="text"
                    placeholder={educationType === 'formal' ? 'University / College name' : 'e.g., Coursera / Udemy / Bootcamp'}
                    value={edu.institution}
                    onChange={(e) => handleUpdateEducation(edu.id, 'institution', e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                {educationType === 'formal' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600">Field of Study</label>
                    <input
                      type="text"
                      placeholder="e.g., Applied Information Technology"
                      value={edu.fieldOfStudy || ''}
                      onChange={(e) => handleUpdateEducation(edu.id, 'fieldOfStudy', e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    {edu.isCurrent && educationType === 'formal'
                      ? 'Expected Graduation Year'
                      : 'Graduation Year'}
                  </label>
                  <input
                    type="number"
                    value={edu.graduationYear ?? ''}
                    onChange={(e) =>
                      handleUpdateEducation(
                        edu.id,
                        'graduationYear',
                        e.target.value ? Number(e.target.value) : undefined
                      )
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                {educationType === 'formal' ? (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={edu.isCurrent === true}
                      onChange={(event) =>
                        handleUpdateEducation(edu.id, 'isCurrent', event.target.checked)
                      }
                      className="h-3.5 w-3.5 accent-violet-600"
                    />
                    Currently studying here (Expected graduation)
                  </label>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Certificate URL (optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={edu.certificateUrl || ''}
                      onChange={(event) =>
                        handleUpdateEducation(edu.id, 'certificateUrl', event.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Submit Row */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending || Boolean(photoError) || Boolean(featuredImageError)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {isPending ? 'Saving...' : 'Save & Publish Profile'}
        </button>
      </div>
    </form>
  );
}