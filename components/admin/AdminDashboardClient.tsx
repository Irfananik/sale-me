'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Ban,
  Check,
  Clock3,
  MessageSquareText,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import ConfirmActionModal from '@/components/shared/ConfirmActionModal';
import {
  adminDeleteFeedbackNote,
  updateUserAccountStatus,
  updateUserRole,
} from '@/actions/adminActions';
import {
  formatProfessionalDateTime,
  formatRelativeTime,
} from '@/lib/formatDateTime';
import type {
  AdminActivityRow,
  AdminFeedbackRow,
  ManagedUserRow,
} from '@/types/admin';
import type { AccountStatus, UserRole } from '@/types';

interface AdminDashboardClientProps {
  initialUsers: ManagedUserRow[];
  initialComments: AdminFeedbackRow[];
  initialActivities: AdminActivityRow[];
}

type PendingAction =
  | { type: 'status'; user: ManagedUserRow; nextStatus: AccountStatus }
  | { type: 'role'; user: ManagedUserRow; nextRole: UserRole }
  | { type: 'feedback'; comment: AdminFeedbackRow };

type StatusFilter = 'all' | AccountStatus;
type RoleFilter = 'all' | ManagedUserRow['role'];

const statusStyles: Record<AccountStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  pending_approval: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  suspended: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

function displayStatus(status: AccountStatus) {
  return status.replace('_', ' ');
}

function displayRole(role: UserRole) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function AdminDashboardClient({
  initialUsers,
  initialComments,
  initialActivities,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const users = initialUsers;
  const comments = initialComments;
  const activities = initialActivities;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [roleDrafts, setRoleDrafts] = useState<Partial<Record<string, UserRole>>>({});
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !query ||
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query);
      const matchesStatus = statusFilter === 'all' || user.status === statusFilter;
      const matchesRole = roleFilter === 'all' || user.role === roleFilter;

      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [users, searchQuery, statusFilter, roleFilter]);

  const activeCount = users.filter((user) => user.status === 'active').length;
  const pendingCount = users.filter((user) => user.status === 'pending_approval').length;
  const suspendedCount = users.filter((user) => user.status === 'suspended').length;

  const updateUserStatus = (user: ManagedUserRow, nextStatus: AccountStatus) => {
    setActionError(null);
    setPendingAction({ type: 'status', user, nextStatus });
  };

  const removeComment = (comment: AdminFeedbackRow) => {
    setActionError(null);
    setPendingAction({ type: 'feedback', comment });
  };

  const requestRoleUpdate = (user: ManagedUserRow, nextRole: UserRole) => {
    setActionError(null);
    setPendingAction({ type: 'role', user, nextRole });
  };

  const confirmPendingAction = async () => {
    if (!pendingAction) return;

    setIsSubmitting(true);
    setActionError(null);
    try {
      const result =
        pendingAction.type === 'status'
          ? await updateUserAccountStatus(
              pendingAction.user.id,
              pendingAction.nextStatus
            )
          : pendingAction.type === 'feedback'
            ? await adminDeleteFeedbackNote(pendingAction.comment.id)
            : await updateUserRole(
                pendingAction.user.id,
                pendingAction.nextRole
              );

      if (!result.success) {
        setActionError(result.error || 'The requested action could not be completed.');
        return;
      }

      if (pendingAction.type === 'role') {
        setRoleDrafts((current) => ({
          ...current,
          [pendingAction.user.id]: pendingAction.nextRole,
        }));
      }
      setPendingAction(null);
      router.refresh();
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'The requested action could not be completed.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const metricCards = [
    { label: 'Total accounts', value: users.length, icon: Users, tone: 'indigo' },
    { label: 'Active accounts', value: activeCount, icon: UserCheck, tone: 'emerald' },
    { label: 'Awaiting review', value: pendingCount, icon: Clock3, tone: 'amber' },
    { label: 'Suspended', value: suspendedCount, icon: Ban, tone: 'rose' },
  ] as const;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            <ShieldCheck className="h-4 w-4" />
            Platform administration
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
            Admin dashboard
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Review account health, manage access, and moderate marketplace feedback.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Live MongoDB
        </span>
      </header>

      {actionError && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {actionError}
        </p>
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
            <article
              key={metric.label}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">{metric.label}</p>
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${toneClasses}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
                {metric.value}
              </p>
            </article>
          );
        })}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.8fr)]">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Account management</h2>
              <p className="mt-1 text-sm text-slate-500">
                Approve new members or update account access.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {filteredUsers.length} of {users.length}
            </span>
          </div>

          <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[minmax(0,1fr)_160px_160px]">
            <label className="relative block">
              <span className="sr-only">Search accounts</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search name or email"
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

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="px-5 py-3">Member</th>
                  <th scope="col" className="px-4 py-3">Role</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="align-middle">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{user.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{user.email}</p>
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium capitalize text-slate-700">
                        {user.role}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${statusStyles[user.status]}`}
                      >
                        {displayStatus(user.status)}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col items-end gap-2">
                        {user.role !== 'admin' && (
                          <div className="flex justify-end gap-2">
                            {user.status !== 'active' && (
                              <button
                                type="button"
                                onClick={() => updateUserStatus(user, 'active')}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                {user.status === 'pending_approval' ? 'Approve' : 'Reactivate'}
                              </button>
                            )}
                            {user.status !== 'suspended' && (
                              <button
                                type="button"
                                onClick={() => updateUserStatus(user, 'suspended')}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Suspend
                              </button>
                            )}
                            {user.status === 'active' && (
                              <span className="inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-emerald-700">
                                <Check className="h-3.5 w-3.5" />
                                In good standing
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-end gap-2">
                          <label className="sr-only" htmlFor={`role-${user.id}`}>
                            Set role for {user.name}
                          </label>
                          <select
                            id={`role-${user.id}`}
                            value={roleDrafts[user.id] ?? user.role}
                            onChange={(event) =>
                              setRoleDrafts((current) => ({
                                ...current,
                                [user.id]: event.target.value as UserRole,
                              }))
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                          >
                            <option value="candidate">Candidate</option>
                            <option value="recruiter">Recruiter</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              requestRoleUpdate(
                                user,
                                roleDrafts[user.id] ?? user.role
                              )
                            }
                            disabled={(roleDrafts[user.id] ?? user.role) === user.role}
                            className="rounded-lg border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {user.role !== 'admin' &&
                            (roleDrafts[user.id] ?? user.role) === 'admin'
                              ? 'Make Admin'
                              : 'Set Role'}
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center">
                      <p className="font-medium text-slate-700">No accounts match your filters</p>
                      <p className="mt-1 text-sm text-slate-500">
                        Try another search or choose a different role or status.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Recent admin activity</h2>
                <p className="mt-1 text-sm text-slate-500">Persisted platform administration activity.</p>
              </div>
              <Activity className="h-5 w-5 text-indigo-600" />
            </div>
            {activities.length > 0 ? (
              <ol className="mt-4 space-y-4">
                {activities.map((activity) => (
                  <li key={activity.id} className="flex gap-3">
                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                      <Activity className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800">{activity.description}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{activity.adminName}</p>
                      <time
                        dateTime={activity.createdAt || undefined}
                        title={formatProfessionalDateTime(activity.createdAt)}
                        className="mt-0.5 block text-xs text-slate-500"
                      >
                        {formatRelativeTime(activity.createdAt)} ·{' '}
                        {formatProfessionalDateTime(activity.createdAt)}
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center">
                <p className="text-sm font-medium text-slate-700">No actions recorded yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Account changes and moderation actions will appear here.
                </p>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Feedback moderation</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review recruiter notes visible to candidates.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                <MessageSquareText className="h-3.5 w-3.5" />
                {comments.length} open
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {comments.length > 0 ? (
                comments.map((comment) => (
                  <article key={comment.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          {comment.recruiterName}
                        </p>
                        <p className="text-xs text-slate-500">{comment.companyName}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          Candidate: {comment.candidateName}
                        </p>
                      </div>
                      {comment.isFlagged && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Flagged
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeComment(comment)}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                        aria-label={`Remove feedback from ${comment.recruiterName}`}
                        title="Remove feedback"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{comment.comment}</p>
                    <time
                      dateTime={comment.createdAt || undefined}
                      title={formatProfessionalDateTime(comment.createdAt)}
                      className="mt-2 block text-[11px] text-slate-500"
                    >
                      {formatRelativeTime(comment.createdAt)} ·{' '}
                      {formatProfessionalDateTime(comment.createdAt)}
                    </time>
                  </article>
                ))
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center">
                  <p className="text-sm font-medium text-slate-700">All caught up</p>
                  <p className="mt-1 text-xs text-slate-500">There is no feedback waiting for review.</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
      <ConfirmActionModal
        isOpen={pendingAction !== null}
        title={
          pendingAction?.type === 'status'
            ? pendingAction.nextStatus === 'active'
              ? 'Approve account?'
              : 'Suspend account?'
            : pendingAction?.type === 'role'
              ? pendingAction.nextRole === 'admin'
                ? 'Make this member an admin?'
                : "Change this member's role?"
              : 'Remove feedback?'
        }
        description={
          pendingAction?.type === 'status'
            ? pendingAction.nextStatus === 'active'
              ? `Activate ${pendingAction.user.name}'s account?`
              : `Suspend ${pendingAction.user.name}'s account and restrict access?`
            : pendingAction?.type === 'role'
              ? `Change ${pendingAction.user.name}'s role from ${displayRole(pendingAction.user.role)} to ${displayRole(pendingAction.nextRole)}?`
              : `Permanently remove this feedback from ${pendingAction?.type === 'feedback' ? pendingAction.comment.recruiterName : ''}?`
        }
        confirmLabel={
          pendingAction?.type === 'status'
            ? pendingAction.nextStatus === 'active'
              ? pendingAction.user.status === 'pending_approval'
                ? 'Approve'
                : 'Reactivate'
              : 'Suspend'
            : pendingAction?.type === 'role'
              ? pendingAction.user.role !== 'admin' &&
                pendingAction.nextRole === 'admin'
                ? 'Make Admin'
                : 'Set Role'
              : 'Remove feedback'
        }
        variant={
          pendingAction?.type === 'status'
            ? pendingAction.nextStatus === 'active'
              ? 'primary'
              : 'danger'
            : pendingAction?.type === 'role'
              ? pendingAction.user.role === 'admin' &&
                pendingAction.nextRole !== 'admin'
                ? 'danger'
                : 'primary'
              : 'danger'
        }
        isLoading={isSubmitting}
        onConfirm={confirmPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
