import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';

/**
 * Automatic PWA update engine for installed phones (Android & iOS).
 * Checks for a newly deployed version on launch, whenever the app returns
 * to the foreground, when the phone comes back online, and every 2 minutes.
 * Applies updates automatically without clearing IndexedDB trip data.
 */
if ('serviceWorker' in navigator) {
  let refreshing = false;
  let swRegistration: ServiceWorkerRegistration | undefined;

  const checkForAppUpdate = () => {
    if (!navigator.onLine || !swRegistration) return;
    swRegistration.update().catch(() => {});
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
      if (registration) {
        // Immediately check once on startup
        checkForAppUpdate();
        // Periodically poll while app stays open
        window.setInterval(checkForAppUpdate, 2 * 60 * 1000);
        // Check whenever user switches back to the installed app
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkForAppUpdate();
          }
        });
        window.addEventListener('focus', checkForAppUpdate);
        window.addEventListener('online', checkForAppUpdate);
      }
    },
    onNeedRefresh() {
      // Activate new Service Worker right away & reload cleanly
      updateSW(true);
    },
    onOfflineReady() {
      console.info('TRIPMATE 4 is ready for offline use.');
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
