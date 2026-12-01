'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { CheckCircle2, AlertTriangle } from 'lucide-react';

interface ToastState {
  id: number;
  text: string;
  tone: 'success' | 'error';
  action?: { label: string; onClick: () => void };
}

/** Small floating confirmation / error message at the bottom of the admin. */
export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((text: string, options: { tone?: ToastState['tone']; action?: ToastState['action'] } = {}) => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), text, tone: options.tone ?? 'success', action: options.action });
    timer.current = setTimeout(() => setToast(null), options.action || options.tone === 'error' ? 7000 : 3500);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const node = (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
      {toast && (
        <div
          key={toast.id}
          className={clsx(
            'animate-item-in pointer-events-auto flex items-center gap-3 rounded-2xl border bg-surface-1 px-4 py-3 text-sm text-text shadow-2xl',
            toast.tone === 'error' ? 'border-danger/50' : 'border-aki-green-500/40',
          )}
        >
          {toast.tone === 'error' ? (
            <AlertTriangle size={18} className="shrink-0 text-danger" />
          ) : (
            <CheckCircle2 size={18} className="shrink-0 text-aki-green-400" />
          )}
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action!.onClick();
                setToast(null);
              }}
              className="font-semibold text-aki-green-400 hover:underline"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );

  return { toast: node, show };
}
