import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';

/**
 * Automatic PWA update engine for installed phones (Android & iOS).
 * Every time the user opens or returns to the app:
 * 1. Immediately checks for a newly deployed Service Worker (`registration.update()`).
 * 2. If a waiting worker exists on launch, promotes it immediately (`SKIP_WAITING`).
 * 3. Reloads once cleanly when `controllerchange` fires so the latest UI, logic & photos appear automatically.
 * IndexedDB trip data & Supabase auth sessions are never cleared.
 */
if ('serviceWorker' in navigator) {
  let refreshing = false;
  let swRegistration: ServiceWorkerRegistration | undefined;

  const activateWaitingWorker = (reg?: ServiceWorkerRegistration) => {
    if (reg?.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  };

  const checkForAppUpdate = async () => {
    if (!navigator.onLine || !swRegistration) return;
    try {
      await swRegistration.update();
      activateWaitingWorker(swRegistration);
    } catch {
      // ignore transient offline errors
    }
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  const updateSW = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      if (!registration) return;

      // Immediately activate any waiting worker & check for a fresh deployment on app open
      activateWaitingWorker(registration);
      void checkForAppUpdate();

      // Re-check every 60 seconds while the app stays open online
      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void checkForAppUpdate();
        }
      }, 60 * 1000);

      // Re-check immediately whenever the user reopens or switches back to the installed app
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void checkForAppUpdate();
        }
      });
      window.addEventListener('focus', () => void checkForAppUpdate());
      window.addEventListener('pageshow', () => void checkForAppUpdate());
      window.addEventListener('online', () => void checkForAppUpdate());
    },
    onNeedRefresh() {
      void updateSW(true);
    },
    onOfflineReady() {
      console.info('ট্রিপমেট ৪ অফলাইন ব্যবহারের জন্য প্রস্তুত।');
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
