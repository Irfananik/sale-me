export type LinkKind = 'github' | 'linkedin' | 'resume' | 'portfolio';

export interface LinkMeta {
  kind: LinkKind;
  label: string;
}

const FALLBACK_LABELS: Record<LinkKind, string> = {
  github: 'GitHub Repo',
  linkedin: 'LinkedIn',
  resume: 'Resume',
  portfolio: 'Portfolio',
};

export function getLinkMeta(
  rawUrl: string,
  fallbackKind: 'portfolio' | 'resume' | 'github'
): LinkMeta {
  try {
    const url = new URL(rawUrl);
    const hostname = url.hostname.replace(/^www\./, '').toLowerCase();

    if (hostname === 'github.com' || hostname.endsWith('.github.io')) {
      return { kind: 'github', label: 'GitHub' };
    }
    if (hostname === 'linkedin.com' || hostname.endsWith('.linkedin.com')) {
      return { kind: 'linkedin', label: 'LinkedIn' };
    }
    if (
      hostname === 'drive.google.com' ||
      hostname === 'docs.google.com' ||
      url.pathname.toLowerCase().endsWith('.pdf')
    ) {
      return { kind: 'resume', label: 'CV / Resume' };
    }
  } catch {
    // Invalid URLs use the caller-provided label and are filtered by the badge.
  }

  return { kind: fallbackKind, label: FALLBACK_LABELS[fallbackKind] };
}
