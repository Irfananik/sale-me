import { Code2, Sparkles } from 'lucide-react';
import Image from 'next/image';
import type { CandidateProfileData } from '@/types';
import ExternalLinkBadge from '@/components/shared/ExternalLinkBadge';

interface PortfolioShowcaseProps {
  candidate: CandidateProfileData;
}

export default function PortfolioShowcase({ candidate }: PortfolioShowcaseProps) {
  const project = candidate.featuredProject;
  const hasProject = Boolean(
    project?.title || project?.description || project?.imageUrl || project?.githubUrl
  );
  const hasLinks = Boolean(candidate.portfolioUrl || candidate.resumeUrl);
  let safeGithubUrl = '';
  try {
    const githubUrl = new URL(project?.githubUrl || '');
    if (githubUrl.protocol === 'http:' || githubUrl.protocol === 'https:') {
      safeGithubUrl = githubUrl.href;
    }
  } catch {
    safeGithubUrl = '';
  }

  if (!hasProject && !hasLinks) return null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-indigo-600" />
        <h2 className="text-sm font-bold text-slate-900">
          Portfolio, Resume &amp; Best Project Showcase
        </h2>
      </div>

      {hasProject && (
        <article className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70">
          <div className="flex flex-col sm:flex-row">
            {project.imageUrl && (
              <Image
                src={project.imageUrl}
                alt={project.title ? `${project.title} project preview` : 'Featured project preview'}
                width={448}
                height={352}
                unoptimized
                className="h-44 w-full shrink-0 object-cover sm:h-auto sm:w-56"
              />
            )}
            <div className="min-w-0 flex-1 p-4">
              <h3 className="text-sm font-bold text-slate-900">
                {project.title || 'Featured project'}
              </h3>
              {project.description && (
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
                  {project.description}
                </p>
              )}
              {safeGithubUrl && (
                <a
                  href={safeGithubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  View GitHub Repo
                </a>
              )}
            </div>
          </div>
        </article>
      )}

      {hasLinks && (
        <div className={`${hasProject ? 'mt-3' : 'mt-4'} flex flex-wrap gap-2`}>
          {candidate.portfolioUrl && (
            <ExternalLinkBadge url={candidate.portfolioUrl} fallbackKind="portfolio" />
          )}
          {candidate.resumeUrl && (
            <ExternalLinkBadge url={candidate.resumeUrl} fallbackKind="resume" />
          )}
        </div>
      )}
    </section>
  );
}
