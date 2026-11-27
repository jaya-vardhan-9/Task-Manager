import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ListTodo,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import api from '../api/axios';
import type { Stats, StatsSeries, Task, TaskPage } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { getTimeGreeting, getZeroOverdueMessage } from '../lib/easter-eggs';
import { formatDate, formatRelativeDate } from '../lib/utils';
import { CreateTaskDialog } from '../components/tasks/CreateTaskDialog';
import {
  Card,
  StatCard,
  EmptyState,
  Skeleton,
} from '../components/ui';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const RECENT_STATUS_CONFIG: Record<Task['status'], { className: string; label: string }> = {
  DONE: { className: 'text-success bg-success/10', label: 'Done' },
  TODO: { className: 'text-primary bg-primary/10', label: 'To do' },
  IN_PROGRESS: { className: 'text-warning bg-warning/10', label: 'In progress' },
};

export const Dashboard = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [overdueClicked, setOverdueClicked] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  const statsQuery = useQuery({
    queryKey: ['stats', 'overview'],
    queryFn: async () => {
      const { data } = await api.get<Stats>('/stats/overview');
      return data;
    },
    staleTime: 60_000,
  });

  const seriesQuery = useQuery({
    queryKey: ['stats', 'series', 7],
    queryFn: async () => {
      const { data } = await api.get<StatsSeries[]>('/stats/series?days=7');
      return data;
    },
    staleTime: 60_000,
  });

  // Real "upcoming deadlines": not done, due today or later, soonest first.
  const upcomingQuery = useQuery({
    queryKey: ['tasks', 'upcoming'],
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data } = await api.get<TaskPage>(
        `/tasks?dueAfter=${today}&sort=dueDate,asc&size=10`,
      );
      return data.content.filter((t) => t.status !== 'DONE').slice(0, 5);
    },
    staleTime: 30_000,
  });

  // Real "recent activity": most recently touched tasks.
  const recentQuery = useQuery({
    queryKey: ['tasks', 'recent'],
    queryFn: async () => {
      const { data } = await api.get<TaskPage>('/tasks?sort=updatedAt,desc&size=5');
      return data.content;
    },
    staleTime: 30_000,
  });

  const stats = statsQuery.data;
  const series = seriesQuery.data;
  const upcoming = upcomingQuery.data ?? [];
  const recent = recentQuery.data ?? [];

  const fullName = user?.displayName ?? 'there';
  const firstName = fullName.split(' ')[0];

  const handleOverdueClick = () => {
    if ((stats?.overdue ?? 0) === 0) {
      if (!overdueClicked) {
        const msg = getZeroOverdueMessage();
        toast.show(msg.emoji, msg.message);
        setOverdueClicked(true);
        setTimeout(() => setOverdueClicked(false), 10000);
      }
      return;
    }
    navigate('/tasks?overdue=true');
  };

  const allZeros = series?.every((s) => s.completed === 0) ?? true;

  const cards = [
    {
      title: 'Total',
      value: stats?.total ?? 0,
      icon: ListTodo,
      variant: 'primary' as const,
      hint: 'All your tasks',
      onClick: () => navigate('/tasks'),
    },
    {
      title: 'Active',
      value: stats?.active ?? 0,
      icon: Clock,
      variant: 'warning' as const,
      hint: 'To do · In progress',
      onClick: () => navigate('/tasks?status=TODO'),
    },
    {
      title: 'Done this week',
      value: stats?.doneThisWeek ?? 0,
      icon: CheckCircle2,
      variant: 'success' as const,
      hint: 'Completed lately',
      onClick: () => navigate('/tasks?status=DONE'),
    },
    {
      title: 'Overdue',
      value: stats?.overdue ?? 0,
      icon: AlertTriangle,
      variant: 'danger' as const,
      hint: (stats?.overdue ?? 0) === 0 ? 'Clean slate' : 'Due already',
      onClick: handleOverdueClick,
    },
    {
      title: 'Trashed',
      value: stats?.trashed ?? 0,
      icon: Trash2,
      variant: 'muted' as const,
      hint: 'Deleted tasks',
      onClick: () => navigate('/trash'),
    },
  ];

  const statVariants: Record<string, 'primary' | 'success' | 'warning' | 'danger' | 'muted'> = {
    Total: 'primary',
    Active: 'warning',
    'Done this week': 'success',
    Overdue: 'danger',
    Trashed: 'muted',
  };

  if (statsQuery.isPending || seriesQuery.isPending || upcomingQuery.isPending || recentQuery.isPending) {
    return (
      <div className="space-y-8">
        <div>
          <p className="font-mono text-xs text-primary">root@task_manager:~$</p>
          <h2 className="text-2xl font-semibold text-text mt-1">
            {getTimeGreeting(firstName)}
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-[140px]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-[260px]" />
          <Skeleton className="h-[260px]" />
        </div>
        <Skeleton className="h-[320px]" />
      </div>
    );
  }

  const greetingSubtext =
    stats?.active === 0 && stats?.overdue === 0
      ? "You're all caught up — nothing overdue."
      : `You have ${stats?.active} active task${stats?.active !== 1 ? 's' : ''}${
          stats?.overdue ? ` and ${stats?.overdue} overdue` : ''
        }.`;

  return (
    <div className="space-y-8">
      {/* Greeting */}
      <div>
        <p className="font-mono text-xs text-primary">root@task_manager:~$</p>
        <h2 className="text-2xl font-semibold text-text mt-1">
          {getTimeGreeting(firstName)}
        </h2>
        <p className="text-sm text-text-muted mt-1">{greetingSubtext}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              icon={<Icon className="w-5 h-5" />}
              variant={statVariants[card.title] ?? 'primary'}
              hint={card.hint}
              onClick={card.onClick}
            />
          );
        })}
      </div>

      {/* Two-column row: upcoming deadlines + recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="h-[260px]">
          <div className="px-5 pt-5 pb-3">
            <h3 className="font-mono text-xs font-semibold text-text mb-4 flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-primary" /> upcoming_deadlines
            </h3>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<ListTodo className="w-4 h-4 text-text-muted" />}
                title="No upcoming deadlines"
                description="Everything's under control."
              />
            ) : (
              <div className="space-y-3">
                {upcoming.map((task) => (
                  <button
                    key={task.id}
                    onClick={() => navigate(task.projectId ? `/tasks?projectId=${task.projectId}` : '/tasks')}
                    className="flex w-full items-start gap-3 text-left rounded-lg -mx-1 px-1 py-0.5 hover:bg-surface-2 transition-colors"
                  >
                    <div className="mt-1 w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-text leading-none truncate">{task.title}</p>
                      <p className="text-[10px] text-text-muted leading-none mt-1 font-mono">
                        due {formatDate(task.dueDate)}
                        {task.projectName ? ` · ${task.projectName}` : ''}
                      </p>
                    </div>
                    <ChevronRight className="w-3 h-3 text-text-muted shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </Card>
        <Card className="h-[260px]">
          <div className="px-5 pt-5 pb-3">
            <h3 className="font-mono text-xs font-semibold text-text mb-4 flex items-center gap-1.5">
              <ListTodo className="w-3 h-3 text-primary" /> recent_activity
            </h3>
            {recent.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="w-4 h-4 text-text-muted" />}
                title="No recent activity"
                description="Start completing tasks."
              />
            ) : (
              <div className="space-y-3">
                {recent.map((task) => {
                  const sc = RECENT_STATUS_CONFIG[task.status] ?? RECENT_STATUS_CONFIG.TODO;
                  return (
                    <div key={task.id} className="flex items-start gap-3">
                      <div className="mt-1 w-1.5 h-1.5 rounded-full bg-surface-2 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-text leading-none truncate">{task.title}</p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span
                            className={`text-[10px] font-medium font-mono ${sc.className} rounded-[var(--radius-pill)] px-1.5 py-0.5 leading-none`}
                          >
                            {sc.label}
                          </span>
                          <span className="text-[10px] text-text-muted font-mono">
                            {formatRelativeDate(task.updatedAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Chart — pushed to the bottom; the lists above matter more day-to-day */}
      <Card className="h-[320px]">
        <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-1">
          <div>
            <h3 className="font-mono text-xs font-semibold text-text mb-0.5">
              completions_last_7_days
            </h3>
            <p className="text-[10px] text-text-muted">
              Tasks completed per day
            </p>
          </div>
          <button
            onClick={() => seriesQuery.refetch()}
            className={`p-1.5 rounded-[var(--radius-input)] text-text-muted hover:bg-surface-2 hover:text-text transition-colors ${seriesQuery.isFetching ? 'animate-spin' : ''}`}
            aria-label="Refresh chart"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 pb-4">
          {allZeros ? (
            <EmptyState
              icon={<CheckCircle2 className="w-5 h-5 text-text-muted" />}
              title="No completions yet"
              description="Finish a task to see your progress appear here."
              action={{
                label: 'Create task',
                onClick: () => setQuickCreateOpen(true),
                variant: 'primary',
              }}
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 20, right: 12, left: 0, bottom: 8 }}>
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                  stroke="var(--border)"
                  tickLine={false}
                  axisLine={false}
                  padding={{ left: 12, right: 12 }}
                  tickFormatter={(value: string) =>
                    new Date(value).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
                  }
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                  stroke="var(--border)"
                  tickLine={false}
                  axisLine={false}
                  width={32}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--text)',
                    padding: '6px 10px',
                  }}
                  labelFormatter={(value) =>
                    typeof value === 'string'
                      ? new Date(value).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })
                      : value
                  }
                  labelStyle={{ color: 'var(--text-muted)', fontSize: '11px' }}
                  itemStyle={{ color: 'var(--primary)', fontWeight: 600 }}
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  fill="url(#chartGradient)"
                  dot={{ r: 3, fill: 'var(--primary)', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: 'var(--primary)', strokeWidth: 2, stroke: 'var(--bg)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <CreateTaskDialog hideTrigger open={quickCreateOpen} onOpenChange={setQuickCreateOpen} />
    </div>
  );
};

export default Dashboard;
