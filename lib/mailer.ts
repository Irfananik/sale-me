import nodemailer, { type Transporter } from 'nodemailer';

export type OtpEmailType =
  | 'email-verification'
  | 'sign-in'
  | 'forget-password'
  | 'change-email'
  | 'admin-onboarding';

const emailDetails: Record<OtpEmailType, { subject: string; purpose: string }> = {
  'email-verification': {
    subject: 'Verify your sale-me email',
    purpose: 'Use this code to verify your email address.',
  },
  'sign-in': {
    subject: 'Your sale-me sign-in code',
    purpose: 'Use this code to sign in to sale-me.',
  },
  'forget-password': {
    subject: 'Reset your sale-me password',
    purpose: 'Use this code to reset your sale-me password.',
  },
  'change-email': {
    subject: 'Confirm your sale-me email change',
    purpose: 'Use this code to confirm your email address change.',
  },
  'admin-onboarding': {
    subject: 'Verify your sale-me administrator invitation',
    purpose: 'Use this code to verify the new administrator invitation.',
  },
};

let transporter: Transporter | undefined;

function getTransporter(): Transporter {
  if (transporter) return transporter;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  const port = Number(SMTP_PORT);

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !Number.isInteger(port)) {
    throw new Error('Configure SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS to send email.');
  }

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  return transporter;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

export async function sendOtpEmail({
  to,
  otp,
  type,
}: {
  to: string;
  otp: string;
  type: OtpEmailType;
}): Promise<void> {
  if (!/^\d{6}$/.test(otp)) {
    throw new Error('The email verification code must contain exactly 6 digits.');
  }

  const from = process.env.SMTP_FROM;
  if (!from) {
    throw new Error('Configure SMTP_FROM to send email.');
  }

  const details = emailDetails[type];
  const safeOtp = escapeHtml(otp);

  await getTransporter().sendMail({
    from,
    to,
    subject: details.subject,
    text: `${details.purpose}\n\n${otp}\n\nThis code expires in 10 minutes. If you did not request it, you can ignore this email.`,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f8fafc;color:#0f172a;font-family:Arial,sans-serif">
    <div style="max-width:520px;margin:32px auto;padding:32px;background:#fff;border:1px solid #e2e8f0;border-radius:16px">
      <h1 style="margin:0 0 16px;font-size:22px">sale-me</h1>
      <p style="font-size:15px;line-height:1.6">${details.purpose}</p>
      <p style="margin:24px 0;padding:16px;text-align:center;border-radius:12px;background:#fff7ed;color:#7c3aed;font-size:32px;font-weight:700;letter-spacing:8px">${safeOtp}</p>
      <p style="font-size:13px;color:#64748b">This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>
    </div>
  </body>
</html>`,
  });
}
