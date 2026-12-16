'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogIn, Mail, ShieldCheck } from 'lucide-react';
import { checkLoginUserStatus } from '@/actions/authActions';
import { authClient } from '@/lib/auth-client';
import type { UserRole } from '@/types';

export default function LoginForm({
  showSuspendedAlert,
}: {
  showSuspendedAlert: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loginRole, setLoginRole] = useState<UserRole>('candidate');
  const [step, setStep] = useState<'email' | 'verify-otp'>('email');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showRegisterLink, setShowRegisterLink] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const handleSendCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setShowRegisterLink(false);
    setIsPending(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const userStatus = await checkLoginUserStatus(normalizedEmail);
      if (userStatus.status !== 'eligible') {
        setErrorMessage(userStatus.message);
        setShowRegisterLink(userStatus.status === 'not-found');
        return;
      }

      const result = await authClient.emailOtp.sendVerificationOtp({
        email: normalizedEmail,
        type: 'sign-in',
      });
      if (result.error) {
        setErrorMessage(result.error.message ?? 'Unable to send a sign-in code.');
        return;
      }

      setLoginRole(userStatus.role);
      setStep('verify-otp');
      setStatusMessage(`A sign-in code was sent to ${normalizedEmail}.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to send a sign-in code.'
      );
    } finally {
      setIsPending(false);
    }
  };

  const handleVerifyCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsPending(true);

    try {
      const result = await authClient.signIn.emailOtp({
        email: email.trim().toLowerCase(),
        otp,
      });
      if (result.error) {
        setErrorMessage(result.error.message ?? 'Unable to verify the sign-in code.');
        return;
      }

      const targetRoute =
        loginRole === 'admin'
          ? '/admin'
          : loginRole === 'recruiter'
            ? '/recruiter'
            : '/candidate';
      router.refresh();
      router.replace(targetRoute);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to verify the sign-in code.'
      );
    } finally {
      setIsPending(false);
    }
  };

  const handleResendCode = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setShowRegisterLink(false);
    setIsPending(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const userStatus = await checkLoginUserStatus(normalizedEmail);
      if (userStatus.status !== 'eligible') {
        setErrorMessage(userStatus.message);
        setShowRegisterLink(userStatus.status === 'not-found');
        return;
      }

      const result = await authClient.emailOtp.sendVerificationOtp({
        email: normalizedEmail,
        type: 'sign-in',
      });
      if (result.error) {
        setErrorMessage(result.error.message ?? 'Unable to resend the sign-in code.');
        return;
      }

      setLoginRole(userStatus.role);
      setStatusMessage(`A new sign-in code was sent to ${normalizedEmail}.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to resend the sign-in code.'
      );
    } finally {
      setIsPending(false);
    }
  };

  const changeEmail = () => {
    setStep('email');
    setOtp('');
    setErrorMessage(null);
    setStatusMessage(null);
    setShowRegisterLink(false);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="text-center">
        <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          sale-me Account Access
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
          Welcome back
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Sign in with a one-time email code
        </p>
      </div>

        {showSuspendedAlert && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
          >
            Your account has been suspended. Please contact platform administration.
          </div>
        )}
      {statusMessage && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
        >
          {errorMessage}{' '}
          {showRegisterLink && (
            <Link
              href={`/register?email=${encodeURIComponent(email.trim().toLowerCase())}`}
              className="ml-1 underline"
            >
              Create an account
            </Link>
          )}
        </div>
      )}

      {step === 'email' ? (
        <form onSubmit={handleSendCode} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
              Email Address *
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Mail className="h-4 w-4" />
            {isPending ? 'Sending code...' : 'Send Sign-In Code'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyCode} className="mt-6 space-y-4">
          <p className="text-center text-sm text-slate-600">
            Enter the 6-digit code sent to{' '}
            <span className="font-semibold text-slate-900">{email}</span>.
          </p>
          <div>
            <label htmlFor="login-otp" className="block text-xs font-semibold text-slate-700">
              Sign-in code *
            </label>
            <input
              id="login-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 text-center text-xl font-bold tracking-[0.5em] text-slate-900 placeholder:text-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isPending || otp.length !== 6}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loginRole === 'admin' ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            {isPending ? 'Verifying...' : 'Sign In'}
          </button>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => void handleResendCode()}
              disabled={isPending}
              className="font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
            >
              Resend code
            </button>
            <button
              type="button"
              onClick={changeEmail}
              disabled={isPending}
              className="font-semibold text-slate-600 hover:text-slate-900"
            >
              Use a different email
            </button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-xs text-slate-500">
        New to sale-me?{' '}
        <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
          Register as a Candidate or Recruiter
        </Link>
      </p>
    </div>
  );
}
