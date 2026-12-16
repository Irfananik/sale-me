const PERSONAL_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
]);

export function isPersonalEmailAddress(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@').pop();
  return domain ? PERSONAL_EMAIL_DOMAINS.has(domain) : false;
}
