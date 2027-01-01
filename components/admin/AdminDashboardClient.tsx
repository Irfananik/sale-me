'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Activity,
  BadgeCheck,
  Ban,
  CheckCircle2,
  Clock3,
  Download,
  Edit3,
  LifeBuoy,
  Loader2,
  Mail,
  MessageSquareText,
  Newspaper,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  adminDeleteFeedbackNote,
  adminDeleteInvitationBothSides,
  adminDeleteUserAccount,
  markAdminMessagesRead,
  replyToAdminMessage,
  requestNewAdminOtp,
  sendAdminMessageToUser,
  toggleCandidateAdminVerified,
  toggleCandidateProfileVisibility,
  setRecruiterAdminVerified,
  updateAdminProfile,
  updateAdminMessageStatus,
  updateUserAccountStatus,
  updateUserRole,
  verifyAndCreateAdmin,
} from '@/actions/adminActions';
import ConfirmActionModal from '@/components/shared/ConfirmActionModal';
import LatestNewsWidget from '@/components/shared/LatestNewsWidget';
import UserPublicProfileModal from '@/components/news/UserPublicProfileModal';
import { authClient } from '@/lib/auth-client';
import PublicIdTag from '@/components/ui/PublicIdTag';
import LocalizedText from '@/components/shared/LocalizedText';
import { compressImageFile, getDataUrlByteSize } from '@/lib/imageCompressor';
import {
  formatProfessionalDateTime,
  formatRelativeTime,
} from '@/lib/formatDateTime';
import type {
  AccountStatus,
  AdminInvitationOverviewItem,
  AdminMessageThreadItem,
  AdminRosterItem,
  UserRole,
} from '@/types';
import type {
  AdminActivityRow,
  AdminDashboardData,
  AdminFeedbackRow,
  ManagedUserRow,
} from '@/types/admin';
import type { LatestNewsItem } from '@/types/news';

type PendingAction =
  | { type: 'status'; user: ManagedUserRow; nextStatus: AccountStatus }
  | { type: 'role'; user: ManagedUserRow; nextRole: 'candidate' | 'recruiter' }
  | { type: 'delete-user'; user: ManagedUserRow }
  | { type: 'feedback'; comment: AdminFeedbackRow }
  | { type: 'invitation'; invitation: AdminInvitationOverviewItem }
  | { type: 'visibility'; user: ManagedUserRow; nextValue: boolean }
  | { type: 'verified'; user: ManagedUserRow; nextValue: boolean };

type StatusFilter = 'all' | AccountStatus;
type RoleFilter = 'all' | UserRole;

const statusStyles: Record<AccountStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  pending_approval: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  suspended: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

function displayStatus(status: AccountStatus): string {
  return status.replace('_', ' ');
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function Avatar({
  name,
  src,
  size = 40,
}: {
  name: string;
  src?: string;
  size?: number;
}) {
  return src ? (
    <Image
      src={src}
      alt={name}
      width={size}
      height={size}
      unoptimized
      className="shrink-0 rounded-full border border-slate-200 bg-white object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700"
      style={{ width: size, height: size, fontSize: Math.max(11, size / 3) }}
    >
      {getInitials(name) || 'SM'}
    </span>
  );
}

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export default function AdminDashboardClient({
  initialData,
  latestNews,
}: {
  initialData: AdminDashboardData;
  latestNews: LatestNewsItem[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    currentAdmin,
    adminRoster,
    users,
    accountMetrics,
    pipelineStatusMetrics,
    invitations,
    comments,
    activities,
    messageThreads,
  } =
    initialData;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [invitationQuery, setInvitationQuery] = useState('');
  const [invitationStatus, setInvitationStatus] = useState<'all' | 'pending' | 'accepted' | 'declined'>('all');
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [recruiterVerificationPendingId, setRecruiterVerificationPendingId] = useState<string | null>(null);
  const [verificationToast, setVerificationToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState(currentAdmin.fullName);
  const [profileJobTitle, setProfileJobTitle] = useState(currentAdmin.jobTitle);
  const [profileBio, setProfileBio] = useState(currentAdmin.bio);
  const [profileAvatar, setProfileAvatar] = useState(currentAdmin.avatarUrl);
  const [profileAvatarSize, setProfileAvatarSize] = useState<number | null>(
    getDataUrlByteSize(currentAdmin.avatarUrl)
  );
  const [isProfilePhotoOptimizing, setIsProfilePhotoOptimizing] = useState(false);
  const [showAdminOtp, setShowAdminOtp] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminOtp, setAdminOtp] = useState('');
  const [adminOtpSent, setAdminOtpSent] = useState(false);
  const [adminOtpPending, setAdminOtpPending] = useState(false);
  const [messageRecipient, setMessageRecipient] = useState<ManagedUserRow | null>(null);
  const [messageSubject, setMessageSubject] = useState('');
  const [messageReason, setMessageReason] = useState('Platform Notice');
  const [messageBody, setMessageBody] = useState('');
  const [messagePending, setMessagePending] = useState(false);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [fallbackSelectedThreadId, setFallbackSelectedThreadId] = useState(
    messageThreads[0]?.id ?? ''
  );
  const [threadReply, setThreadReply] = useState('');
  const [replyPending, setReplyPending] = useState(false);
  const [statusPendingThreadId, setStatusPendingThreadId] = useState<string | null>(null);

  const accounts = useMemo<ManagedUserRow[]>(
    () => [
      ...users,
      ...adminRoster.map((admin: AdminRosterItem) => ({
        id: admin.userId,
        name: admin.fullName,
        email: admin.email,
        avatarUrl: admin.avatarUrl,
        role: 'admin' as const,
        status: admin.status,
        createdAt: '',
        isPersonalEmail: false,
        candidateProfileId: null,
        isPublished: true,
        isVerifiedByAdmin: false,
        companyName: '',
      })),
    ],
    [adminRoster, users]
  );

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return accounts.filter((user) => {
      const matchesQuery =
        !query ||
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.companyName.toLowerCase().includes(query);
      return (
        matchesQuery &&
        (statusFilter === 'all' || user.status === statusFilter) &&
        (roleFilter === 'all' || user.role === roleFilter)
      );
    });
  }, [accounts, roleFilter, searchQuery, statusFilter]);

  const filteredInvitations = useMemo(() => {
    const query = invitationQuery.trim().toLowerCase();
    return invitations.filter((invitation) => {
      const matchesQuery =
        !query ||
        [
          invitation.recruiterName,
          invitation.recruiterEmail,
          invitation.companyName,
          invitation.candidateName,
          invitation.candidateEmail,
          invitation.jobTitle,
        ].some((value) => value.toLowerCase().includes(query));
      return (
        matchesQuery &&
        (invitationStatus === 'all' || invitation.status === invitationStatus)
      );
    });
  }, [invitationQuery, invitationStatus, invitations]);

  const unreadThreadCount = messageThreads.filter((thread) => !thread.isReadByAdmin).length;
  const requestedThreadId = searchParams.get('thread');
  const deepLinkedThreadId = messageThreads.some(
    (thread) => thread.id === requestedThreadId
  )
    ? requestedThreadId
    : null;
  const selectedThreadId =
    deepLinkedThreadId || fallbackSelectedThreadId;
  const selectedThread =
    messageThreads.find((thread) => thread.id === selectedThreadId) ??
    messageThreads[0];
  const messagesEndRef = useRef<HTMLLIElement>(null);
  const lastReplyId = selectedThread?.replies[selectedThread.replies.length - 1]?.id;
  const selectAdminThread = (threadId: string) => {
    setFallbackSelectedThreadId(threadId);
    const nextSearchParams = new URLSearchParams(searchParams.toString());
    nextSearchParams.set('thread', threadId);
    router.replace(
      `${pathname}?${nextSearchParams.toString()}#thread-${threadId}`,
      { scroll: false }
    );
  };
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lastReplyId, selectedThread?.id]);

  useEffect(() => {
    if (unreadThreadCount === 0) return;
    void markAdminMessagesRead('admin').then((result) => {
      if (result.success) {
        router.refresh();
      } else {
        setActionError(result.error || 'Unable to mark support messages as read.');
      }
    });
  }, [router, unreadThreadCount]);

  useEffect(() => {
    if (!verificationToast) return;
    const timer = window.setTimeout(() => setVerificationToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [verificationToast]);

  const askForConfirmation = (action: PendingAction) => {
    setActionError(null);
    setPendingAction(action);
  };

  const handleRecruiterVerificationToggle = async (user: ManagedUserRow) => {
    setRecruiterVerificationPendingId(user.id);
    try {
      const result = await setRecruiterAdminVerified(
        user.id,
        !user.isRecruiterVerified
      );
      if (!result.success) {
        setVerificationToast({
          message: result.error || 'Unable to update recruiter verification.',
          type: 'error',
        });
        return;
      }
      setVerificationToast({
        message: result.isVerifiedByAdmin
          ? `Verified recruiter ${user.name || user.email}.`
          : `Removed verification from recruiter ${user.name || user.email}.`,
        type: 'success',
      });
      router.refresh();
    } catch (error) {
      setVerificationToast({
        message: error instanceof Error ? error.message : 'Unable to update recruiter verification.',
        type: 'error',
      });
    } finally {
      setRecruiterVerificationPendingId(null);
    }
  };

  const confirmPendingAction = async () => {
    if (!pendingAction) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const result =
        pendingAction.type === 'status'
          ? await updateUserAccountStatus(pendingAction.user.id, pendingAction.nextStatus)
          : pendingAction.type === 'role'
            ? await updateUserRole(pendingAction.user.id, pendingAction.nextRole)
            : pendingAction.type === 'delete-user'
            ? await adminDeleteUserAccount(pendingAction.user.id)
            : pendingAction.type === 'feedback'
              ? await adminDeleteFeedbackNote(pendingAction.comment.id)
              : pendingAction.type === 'invitation'
                ? await adminDeleteInvitationBothSides(pendingAction.invitation.id)
                : pendingAction.type === 'visibility'
                  ? await toggleCandidateProfileVisibility(
                      pendingAction.user.candidateProfileId || '',
                      pendingAction.nextValue
                    )
                  : await toggleCandidateAdminVerified(
                      pendingAction.user.candidateProfileId || '',
                      pendingAction.nextValue
                    );
      if (!result.success) {
        setActionError(result.error || 'The requested action could not be completed.');
        return;
      }
      setPendingAction(null);
      router.refresh();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'The requested action could not be completed.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportFilteredUsers = () => {
    const rows = [
      ['#', 'Name', 'Email', 'Role', 'Status', 'Company', 'Personal Email'],
      ...filteredUsers.map((user, index) => [
        String(index + 1),
        user.name,
        user.email,
        user.role,
        user.status,
        user.companyName,
        user.isPersonalEmail ? 'Yes' : 'No',
      ]),
    ];
    const csv = rows.map((row) => row.map(csvEscape).join(',')).join('\r\n');
    const objectUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = 'sale-me-accounts.csv';
    anchor.click();
    URL.revokeObjectURL(objectUrl);
  };

  const handleProfileImage = async (file?: File) => {
    if (!file) return;
    setActionError(null);
    setIsProfilePhotoOptimizing(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 512,
        fallbackDimension: 320,
        maxBytes: 100 * 1024,
      });
      setProfileAvatar(compressed.dataUrl);
      setProfileAvatarSize(compressed.sizeBytes);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Could not optimize the administrator photo.'
      );
    } finally {
      setIsProfilePhotoOptimizing(false);
    }
  };

  const saveAdminProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setActionError(null);
    try {
      const result = await updateAdminProfile({
        fullName: profileName,
        avatarUrl: profileAvatar,
        jobTitle: profileJobTitle,
        bio: profileBio,
      });
      if (!result.success) {
        setActionError(result.error || 'Unable to update your administrator profile.');
        return;
      }
      const authResult = await authClient.updateUser({
        name: profileName.trim(),
        image: profileAvatar,
      });
      if (authResult.error) {
        setActionError(authResult.error.message || 'Profile saved, but the session could not be refreshed.');
      }
      setShowProfileEditor(false);
      router.refresh();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to update your administrator profile.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestAdminOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAdminOtpPending(true);
    setActionError(null);
    try {
      const result = await requestNewAdminOtp(adminName, adminEmail);
      if (!result.success) {
        setActionError(result.error || 'Unable to send the administrator verification code.');
        return;
      }
      setAdminOtpSent(true);
      setAdminOtp('');
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to send the administrator verification code.'
      );
    } finally {
      setAdminOtpPending(false);
    }
  };

  const verifyNewAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAdminOtpPending(true);
    setActionError(null);
    try {
      const result = await verifyAndCreateAdmin(adminEmail, adminOtp);
      if (!result.success) {
        setActionError(result.error || 'Unable to add this administrator.');
        return;
      }
      setAdminOtpSent(false);
      setShowAdminOtp(false);
      setAdminName('');
      setAdminEmail('');
      setAdminOtp('');
      router.refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to add this administrator.');
    } finally {
      setAdminOtpPending(false);
    }
  };

  const openMessageComposer = (user: ManagedUserRow) => {
    setMessageRecipient(user);
    setMessageSubject('');
    setMessageReason('Platform Notice');
    setMessageBody('');
    setMessageError(null);
  };

  const sendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!messageRecipient) return;
    setMessagePending(true);
    setMessageError(null);
    try {
      const result = await sendAdminMessageToUser({
        userId: messageRecipient.id,
        subject: messageSubject,
        reason: messageReason,
        message: messageBody,
      });
      if (!result.success) {
        setMessageError(result.error || 'Unable to send the message.');
        return;
      }
      setMessageRecipient(null);
      router.refresh();
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Unable to send the message.');
    } finally {
      setMessagePending(false);
    }
  };

  const sendThreadReply = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedThread || !threadReply.trim()) return;
    setReplyPending(true);
    setActionError(null);
    try {
      const result = await replyToAdminMessage(selectedThread.id, threadReply);
      if (!result.success) {
        setActionError(result.error || 'Unable to send the reply.');
        return;
      }
      setThreadReply('');
      router.refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to send the reply.');
    } finally {
      setReplyPending(false);
    }
  };

  const toggleReportStatus = async (thread: AdminMessageThreadItem) => {
    setStatusPendingThreadId(thread.id);
    setActionError(null);
    try {
      const status = thread.status === 'open' ? 'resolved' : 'open';
      const result = await updateAdminMessageStatus(thread.id, status);
      if (!result.success) {
        setActionError(result.error || 'Unable to update the report status.');
        return;
      }
      router.refresh();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to update the report status.'
      );
    } finally {
      setStatusPendingThreadId(null);
    }
  };

  const openAdminThread = async (thread: AdminMessageThreadItem) => {
    selectAdminThread(thread.id);
    if (!thread.isReadByAdmin) {
      const result = await markAdminMessagesRead('admin', thread.id);
      if (!result.success) setActionError(result.error || 'Unable to mark the thread as read.');
      router.refresh();
    }
  };

  const metricCards = [
    { label: 'Total accounts', value: accountMetrics.totalAccounts, icon: Users, tone: 'indigo' },
    { label: 'Active accounts', value: accountMetrics.activeAccounts, icon: UserCheck, tone: 'emerald' },
    { label: 'Awaiting review', value: accountMetrics.pendingAccounts, icon: Clock3, tone: 'amber' },
    { label: 'Suspended', value: accountMetrics.suspendedAccounts, icon: Ban, tone: 'rose' },
  ] as const;
  const pipelineCount = pipelineStatusMetrics.reduce(
    (total, item) => total + item.count,
    0
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={currentAdmin.fullName} src={currentAdmin.avatarUrl} size={56} />
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-indigo-600 uppercase">
              <ShieldCheck className="h-4 w-4" />
              <LocalizedText messageKey="dashboard.admin" />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setProfileUserId(currentAdmin.userId)}
                className="text-left text-2xl font-bold tracking-tight text-slate-950 hover:underline"
              >
                {currentAdmin.fullName}
              </button>
              <span title="Verified Official">
                <BadgeCheck
                  className="h-5 w-5 text-indigo-600"
                  aria-label="Verified Official"
                />
              </span>
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-indigo-700">
                ADMIN
              </span>
            </div>
            <PublicIdTag publicId={currentAdmin.publicId} />
            <p className="text-sm font-medium text-slate-600">{currentAdmin.jobTitle}</p>
            <p className="text-xs text-slate-500">{currentAdmin.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/news"
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            <Newspaper className="h-3.5 w-3.5" />
            News Feed
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Live MongoDB
          </span>
          <button
            type="button"
            onClick={() => setShowProfileEditor(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Profile
          </button>
        </div>
      </header>

      {actionError && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </p>
      )}
      {verificationToast && (
        <div
          role={verificationToast.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed top-4 right-4 z-[80] max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            verificationToast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {verificationToast.message}
        </div>
      )}

      <section aria-label="Platform account metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map((metric) => {
          const Icon = metric.icon;
          const toneClasses = {
            indigo: 'bg-indigo-50 text-indigo-600',
            emerald: 'bg-emerald-50 text-emerald-600',
            amber: 'bg-amber-50 text-amber-600',
            rose: 'bg-rose-50 text-rose-600',
          }[metric.tone];
          return (
            <article key={metric.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">{metric.label}</p>
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${toneClasses}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">{metric.value}</p>
            </article>
          );
        })}
      </section>

      <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/news"
            className="rounded-xl border border-indigo-100 bg-white p-4 shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Newspaper className="h-4 w-4 text-indigo-600" />
              News Feed Management
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Compose, edit, and remove official posts with rich formatting and automatic image compression.
            </p>
            <span className="mt-3 inline-flex text-xs font-semibold text-indigo-700">
              Open news composer →
            </span>
          </Link>
          <Link
            href="#user-management"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-200 hover:bg-indigo-50/30"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="h-4 w-4 text-indigo-600" />
              User &amp; Role Moderation
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Review account roles, access status, profile visibility, and verification.
            </p>
            <span className="mt-3 inline-flex text-xs font-semibold text-indigo-700">
              Manage accounts →
            </span>
          </Link>
          <section
            id="platform-oversight"
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:col-span-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Platform &amp; Pipeline Oversight
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Live MongoDB pipeline status aggregation · {pipelineCount} total pipelines
                </p>
              </div>
              <Link
                href="#pipeline-audit"
                className="text-xs font-semibold text-indigo-700 hover:underline"
              >
                Open pipeline audit →
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {pipelineStatusMetrics.length ? (
                pipelineStatusMetrics.map((item) => (
                  <span
                    key={item.status}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold capitalize text-slate-600"
                  >
                    {item.status.replaceAll('_', ' ')} · {item.count}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">No pipeline activity yet.</span>
              )}
            </div>
          </section>
        </div>
        <LatestNewsWidget items={latestNews} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Platform administrators</h2>
            <p className="mt-1 text-sm text-slate-500">Manage the trusted administrator roster.</p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {adminRoster.length} admins
          </span>
        </div>
        <div className="mt-4 max-h-[240px] overflow-y-auto rounded-lg">
          <div className="grid gap-3 pr-1 sm:grid-cols-2 xl:grid-cols-3">
            {adminRoster.map((admin) => (
              <article key={admin.userId} className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
                <Avatar name={admin.fullName} src={admin.avatarUrl} />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setProfileUserId(admin.userId)}
                      className="truncate text-left text-sm font-semibold text-slate-900 hover:underline"
                    >
                      {admin.fullName}
                    </button>
                    <span title="Verified Official">
                      <BadgeCheck
                        className="h-3.5 w-3.5 text-indigo-600"
                        aria-label="Verified Official"
                      />
                    </span>
                    <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">
                      ADMIN
                    </span>
                  </div>
                  <PublicIdTag publicId={admin.publicId} />
                  <p className="truncate text-xs text-slate-500">{admin.email}</p>
                  <p className="mt-1 truncate text-[11px] text-slate-500">
                    {admin.jobTitle || 'Platform Administrator'}
                  </p>
                </div>
                <span className={`rounded-full px-2 py-1 text-[10px] font-semibold capitalize ring-1 ring-inset ${statusStyles[admin.status]}`}>
                  {displayStatus(admin.status)}
                </span>
              </article>
            ))}
          </div>
        </div>
        {!showAdminOtp ? (
          <button
            type="button"
            onClick={() => {
              setShowAdminOtp(true);
              setAdminOtpSent(false);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add New Admin
          </button>
        ) : (
          <form
            onSubmit={adminOtpSent ? verifyNewAdmin : requestAdminOtp}
            className="mt-4 grid gap-3 rounded-lg border border-indigo-100 bg-indigo-50/50 p-4 sm:grid-cols-2"
          >
            <label className="text-xs font-semibold text-slate-700">
              Name
              <input
                required
                value={adminName}
                onChange={(event) => setAdminName(event.target.value)}
                disabled={adminOtpSent}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Email
              <input
                required
                type="email"
                value={adminEmail}
                onChange={(event) => setAdminEmail(event.target.value)}
                disabled={adminOtpSent}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            {adminOtpSent && (
              <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                6-digit verification code
                <input
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={adminOtp}
                  onChange={(event) => setAdminOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-lg tracking-[0.5em] outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
            )}
            <div className="flex items-center gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={adminOtpPending}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {adminOtpSent ? <ShieldCheck className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
                {adminOtpPending
                  ? 'Please wait...'
                  : adminOtpSent
                    ? 'Verify & Add Admin'
                    : 'Send OTP'}
              </button>
              <button
                type="button"
                onClick={() => setShowAdminOtp(false)}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-white"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      <section
        id="user-management"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              <LocalizedText messageKey="dashboard.userManagement" />
            </h2>
            <p className="mt-1 text-sm text-slate-500">Review trust signals, access, and candidate visibility.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {filteredUsers.length} of {accounts.length}
            </span>
            <button
              type="button"
              onClick={exportFilteredUsers}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[minmax(0,1fr)_160px_160px]">
          <label className="relative block">
            <span className="sr-only">Search accounts</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search name, email or company"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          <label>
            <span className="sr-only">Filter by role</span>
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as RoleFilter)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="all">All roles</option>
              <option value="candidate">Candidate</option>
              <option value="recruiter">Recruiter</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="pending_approval">Pending approval</option>
              <option value="suspended">Suspended</option>
            </select>
          </label>
        </div>

        <div className="max-h-[380px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50/95 text-xs font-semibold tracking-wide text-slate-500 uppercase backdrop-blur-xs">
              <tr>
                <th scope="col" className="px-4 py-3">#</th>
                <th scope="col" className="px-4 py-3">Member</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="px-4 py-3">Status &amp; Trust</th>
                <th scope="col" className="px-4 py-3">Profile controls</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((user, index) => (
                <tr key={user.id} className="align-middle">
                  <td className="px-4 py-4 text-xs text-slate-500">{index + 1}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={user.name} src={user.avatarUrl} size={36} />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setProfileUserId(user.id)}
                          className="block max-w-full truncate text-left font-semibold text-slate-900 hover:underline"
                        >
                          {user.name || 'Unnamed member'}
                        </button>
                        <PublicIdTag publicId={user.publicId} />
                        <p className="mt-0.5 truncate text-xs text-slate-500">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium capitalize text-slate-700">
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${statusStyles[user.status]}`}>
                      {displayStatus(user.status)}
                    </span>
                    {user.role === 'recruiter' && user.isPersonalEmail && (
                      <span className="mt-1 block w-fit rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Personal Email
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    {user.role === 'recruiter' ? (
                      <button
                        type="button"
                        disabled={recruiterVerificationPendingId === user.id}
                        onClick={() => void handleRecruiterVerificationToggle(user)}
                        aria-label={
                          user.isRecruiterVerified
                            ? `Remove verification from ${user.name || 'recruiter'}`
                            : `Verify ${user.name || 'recruiter'}`
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition disabled:cursor-wait disabled:opacity-60 ${
                          user.isRecruiterVerified
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 hover:bg-emerald-100'
                            : 'bg-white text-slate-600 ring-slate-300 hover:bg-indigo-50 hover:text-indigo-700'
                        }`}
                      >
                        {recruiterVerificationPendingId === user.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : user.isRecruiterVerified ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5" />
                        )}
                        {recruiterVerificationPendingId === user.id
                          ? 'Saving...'
                          : user.isRecruiterVerified
                            ? 'Verified'
                            : 'Mark verified'}
                      </button>
                    ) : user.role === 'candidate' && user.candidateProfileId ? (
                      <div className="flex flex-col items-start gap-1.5">
                        <button
                          type="button"
                          onClick={() => askForConfirmation({
                            type: 'visibility',
                            user,
                            nextValue: !user.isPublished,
                          })}
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${user.isPublished ? 'text-emerald-700' : 'text-slate-500'}`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {user.isPublished ? 'Published · Unlist' : 'Unlisted · Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => askForConfirmation({
                            type: 'verified',
                            user,
                            nextValue: !user.isVerifiedByAdmin,
                          })}
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${user.isVerifiedByAdmin ? 'text-indigo-700' : 'text-slate-500'}`}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {user.isVerifiedByAdmin ? 'Verified · Remove' : 'Mark verified'}
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap justify-end gap-2">
                      {user.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => openMessageComposer(user)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                          <MessageSquareText className="h-3.5 w-3.5" />
                          Message
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          askForConfirmation({
                            type: 'role',
                            user,
                            nextRole:
                              user.role === 'candidate' ? 'recruiter' : 'candidate',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Switch to {user.role === 'candidate' ? 'recruiter' : 'candidate'}
                      </button>
                      {user.status !== 'active' && (
                        <button
                          type="button"
                          onClick={() => askForConfirmation({ type: 'status', user, nextStatus: 'active' })}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          {user.status === 'pending_approval' ? 'Approve' : 'Reactivate'}
                        </button>
                      )}
                      {user.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => askForConfirmation({ type: 'status', user, nextStatus: 'suspended' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Suspend
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => askForConfirmation({ type: 'delete-user', user })}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <p className="font-medium text-slate-700">No accounts match your filters</p>
                    <p className="mt-1 text-sm text-slate-500">Try another search or choose a different role or status.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Platform invitations</h2>
            <p className="mt-1 text-sm text-slate-500">Oversight of invitations across both sides of the marketplace.</p>
          </div>
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {invitations.length} invitations
          </span>
        </div>
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <label className="relative block">
            <span className="sr-only">Search invitations</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={invitationQuery}
              onChange={(event) => setInvitationQuery(event.target.value)}
              placeholder="Search recruiter, candidate, company or role"
              className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          <select
            aria-label="Filter invitations by status"
            value={invitationStatus}
            onChange={(event) => setInvitationStatus(event.target.value as typeof invitationStatus)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="declined">Declined</option>
          </select>
        </div>
        <div className="max-h-[340px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50/95 text-xs font-semibold text-slate-500 uppercase backdrop-blur-xs">
              <tr>
                <th className="px-4 py-3">Recruiter</th>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Job title</th>
                <th className="px-4 py-3">Status · Created</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInvitations.map((invitation) => (
                <tr key={invitation.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800">{invitation.recruiterName}</p>
                    <p className="text-xs text-slate-500">{invitation.recruiterEmail || invitation.companyName}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800">{invitation.candidateName}</p>
                    <p className="text-xs text-slate-500">{invitation.candidateEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{invitation.jobTitle}</p>
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      {invitation.companyLogoUrl && (
                        <Image
                          src={invitation.companyLogoUrl}
                          alt=""
                          width={20}
                          height={20}
                          unoptimized
                          className="h-5 w-5 rounded border border-slate-200 bg-white object-contain p-0.5"
                        />
                      )}
                      {invitation.companyName}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold capitalize text-slate-700">
                      {invitation.status}
                    </span>
                    {invitation.hiddenForCandidate && (
                      <span className="ml-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">Hidden</span>
                    )}
                    <time className="mt-1 block text-xs text-slate-500" dateTime={invitation.createdAt || undefined}>
                      {formatProfessionalDateTime(invitation.createdAt)}
                    </time>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => askForConfirmation({ type: 'invitation', invitation })}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Both Sides
                    </button>
                  </td>
                </tr>
              ))}
              {!filteredInvitations.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    {invitations.length === 0
                      ? 'No platform invitations yet.'
                      : 'No invitations match this filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <header className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <LifeBuoy className="h-4 w-4 text-indigo-600" />
                Direct messaging inbox
              </h2>
              <p className="mt-1 text-sm text-slate-500">Two-way support and moderation threads.</p>
            </div>
            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
              {unreadThreadCount} unread
            </span>
          </header>
          {selectedThread ? (
            <div className="grid h-[440px] min-h-0 grid-rows-[minmax(0,140px)_minmax(0,1fr)] md:grid-rows-1 md:grid-cols-[minmax(170px,0.65fr)_minmax(0,1.35fr)]">
              <nav aria-label="Admin support threads" className="min-h-0 overflow-y-auto border-b border-slate-100 p-3 md:border-r md:border-b-0">
                <ul className="space-y-2">
                  {messageThreads.map((thread) => (
                    <li key={thread.id} id={`thread-${thread.id}`}>
                      <button
                        type="button"
                        onClick={() => void openAdminThread(thread)}
                        className={`w-full rounded-lg border p-3 text-left ${selectedThread.id === thread.id ? 'border-indigo-200 bg-indigo-50' : 'border-transparent hover:bg-slate-50'}`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-slate-900">{thread.userName}</span>
                          {!thread.isReadByAdmin && <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />}
                        </span>
                        <span className="mt-1 block truncate text-[11px] text-slate-500">{thread.subject}</span>
                        <span className="mt-1 block text-[10px] capitalize text-slate-400">
                          {thread.userRole} · {thread.reason}
                        </span>
                        {thread.initiatedBy === 'user' && (
                          <span className="mt-1 inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            User Report · {thread.status}
                          </span>
                        )}
                        {thread.isUrgent && (
                          <span className="mt-1 ml-1 inline-flex rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            Urgent
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="flex h-full min-h-0 flex-col">
                <div className="sticky top-0 z-10 flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 bg-white px-4 py-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{selectedThread.subject}</p>
                      {selectedThread.initiatedBy === 'user' && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          User Report
                        </span>
                      )}
                      {selectedThread.isUrgent && (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          Urgent
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{selectedThread.userName} · {selectedThread.userEmail} · {selectedThread.reason}</p>
                  </div>
                  {selectedThread.initiatedBy === 'user' && (
                    <button
                      type="button"
                      onClick={() => void toggleReportStatus(selectedThread)}
                      disabled={statusPendingThreadId === selectedThread.id}
                      className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                        selectedThread.status === 'resolved'
                          ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {statusPendingThreadId === selectedThread.id
                        ? 'Updating...'
                        : selectedThread.status === 'resolved'
                          ? 'Reopen'
                          : 'Mark Resolved'}
                    </button>
                  )}
                </div>
                <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-track]:bg-transparent">
                  {selectedThread.replies.map((reply) => (
                    <li key={reply.id} className={`max-w-[90%] rounded-lg px-3 py-2 ${reply.senderRole === 'admin' ? 'ml-auto bg-indigo-50 text-indigo-950' : 'mr-auto bg-slate-100 text-slate-800'}`}>
                      <p className="text-[11px] font-semibold">{reply.senderName} · {reply.senderRole}</p>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed">{reply.message}</p>
                      <time className="mt-1 block text-[10px] opacity-70">{formatProfessionalDateTime(reply.createdAt)}</time>
                    </li>
                  ))}
                  <li ref={messagesEndRef} aria-hidden="true" className="!mt-0 h-0 list-none" />
                </ol>
                <form onSubmit={sendThreadReply} className="sticky bottom-0 z-10 shrink-0 border-t border-slate-100 bg-white p-3">
                  <label htmlFor="admin-thread-reply" className="sr-only">Reply to support thread</label>
                  <textarea
                    id="admin-thread-reply"
                    required
                    maxLength={4000}
                    rows={2}
                    value={threadReply}
                    onChange={(event) => setThreadReply(event.target.value)}
                    placeholder="Write an admin reply..."
                    className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                  <div className="mt-2 flex justify-end">
                    <button type="submit" disabled={replyPending || !threadReply.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                      <Send className="h-3 w-3" />
                      {replyPending ? 'Sending...' : 'Reply'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="p-10 text-center">
              <LifeBuoy className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-800">No support threads yet</p>
              <p className="mt-1 text-xs text-slate-500">Messages from users will appear here.</p>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Recent admin activity</h2>
                <p className="mt-1 text-sm text-slate-500">Persistent audit trail.</p>
              </div>
              <Activity className="h-5 w-5 text-indigo-600" />
            </div>
            <div className="mt-4 max-h-[360px] space-y-3 overflow-y-auto pr-1">
              {activities.length ? (
                <ol className="space-y-4">
                  {activities.map((activity: AdminActivityRow) => (
                    <li key={activity.id} className="flex gap-3">
                      <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                        <Activity className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800">{activity.description}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{activity.adminName}</p>
                        <time dateTime={activity.createdAt || undefined} title={formatProfessionalDateTime(activity.createdAt)} className="mt-0.5 block text-xs text-slate-500">
                          {formatRelativeTime(activity.createdAt)} · {formatProfessionalDateTime(activity.createdAt)}
                        </time>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">No actions recorded yet.</p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Feedback moderation</h2>
                <p className="mt-1 text-sm text-slate-500">Review recruiter notes visible to candidates.</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                <MessageSquareText className="h-3.5 w-3.5" />
                {comments.length}
              </span>
            </div>
            <div className="mt-4 max-h-[360px] space-y-3 overflow-y-auto pr-1">
              {comments.map((comment) => (
                <article key={comment.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-800">{comment.recruiterName}</p>
                      <p className="text-xs text-slate-500">{comment.companyName} · Candidate: {comment.candidateName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => askForConfirmation({ type: 'feedback', comment })}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove feedback from ${comment.recruiterName}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{comment.comment}</p>
                  <time className="mt-2 block text-[11px] text-slate-500" dateTime={comment.createdAt || undefined}>
                    {formatProfessionalDateTime(comment.createdAt)}
                  </time>
                </article>
              ))}
              {!comments.length && <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">No feedback waiting for review.</p>}
            </div>
          </section>
        </div>
      </div>

      {showProfileEditor && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <section role="dialog" aria-modal="true" aria-labelledby="admin-profile-title" className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="admin-profile-title" className="text-lg font-bold text-slate-900">Edit administrator profile</h2>
            <form onSubmit={saveAdminProfile} className="mt-5 space-y-4">
              <div className="flex items-center gap-4">
                <Avatar name={profileName} src={profileAvatar} size={64} />
                <div className="space-y-2">
                  <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isProfilePhotoOptimizing} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Upload photo</button>
                  {profileAvatar && <button type="button" onClick={() => { setProfileAvatar(''); setProfileAvatarSize(null); }} className="ml-2 text-xs font-semibold text-rose-600 hover:underline">Remove</button>}
                  {isProfilePhotoOptimizing && <p role="status" className="mt-2 text-xs font-medium text-indigo-600">Optimizing photo...</p>}
                  {profileAvatar && profileAvatarSize !== null && <p className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Optimized • {(profileAvatarSize / 1024).toFixed(1)} KB</p>}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.currentTarget.value = '';
                      void handleProfileImage(file);
                    }}
                  />
                </div>
              </div>
              <label className="block text-xs font-semibold text-slate-700">
                Full name
                <input required maxLength={120} value={profileName} onChange={(event) => setProfileName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Job title
                <input required maxLength={120} value={profileJobTitle} onChange={(event) => setProfileJobTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Bio
                <textarea maxLength={2000} rows={3} value={profileBio} onChange={(event) => setProfileBio(event.target.value)} className="mt-1 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowProfileEditor(false)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={isSubmitting || isProfilePhotoOptimizing} className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{isSubmitting ? 'Saving...' : 'Save Profile'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {messageRecipient && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <section role="dialog" aria-modal="true" aria-labelledby="admin-message-title" className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="admin-message-title" className="text-lg font-bold text-slate-900">Message {messageRecipient.name}</h2>
            <p className="mt-1 text-xs text-slate-500">{messageRecipient.email}</p>
            {messageError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">{messageError}</p>}
            <form onSubmit={sendMessage} className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Subject
                <input required maxLength={160} value={messageSubject} onChange={(event) => setMessageSubject(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Reason
                <select value={messageReason} onChange={(event) => setMessageReason(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal">
                  <option>Platform Notice</option>
                  <option>Account Review</option>
                  <option>Policy Follow-up</option>
                  <option>Safety Concern</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Message
                <textarea required maxLength={4000} rows={5} value={messageBody} onChange={(event) => setMessageBody(event.target.value)} className="mt-1 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setMessageRecipient(null)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={messagePending} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                  <Send className="h-3.5 w-3.5" />
                  {messagePending ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <ConfirmActionModal
        isOpen={pendingAction !== null}
        title={
          pendingAction?.type === 'status'
            ? pendingAction.nextStatus === 'active' ? 'Approve account?' : 'Suspend account?'
            : pendingAction?.type === 'role'
              ? 'Change account role?'
              : pendingAction?.type === 'delete-user'
              ? 'Delete account?'
              : pendingAction?.type === 'feedback'
                ? 'Remove feedback?'
                : pendingAction?.type === 'invitation'
                  ? 'Delete invitation on both sides?'
                  : pendingAction?.type === 'visibility'
                    ? pendingAction.nextValue ? 'Publish candidate profile?' : 'Unlist candidate profile?'
                    : 'Update candidate verification?'
        }
        description={
          pendingAction?.type === 'status'
            ? `${pendingAction.nextStatus === 'active' ? 'Activate' : 'Suspend'} ${pendingAction.user.name}'s account?`
            : pendingAction?.type === 'role'
              ? `Change ${pendingAction.user.name}'s role from ${pendingAction.user.role} to ${pendingAction.nextRole}? The account will use the new role workspace after it refreshes.`
              : pendingAction?.type === 'delete-user'
              ? `Permanently delete ${pendingAction.user.name}'s account and profile? This cannot be undone.`
              : pendingAction?.type === 'feedback'
                ? `Permanently remove feedback from ${pendingAction.comment.recruiterName}?`
                : pendingAction?.type === 'invitation'
                  ? `Permanently remove the ${pendingAction.invitation.jobTitle} invitation from both account views?`
                  : pendingAction?.type === 'visibility'
                    ? `${pendingAction.nextValue ? 'Publish' : 'Hide'} ${pendingAction.user.name}'s profile in Talent Hub?`
                    : `Change admin verification for ${pendingAction?.type === 'verified' ? pendingAction.user.name : 'this candidate'}?`
        }
        confirmLabel={
          pendingAction?.type === 'status'
            ? pendingAction.nextStatus === 'active' ? 'Approve' : 'Suspend'
            : pendingAction?.type === 'role'
              ? 'Change Role'
              : pendingAction?.type === 'delete-user'
              ? 'Delete Account'
              : pendingAction?.type === 'feedback'
                ? 'Remove Feedback'
                : pendingAction?.type === 'invitation'
                  ? 'Delete Both Sides'
                  : pendingAction?.type === 'visibility'
                    ? pendingAction.nextValue ? 'Publish' : 'Unlist'
                    : 'Update Verification'
        }
        variant={
          pendingAction?.type === 'status' && pendingAction.nextStatus === 'active'
            ? 'primary'
            : pendingAction?.type === 'role' || pendingAction?.type === 'verified'
              ? 'primary'
              : 'danger'
        }
        isLoading={isSubmitting}
        onConfirm={confirmPendingAction}
        onCancel={() => setPendingAction(null)}
      />
      <UserPublicProfileModal
        userId={profileUserId}
        onClose={() => setProfileUserId(null)}
      />
    </div>
  );
}
