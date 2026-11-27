import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface Toast {
  id: number;
  emoji: string;
  message: string;
}

interface ToastContextType {
  show: (emoji: string, message: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be inside ToastProvider');
  return ctx;
};

let nextId = 0;

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((emoji: string, message: string) => {
    const id = ++nextId;
    setToasts((prev) => [...prev, { id, emoji, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3500);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(100%-2rem,20rem)] flex-col items-stretch gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex animate-slide-up items-start gap-2.5 rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3 shadow-card"
          >
            {toast.emoji && <span className="text-base leading-none">{toast.emoji}</span>}
            <p className="text-sm leading-snug text-text">{toast.message}</p>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
