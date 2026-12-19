import { ExternalLink } from 'lucide-react';

interface CompanyWebsiteLinkProps {
  url: string;
}

export default function CompanyWebsiteLink({ url }: CompanyWebsiteLinkProps) {
  let website: URL;
  try {
    website = new URL(url);
  } catch {
    return null;
  }
  if (website.protocol !== 'http:' && website.protocol !== 'https:') return null;

  const domain = website.hostname.replace(/^www\./, '');

  return (
    <a
      href={website.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Visit ${domain}`}
      title={domain}
      className="ml-1 inline-flex max-w-full items-center gap-1 align-middle text-indigo-600 hover:text-indigo-700 hover:underline"
    >
      <ExternalLink className="h-3 w-3 shrink-0" />
      <span className="truncate">{domain}</span>
    </a>
  );
}
