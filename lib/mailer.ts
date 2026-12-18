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

export async function sendUrgentSupportAlertEmail({
  userName,
  userEmail,
  userRole,
  reason,
  subject,
  message,
  ticketId,
  recipientEmails,
}: {
  userName: string;
  userEmail: string;
  userRole: 'candidate' | 'recruiter';
  reason: string;
  subject: string;
  message: string;
  ticketId: string;
  recipientEmails: string[];
}): Promise<void> {
  if (recipientEmails.length === 0) return;

  const from = process.env.SMTP_FROM;
  if (!from) {
    throw new Error('Configure SMTP_FROM to send email.');
  }

  const adminUrl = `${process.env.BETTER_AUTH_URL || 'http://localhost:3000'}/admin`;
  const text = [
    'Urgent support ticket received on sale-me.',
    '',
    `Sender: ${userName}`,
    `Role: ${userRole}`,
    `Email: ${userEmail}`,
    `Category: ${reason}`,
    `Subject: ${subject}`,
    '',
    'Message:',
    message,
    '',
    `Ticket ID: ${ticketId}`,
    `Admin dashboard: ${adminUrl}`,
  ].join('\n');

  await getTransporter().sendMail({
    from,
    to: recipientEmails.join(', '),
    subject: `[sale-me Urgent] ${reason}: ${subject}`,
    text,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f8fafc;color:#0f172a;font-family:Arial,sans-serif">
    <div style="max-width:600px;margin:32px auto;padding:32px;background:#fff;border:1px solid #e2e8f0;border-radius:16px">
      <h1 style="margin:0 0 16px;font-size:22px">Urgent support ticket</h1>
      <p style="font-size:15px;line-height:1.6">A high-priority support ticket was submitted on sale-me.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><th align="left" style="padding:8px 0;color:#64748b">Sender</th><td style="padding:8px 0">${escapeHtml(userName)}</td></tr>
        <tr><th align="left" style="padding:8px 0;color:#64748b">Role</th><td style="padding:8px 0">${escapeHtml(userRole)}</td></tr>
        <tr><th align="left" style="padding:8px 0;color:#64748b">Email</th><td style="padding:8px 0">${escapeHtml(userEmail)}</td></tr>
        <tr><th align="left" style="padding:8px 0;color:#64748b">Category</th><td style="padding:8px 0">${escapeHtml(reason)}</td></tr>
        <tr><th align="left" style="padding:8px 0;color:#64748b">Subject</th><td style="padding:8px 0">${escapeHtml(subject)}</td></tr>
      </table>
      <h2 style="margin:20px 0 8px;font-size:16px">Message</h2>
      <p style="white-space:pre-wrap;line-height:1.6">${escapeHtml(message)}</p>
      <p style="font-size:13px;color:#64748b">Ticket ID: ${escapeHtml(ticketId)}</p>
      <p style="margin-top:24px"><a href="${escapeHtml(adminUrl)}" style="color:#4f46e5;font-weight:600">Open admin dashboard</a></p>
    </div>
  </body>
</html>`,
  });
}
