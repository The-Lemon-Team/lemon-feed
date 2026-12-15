import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { isWatchersEnvironment } from './utils/appMode';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import '@lemon/mobile-shell/styles/mobile-base.css';
import { isCapacitorNative } from '@lemon/mobile-shell';
import './index.css';

dayjs.locale('ru');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const isWatchersEnv = isWatchersEnvironment();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      {isWatchersEnv ? (
        <App />
      ) : (
        <WorkspaceProvider>
          <App />
        </WorkspaceProvider>
      )}
    </QueryClientProvider>
  </React.StrictMode>
);

// Register PWA Service Worker only in production web (skip inside Capacitor native shell)
if ('serviceWorker' in navigator && !isCapacitorNative()) {
  if (import.meta.env.PROD && window.location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('PWA Service Worker registration notice:', err);
      });
    });
  } else {
    // Development mode: unregister any lingering service worker and purge dev caches to avoid dual-React / HMR breaking
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister();
      }
    });
    if ('caches' in window) {
      caches.keys().then((keys) => {
        for (const key of keys) {
          caches.delete(key);
        }
      });
    }
  }
}
