import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useTrip } from '../../store/TripContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useTrip();

  return (
    <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 lg:left-auto lg:translate-x-0 lg:right-6 lg:top-auto lg:bottom-6">
      <AnimatePresence>
        {toasts.map((toast) => {
          const icon =
            toast.tone === 'success' ? (
              <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
            ) : toast.tone === 'warning' ? (
              <AlertTriangle className="h-4.5 w-4.5 text-amber-400 shrink-0" />
            ) : toast.tone === 'error' ? (
              <XCircle className="h-4.5 w-4.5 text-rose-400 shrink-0" />
            ) : (
              <Info className="h-4.5 w-4.5 text-cyan-400 shrink-0" />
            );
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto glass-card flex items-start gap-3 rounded-2xl p-3.5 shadow-2xl border-slate-700/60"
            >
              {icon}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">{toast.title}</p>
                {toast.description && <p className="mt-0.5 text-xs text-slate-300 leading-snug">{toast.description}</p>}
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
