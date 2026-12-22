'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { softDeleteMyAccount, updateMyPreferences } from '@/actions/settingsActions';
import { useThemeLocale } from '@/components/shared/ThemeLocaleProvider';
import type { PreferredLocale, PreferredTheme } from '@/types';

export default function SettingsClient({
  initialTheme,
  initialLocale,
}: {
  initialTheme: PreferredTheme;
  initialLocale: PreferredLocale;
}) {
  const router = useRouter();
  const { setLocale, setTheme, t } = useThemeLocale();
  const [selectedTheme, setSelectedTheme] = useState<PreferredTheme>(initialTheme);
  const [selectedLocale, setSelectedLocale] = useState<PreferredLocale>(initialLocale);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const savePreferences = async (
    nextTheme: PreferredTheme,
    nextLocale: PreferredLocale
  ) => {
    setError('');
    setMessage('');
    try {
      await updateMyPreferences({
        preferredTheme: nextTheme,
        preferredLocale: nextLocale,
      });
      setMessage(t('settings.saved'));
      router.refresh();
    } catch (saveError) {
      console.error('[settings]', saveError);
      setError('Unable to save preferences. Please try again.');
    }
  };

  const handleThemeChange = (value: PreferredTheme) => {
    setSelectedTheme(value);
    setTheme(value);
    void savePreferences(value, selectedLocale);
  };

  const handleLocaleChange = (value: PreferredLocale) => {
    setSelectedLocale(value);
    setLocale(value);
    void savePreferences(selectedTheme, value);
  };

  const handleDelete = async () => {
    if (confirmationText !== 'DELETE') return;
    setIsDeleting(true);
    setError('');
    try {
      await softDeleteMyAccount(confirmationText);
    } catch (deleteError) {
      console.error('[settings]', deleteError);
      setError('Unable to deactivate your account. Please try again.');
      setIsDeleting(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">{t('settings.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('settings.description')}</p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">{t('settings.appearance')}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            {t('settings.theme')}
            <select
              value={selectedTheme}
              onChange={(event) => handleThemeChange(event.target.value as PreferredTheme)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="light">{t('settings.light')}</option>
              <option value="dark">{t('settings.dark')}</option>
              <option value="system">{t('settings.system')}</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            {t('settings.language')}
            <select
              value={selectedLocale}
              onChange={(event) => handleLocaleChange(event.target.value as PreferredLocale)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="en">{t('settings.english')}</option>
              <option value="ja">{t('settings.japanese')}</option>
            </select>
          </label>
        </div>
        {message && <p role="status" className="mt-3 text-xs font-medium text-emerald-700">{message}</p>}
        {error && <p role="alert" className="mt-3 text-xs font-medium text-rose-700">{error}</p>}
      </section>

      <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-rose-800">{t('settings.danger')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('settings.deleteDescription')}</p>
        <button
          type="button"
          onClick={() => setConfirmationOpen(true)}
          className="mt-4 rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
        >
          {t('settings.deleteAccount')}
        </button>
      </section>

      {confirmationOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivate-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2 id="deactivate-title" className="text-lg font-bold text-slate-900">
              {t('settings.deleteAccount')}?
            </h2>
            <p className="mt-2 text-sm text-slate-600">{t('settings.deleteDescription')}</p>
            <label className="mt-4 grid gap-1.5 text-sm font-medium text-slate-700">
              {t('settings.typeDelete')}
              <input
                value={confirmationText}
                onChange={(event) => setConfirmationText(event.target.value)}
                autoComplete="off"
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            {error && <p role="alert" className="mt-3 text-xs text-rose-700">{error}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setConfirmationOpen(false);
                  setConfirmationText('');
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('settings.cancel')}
              </button>
              <button
                type="button"
                disabled={confirmationText !== 'DELETE' || isDeleting}
                onClick={() => void handleDelete()}
                className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDeleting ? t('settings.deactivating') : t('settings.confirm')}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
