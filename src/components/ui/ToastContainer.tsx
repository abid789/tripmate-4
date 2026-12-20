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
              <CheckCircle2 className="h-4.5 w-4.5 text-[#2D6A4F] shrink-0" />
            ) : toast.tone === 'warning' ? (
              <AlertTriangle className="h-4.5 w-4.5 text-[#A66316] shrink-0" />
            ) : toast.tone === 'error' ? (
              <XCircle className="h-4.5 w-4.5 text-[#A93A3A] shrink-0" />
            ) : (
              <Info className="h-4.5 w-4.5 text-[#143D32] shrink-0" />
            );
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="pointer-events-auto bg-white border border-[#E4E2DA] flex items-start gap-3 rounded-xl p-3.5 shadow-[0_8px_24px_-8px_rgba(24,33,30,0.16)]"
            >
              {icon}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#18211E]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#53605B] leading-snug">{toast.description}</p>
                )}
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="rounded-lg p-1 text-[#76827D] hover:bg-[#EFECE4] hover:text-[#18211E] transition cursor-pointer"
                aria-label="বন্ধ করুন"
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
