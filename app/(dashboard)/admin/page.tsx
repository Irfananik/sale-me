'use client';

import { useMemo, useState } from 'react';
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
import { MOCK_FEEDBACK_NOTES } from '@/lib/mockData';
import { AccountStatus, FeedbackNoteItem, UserRole } from '@/types';

interface ManagedUserRow {
  id: string;
  name: string;
  email: string;
  role: Exclude<UserRole, 'admin'>;
  status: AccountStatus;
}

interface AdminActivity {
  id: string;
  description: string;
  time: string;
}

const INITIAL_USERS: ManagedUserRow[] = [
  {
    id: 'usr-1',
    name: 'Kenji Takahashi',
    email: 'kenji@example.jp',
    role: 'candidate',
    status: 'active',
  },
  {
    id: 'usr-2',
    name: 'Haruka Sato',
    email: 'h.sato@kyotocloud.jp',
    role: 'recruiter',
    status: 'active',
  },
  {
    id: 'usr-3',
    name: 'Amina Rahman',
    email: 'amina@example.com',
    role: 'candidate',
    status: 'pending_approval',
  },
];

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

export default function AdminDashboardPage() {
  const [users, setUsers] = useState<ManagedUserRow[]>(INITIAL_USERS);
  const [comments, setComments] = useState<FeedbackNoteItem[]>(MOCK_FEEDBACK_NOTES);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [activities, setActivities] = useState<AdminActivity[]>([]);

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

  const recordActivity = (description: string) => {
    setActivities((current) =>
      [
        {
          id: `${Date.now()}-${current.length}`,
          description,
          time: 'Just now',
        },
        ...current,
      ].slice(0, 6)
    );
  };

  const updateUserStatus = (user: ManagedUserRow, nextStatus: AccountStatus) => {
    setUsers((current) =>
      current.map((item) => (item.id === user.id ? { ...item, status: nextStatus } : item))
    );
    recordActivity(
      `${displayStatus(nextStatus)} account for ${user.name}`
    );
  };

  const removeComment = (comment: FeedbackNoteItem) => {
    setComments((current) => current.filter((item) => item.id !== comment.id));
    recordActivity(`Removed feedback from ${comment.recruiterName}`);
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
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          Demo data
        </span>
      </header>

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
            <table className="w-full min-w-[640px] text-left text-sm">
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
                <p className="mt-1 text-sm text-slate-500">A local history of this session.</p>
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
                      <p className="mt-0.5 text-xs text-slate-500">{activity.time}</p>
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
                      </div>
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
      <p className="text-center text-xs text-slate-400">
        Changes are stored in local page state and reset when this page reloads.
      </p>
    </div>
  );
}
