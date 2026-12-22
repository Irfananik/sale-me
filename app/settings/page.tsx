import { Suspense } from 'react';
import { connection } from 'next/server';
import { getMySettings } from '@/actions/settingsActions';
import SettingsClient from '@/components/layout/SettingsClient';

async function SettingsPageContent() {
  await connection();
  const settings = await getMySettings();
  return (
    <SettingsClient
      initialTheme={settings.preferredTheme}
      initialLocale={settings.preferredLocale}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="mx-auto mt-8 h-96 max-w-3xl animate-pulse rounded-2xl bg-slate-100" />}>
      <SettingsPageContent />
    </Suspense>
  );
}
