import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AlertCircle, CheckCircle2, Terminal } from 'lucide-react';
import { Button, Input, PasswordInput } from '../components/ui';

interface LocationState {
  message?: string;
}

const FEATURES = [
  'Organize tasks into projects and track progress at a glance.',
  'Stay on top of deadlines with clear, actionable views.',
  'Keep your team aligned with shared tasks and status updates.',
];

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const infoMessage = (location.state as LocationState | null)?.message;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg">
      {/* Desktop: split screen */}
      <div className="hidden lg:flex">
        {/* Brand panel */}
        <div className="w-1/2 h-screen bg-black p-12 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-primary/25 blur-[100px]" />
            <div className="absolute -bottom-24 -right-16 w-80 h-80 rounded-full bg-primary/15 blur-[100px]" />
            <div
              className="absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  'linear-gradient(var(--primary) 1px, transparent 1px), linear-gradient(90deg, var(--primary) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />
          </div>
          <div className="relative z-10 flex flex-col">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-[var(--radius-input)] border border-primary/50 bg-primary mb-6 shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_45%,transparent)]">
              <Terminal className="w-5 h-5 text-on-primary" strokeWidth={2} />
            </div>
            <h1 className="blink-cursor text-3xl font-bold text-white mb-4 tracking-tight">
              Ship your work, not your to-do list.
            </h1>
            <div className="space-y-3 text-white/70">
              {FEATURES.map((text, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <span className="mt-0.5 font-mono text-primary">[x]</span>
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="relative z-10 font-mono text-xs text-white/40">task_manager --version 1.0.0</p>
        </div>

        {/* Form card */}
        <div className="w-1/2 flex items-center justify-center bg-glow p-8">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <h2 className="text-xl font-bold text-text mb-1">Welcome back</h2>
              <p className="text-[10px] text-text-muted">Sign in to your account</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {infoMessage && (
                <div className="flex items-center gap-2.5 p-3 rounded-[var(--radius-input)] border border-primary/25 bg-primary/5">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                  <p className="text-sm text-primary">{infoMessage}</p>
                </div>
              )}
              {error && (
                <div className="flex items-center gap-2.5 p-3 rounded-[var(--radius-input)] border border-danger/20 bg-danger/5">
                  <AlertCircle className="w-4 h-4 text-danger shrink-0" />
                  <p className="text-sm text-danger">{error}</p>
                </div>
              )}

              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
              />

              <PasswordInput
                label="Password"
                value={password}
                onChange={setPassword}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
              />

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {}}
                  className="text-[11px] font-medium text-primary hover:text-primary/90 transition-colors"
                >
                  Forgot password?
                </button>
              </div>

              <Button type="submit" disabled={isLoading} className="w-full">
                {isLoading ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>

            <p className="mt-6 text-center text-xs text-text-muted">
              Don't have an account?{' '}
              <Link
                to="/register"
                className="font-medium text-primary hover:text-primary/90 transition-colors"
              >
                Create one
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* Mobile: form only */}
      <div className="lg:hidden min-h-screen bg-glow flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-[var(--radius-input)] bg-primary mb-4">
              <Terminal className="w-5 h-5 text-on-primary" strokeWidth={2} />
            </div>
            <h2 className="text-xl font-bold text-text mb-1">Welcome back</h2>
            <p className="text-[10px] text-text-muted">Sign in to your account</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {infoMessage && (
              <div className="flex items-center gap-2.5 p-3 rounded-[var(--radius-input)] border border-primary/25 bg-primary/5">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <p className="text-sm text-primary">{infoMessage}</p>
              </div>
            )}
            {error && (
              <div className="flex items-center gap-2.5 p-3 rounded-[var(--radius-input)] border border-danger/20 bg-danger/5">
                <AlertCircle className="w-4 h-4 text-danger shrink-0" />
                <p className="text-sm text-danger">{error}</p>
              </div>
            )}

            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
            />

            <PasswordInput
              label="Password"
              value={password}
              onChange={setPassword}
              placeholder="Enter your password"
              required
              autoComplete="current-password"
            />

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {}}
                className="text-[11px] font-medium text-primary hover:text-primary/90 transition-colors"
              >
                Forgot password?
              </button>
            </div>

            <Button type="submit" disabled={isLoading} className="w-full">
              {isLoading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-text-muted">
            Don't have an account?{' '}
            <Link
              to="/register"
              className="font-medium text-primary hover:text-primary/90 transition-colors"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
