import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null;

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(deferredPromptGlobal);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(Boolean(standalone));

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window);
    setIsIos(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPromptGlobal = e as BeforeInstallPromptEvent;
      setDeferredPrompt(deferredPromptGlobal);
    };

    const onInstalled = () => {
      deferredPromptGlobal = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result.outcome === 'accepted') {
      deferredPromptGlobal = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    }
    return result.outcome;
  };

  return {
    canNativeInstall: Boolean(deferredPrompt),
    isInstalled,
    isIos,
    promptInstall
  };
}

export function InstallAppBanner({
  compact = false,
  className = ''
}: {
  compact?: boolean;
  className?: string;
}) {
  const { canNativeInstall, isInstalled, isIos, promptInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  if (isInstalled || dismissed) return null;

  const handleInstallClick = async () => {
    if (canNativeInstall) {
      await promptInstall();
    } else {
      setShowSteps((v) => !v);
    }
  };

  return (
    <div
      className={`glass-card rounded-2xl border border-cyan-400/30 bg-gradient-to-r from-cyan-500/12 via-blue-500/10 to-violet-500/12 ${
        compact ? 'p-3' : 'p-4'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-600 flex items-center justify-center shadow-lg">
            <Smartphone className="h-4.5 w-4.5 text-[#18211E]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[#18211E] leading-tight">
              ফোনে ট্রিপমেট ৪ অ্যাপ ইনস্টল করুন
            </p>
            <p className="text-[11px] text-cyan-200/85 truncate">
              {canNativeInstall
                ? 'এক ক্লিকে হোম স্ক্রিনে যোগ করুন — অটো-আপডেটসহ!'
                : isIos
                ? 'Safari: শেয়ার → Add to Home Screen'
                : 'দ্রুত ব্যবহার ও অটো-আপডেটের জন্য হোম স্ক্রিনে যোগ করুন'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="gradient-accent-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white cursor-pointer transition active:scale-95"
          >
            {isIos && !canNativeInstall ? <Share className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
            {canNativeInstall ? 'ইনস্টল করুন' : 'ইনস্টলের নিয়ম'}
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-[#18211E] cursor-pointer"
            aria-label="ব্যানার বন্ধ করুন"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showSteps && (
        <div className="mt-3 pt-3 border-t border-white/10 grid sm:grid-cols-2 gap-2.5 text-[11px] text-slate-200">
          <div className="rounded-xl bg-[#F8F7F3] p-2.5 border border-white/10">
            <p className="font-bold text-cyan-300">অ্যান্ড্রয়েড (Chrome / Edge)</p>
            <p className="mt-0.5 text-slate-300">
              উপরের ডানপাশের মেনু (<strong>⋮</strong>) → <strong>“Install app”</strong> বা <strong>“Add to Home screen”</strong> চাপুন।
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F7F3] p-2.5 border border-white/10">
            <p className="font-bold text-violet-300">আইফোন (Safari)</p>
            <p className="mt-0.5 text-slate-300">
              নিচের <strong>Share</strong> বাটন (□↑) → <strong>“Add to Home Screen”</strong> → <strong>Add</strong> চাপুন।
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
