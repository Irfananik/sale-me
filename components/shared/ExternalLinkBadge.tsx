import {
  Code2,
  FileText,
  Globe,
  Briefcase,
} from 'lucide-react';
import { getLinkMeta } from '@/lib/linkMeta';

interface ExternalLinkBadgeProps {
  url: string;
  fallbackKind: 'portfolio' | 'resume' | 'github';
}

export default function ExternalLinkBadge({
  url,
  fallbackKind,
}: ExternalLinkBadgeProps) {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return null;
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') return null;

  const meta = getLinkMeta(url, fallbackKind);
  const Icon =
    meta.kind === 'github'
      ? Code2
      : meta.kind === 'linkedin'
        ? Briefcase
        : meta.kind === 'resume'
          ? FileText
          : Globe;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
    >
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </a>
  );
}
