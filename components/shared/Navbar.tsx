'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Briefcase, UserCheck, ShieldCheck, Menu, X } from 'lucide-react';
import { useState } from 'react';

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '/candidate', label: 'Candidate Hub', icon: UserCheck },
    { href: '/', label: 'Talent Feed', icon: Briefcase },
    { href: '/admin', label: 'Admin', icon: ShieldCheck },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-1">
          <Image
            src="/sale-me_logo.jpeg"
            alt="sale-me logo"
            width={96}
            height={96}
            priority
            className="h-20 w-20 object-contain"
          />
          <span className="-ml-5 text-xl font-bold tracking-tight text-slate-900">
            sale<span className="bg-gradient-to-r from-orange-500 to-violet-600 bg-clip-text text-transparent">-me</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-orange-50 to-violet-50 text-violet-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Auth Actions */}
        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              pathname === '/login'
                ? 'bg-gradient-to-r from-orange-50 to-violet-50 text-violet-700'
                : 'text-slate-700 hover:bg-orange-50 hover:text-violet-700'
            }`}
          >
            Log in
          </Link>
          <Link
            href="/register"
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white shadow-sm transition ${
              pathname === '/register'
                ? 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 ring-2 ring-pink-300'
                : 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 hover:brightness-110'
            }`}
          >
            Get Started
          </Link>
          <div
            aria-label="Demo profile: Kenji Takahashi"
            className="flex items-center gap-2 border-l border-slate-200 pl-3"
          >
            <Image
              src="/profile-avatar.svg"
              alt="Kenji Takahashi profile photo"
              width={32}
              height={32}
              className="h-8 w-8 rounded-full ring-2 ring-slate-100"
            />
            <span className="text-sm font-semibold text-slate-700">Takahashi</span>
          </div>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col space-y-2">
            <div className="flex items-center gap-3 border-b border-slate-100 px-3 pb-3">
              <Image
                src="/profile-avatar.svg"
                alt="Kenji Takahashi profile photo"
                width={40}
                height={40}
                className="h-10 w-10 rounded-full ring-2 ring-slate-100"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">Takahashi</p>
                <p className="text-xs text-slate-500">Demo profile</p>
              </div>
            </div>
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-gradient-to-r from-orange-50 to-violet-50 text-violet-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className={`flex-1 rounded-lg border px-3 py-2 text-center text-sm font-medium transition ${
                  pathname === '/login'
                    ? 'border-pink-200 bg-gradient-to-r from-orange-50 to-violet-50 text-violet-700'
                    : 'border-slate-300 text-slate-700 hover:border-pink-200 hover:bg-orange-50 hover:text-violet-700'
                }`}
              >
                Log in
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className={`flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium text-white transition ${
                  pathname === '/register'
                    ? 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 ring-2 ring-pink-300'
                    : 'bg-gradient-to-r from-orange-500 via-pink-500 to-violet-600 hover:brightness-110'
                }`}
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}