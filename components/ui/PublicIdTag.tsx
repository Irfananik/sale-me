'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export default function PublicIdTag({
  publicId,
  copyable = false,
}: {
  publicId?: string;
  copyable?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  if (!publicId) return null;

  const copyPublicId = async () => {
    try {
      await navigator.clipboard.writeText(publicId);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.error('[public-id-copy]', error);
      setCopied(false);
      setCopyFailed(true);
    }
  };

  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 dark:text-slate-400">
      {publicId}
      {copyable && (
        <button
          type="button"
          onClick={() => void copyPublicId()}
          aria-label={copied ? 'Public ID copied' : copyFailed ? 'Copy failed' : 'Copy public ID'}
          title={copied ? 'Copied' : copyFailed ? 'Copy failed' : 'Copy public ID'}
          className="rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        </button>
      )}
    </span>
  );
}
