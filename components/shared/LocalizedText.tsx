'use client';

import { useThemeLocale } from '@/components/shared/ThemeLocaleProvider';
import type { MessageKey } from '@/lib/i18n';

export default function LocalizedText({ messageKey }: { messageKey: MessageKey }) {
  const { t } = useThemeLocale();
  return t(messageKey);
}
