import { Loader2 } from 'lucide-react';

export const Loading = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg text-text">
      <div className="text-center">
        <Loader2 className="mx-auto mb-3 size-8 animate-spin text-primary" strokeWidth={1.75} />
        <p className="text-sm text-text-muted">Loading…</p>
      </div>
    </div>
  );
};
