'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  UserPlus,
  User,
  Mail,
  Lock,
  Briefcase,
  GraduationCap,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { UserRole } from '@/types';
import { authClient, signIn, signUp } from '@/lib/auth-client';

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('candidate');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'register' | 'verify-otp'>('register');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsPending(true);

    try {
      const result = await signUp.email({
        name: fullName.trim(),
        email: email.trim(),
        password,
        role,
        companyName: role === 'recruiter' ? companyName.trim() : '',
      });

      if (result.error) {
        setErrorMessage(result.error.message ?? 'Unable to create your account.');
        return;
      }

      setStep('verify-otp');
      setStatusMessage(`A verification code was sent to ${email.trim()}.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to create your account.');
    } finally {
      setIsPending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsPending(true);

    try {
      const verification = await authClient.emailOtp.verifyEmail({
        email: email.trim(),
        otp,
      });

      if (verification.error) {
        setErrorMessage(verification.error.message ?? 'The verification code was rejected.');
        return;
      }

      const login = await signIn.email({ email: email.trim(), password });
      if (login.error) {
        setErrorMessage(login.error.message ?? 'Email verified, but sign-in failed.');
        return;
      }

      router.replace(role === 'recruiter' ? '/' : '/candidate/profile');
      router.refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to verify your email.');
    } finally {
      setIsPending(false);
    }
  };

  const handleResendOtp = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsPending(true);

    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: 'email-verification',
      });

      if (result.error) {
        setErrorMessage(result.error.message ?? 'Unable to resend the verification code.');
        return;
      }

      setStatusMessage(`A new verification code was sent to ${email.trim()}.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to resend the code.');
    } finally {
      setIsPending(false);
    }
  };

  if (step === 'verify-otp') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="text-center">
          <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Verify your email
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            Enter your 6-digit code
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            We sent a verification code to <span className="font-semibold">{email}</span>.
            It expires in 10 minutes.
          </p>
        </div>

        {statusMessage && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            {errorMessage}
          </div>
        )}
        {errorMessage && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
          <div>
            <label htmlFor="register-otp" className="block text-xs font-semibold text-slate-700">
              Verification code *
            </label>
            <input
              id="register-otp"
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
            <ShieldCheck className="h-4 w-4" />
            {isPending ? 'Verifying...' : 'Verify Email'}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <button
            type="button"
            onClick={() => void handleResendOtp()}
            disabled={isPending}
            className="font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
          >
            Resend OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('register');
              setOtp('');
              setStatusMessage(null);
              setErrorMessage(null);
            }}
            disabled={isPending}
            className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Change email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="text-center">
        <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          Join sale-me
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
          Create your account
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Choose your role to get started with reverse recruitment
        </p>
      </div>

      {statusMessage && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          {statusMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {/* Role Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Select Your Role *
          </label>
          <div className="mt-1.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setRole('candidate')}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition ${
                role === 'candidate'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              Candidate
            </button>
            <button
              type="button"
              onClick={() => setRole('recruiter')}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition ${
                role === 'recruiter'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Briefcase className="h-4 w-4" />
              Recruiter
            </button>
          </div>
        </div>

        {/* Full Name */}
        <div>
          <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
            {role === 'recruiter' ? 'Full Name / Company Contact *' : 'Full Name *'}
          </label>
          <div className="relative mt-1">
            <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={role === 'recruiter' ? 'Haruka Sato' : 'Your full name'}
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        {role === 'recruiter' && (
          <div>
            <label htmlFor="reg-company" className="block text-xs font-semibold text-slate-700">
              Company Name *
            </label>
            <div className="relative mt-1">
              <Briefcase className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-company"
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Your company"
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Email */}
        <div>
          <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
            Email Address *
          </label>
          <div className="relative mt-1">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
            Password *
          </label>
          <div className="relative mt-1">
            <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          {isPending ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
          Sign in
        </Link>
      </p>
    </div>
  );
}