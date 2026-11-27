import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme, type ThemeChoice } from '../context/ThemeContext';
import { User, Lock, Sun, Moon, Monitor, AlertCircle, Check, Info } from 'lucide-react';
import api from '../api/axios';
import {
  Card,
  Button,
  PasswordInput,
  PasswordStrengthMeter,
} from '../components/ui';

interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export const Settings = () => {
  const { user, logout } = useAuth();
  const { choice, setChoice } = useTheme();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [activeTab, setActiveTab] = useState('account');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const mutation = useMutation({
    mutationFn: (req: ChangePasswordRequest) =>
      api.patch('/auth/change-password', req),
    onSuccess: async () => {
      setSuccess('Password changed. Signing you out of all sessions…');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      // The server just revoked every refresh token for this account (this session
      // included) as a security measure. Rather than silently keep running on a
      // soon-to-be-orphaned access token, sign out cleanly now and send the user
      // back to login with their new password.
      setTimeout(async () => {
        await logout();
        navigate('/login', {
          replace: true,
          state: { message: 'Password changed. Please sign in again.' },
        });
      }, 1200);
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Failed to change password');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters');
      return;
    }

    mutation.mutate({ currentPassword, newPassword });
  };

  const tabs = [
    { id: 'account', label: 'Account', icon: User },
    { id: 'security', label: 'Security', icon: Lock },
    { id: 'appearance', label: 'Appearance', icon: Sun },
  ];

  return (
    <div className="space-y-8">
      <p className="text-sm text-text-muted">Manage your account</p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: sub-nav */}
        <aside className="lg:col-span-3 hidden lg:flex flex-col gap-0.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex w-full items-center gap-3 px-3.5 py-3 rounded-[var(--radius-input)] text-sm font-medium transition-all duration-150 text-left ${
                  active
                    ? 'bg-primary/10 text-primary border border-primary/20 shadow-sm'
                    : 'text-text-muted hover:bg-surface-2 hover:text-text'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </aside>

        {/* Right: content */}
        <div className="lg:col-span-9 flex flex-col gap-6">
          {activeTab === 'account' && (
            <Card>
              <div className="px-6 pt-6 pb-1">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-[var(--radius-input)] bg-primary flex items-center justify-center font-mono text-sm font-bold text-on-primary shadow-lg shadow-primary/25">
                    {user?.displayName?.charAt(0).toUpperCase() ?? 'U'}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-text leading-none">
                      {user?.displayName ?? 'User'}
                    </h3>
                    <p className="text-[10px] text-text-muted leading-none">
                      {user?.email}
                    </p>
                  </div>
                </div>
              </div>
              <div className="border-t border-border px-6 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-text-muted uppercase tracking-tighter mb-0.5">
                      Name
                    </p>
                    <p className="text-sm text-text font-medium">
                      {user?.displayName ?? '—'}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {}}
                    disabled
                  >
                    Edit
                  </Button>
                </div>
                <div className="mt-4 border-t border-border pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium text-text-muted uppercase tracking-tighter mb-0.5">
                        Email
                      </p>
                      <p className="text-sm text-text font-medium">
                        {user?.email ?? '—'}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {}}
                      disabled
                    >
                      Edit
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {activeTab === 'security' && (
            <>
              <Card>
                <div className="px-6 pt-6 pb-1">
                  <h3 className="text-sm font-semibold text-text mb-1">
                    Change password
                  </h3>
                  <p className="text-[10px] text-text-muted">
                    Update your account password
                  </p>
                </div>
                <div className="border-t border-border px-6 py-4 space-y-4">
                  {error && (
                    <div className="flex items-center gap-2.5 p-3 rounded-[var(--radius-input)] border border-danger/20 bg-danger/5">
                      <AlertCircle className="w-4 h-4 text-danger shrink-0" />
                      <p className="text-sm text-danger">{error}</p>
                    </div>
                  )}
                  {success && (
                    <div className="flex items-center gap-2.5 p-3 rounded-[var(--radius-input)] border border-success/20 bg-success/5">
                      <Check className="w-4 h-4 text-success shrink-0" />
                      <p className="text-sm text-success">{success}</p>
                    </div>
                  )}
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <PasswordInput
                      label="Current password"
                      value={currentPassword}
                      onChange={setCurrentPassword}
                      required
                      autoComplete="current-password"
                    />

                    <div>
                      <PasswordInput
                        label="New password"
                        value={newPassword}
                        onChange={setNewPassword}
                        minLength={8}
                        required
                        autoComplete="new-password"
                        helper="At least 8 characters"
                      />
                      <div className="mt-3">
                        <PasswordStrengthMeter value={newPassword} />
                      </div>
                    </div>

                    <PasswordInput
                      label="Confirm new password"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      error={
                        newPassword.length > 0 &&
                        newPassword !== confirmPassword
                          ? 'Passwords do not match'
                          : undefined
                      }
                      success={
                        newPassword.length > 0 &&
                        newPassword === confirmPassword
                          ? 'Passwords match'
                          : undefined
                      }
                    />

                    <div className="flex items-start gap-2.5 rounded-[var(--radius-input)] border border-info/20 bg-info/5 p-3">
                      <Info className="w-4 h-4 text-info shrink-0 mt-0.5" />
                      <p className="text-[13px] text-text-muted">
                        All other sessions will be logged out after changing your password.
                      </p>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={mutation.isPending}
                        className="w-full md:w-auto"
                      >
                        {mutation.isPending ? 'Changing…' : 'Change password'}
                      </Button>
                    </div>
                  </form>
                </div>
              </Card>

              <Card>
                <div className="px-6 pt-6 pb-4">
                  <h3 className="text-sm font-semibold text-text mb-3">
                    Session
                  </h3>
                  <div className="flex items-center justify-between gap-3 p-3 rounded-[var(--radius-input)] bg-surface-2 border border-border">
                    <div>
                      <p className="text-xs font-medium text-text-muted uppercase tracking-tighter mb-0.5">
                        Active sessions
                      </p>
                      <p className="text-sm text-text font-medium">1 session</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => {}} disabled>
                      Manage
                    </Button>
                  </div>
                </div>
              </Card>
            </>
          )}

          {activeTab === 'appearance' && (
            <Card>
              <div className="px-6 pt-6 pb-1">
                <h3 className="text-sm font-semibold text-text mb-1">Appearance</h3>
                <p className="text-[10px] text-text-muted">
                  Choose your preferred color scheme.
                </p>
              </div>
              <div className="border-t border-border px-6 py-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-[11px] font-medium text-text-muted uppercase tracking-tighter mb-0.5">
                      Color scheme
                    </p>
                    <p className="text-sm text-text font-medium capitalize">{choice}</p>
                  </div>
                  <div
                    className="flex items-center gap-0.5 rounded-[var(--radius-input)] border border-border bg-surface-2 p-1"
                    role="radiogroup"
                    aria-label="Color scheme"
                  >
                    {(
                      [
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor },
                      ] as { id: ThemeChoice; label: string; icon: typeof Sun }[]
                    ).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={choice === id}
                        onClick={() => setChoice(id)}
                        className={`flex h-9 items-center gap-1.5 rounded-[8px] px-3 text-xs font-medium transition-all duration-150 ${
                          choice === id
                            ? 'bg-surface text-text shadow-sm'
                            : 'text-text-muted hover:text-text'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
