import { createWebApp, PagesProvider } from '@joistkit/web-primitives';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { api } from './api.js';
import { signInPath } from './auth/web/public.js';
import { appRoutes, forgetPages } from './header.js';
import { LanguageProvider, useLanguage } from './i18n.js';
import { pages, slots } from './pages.js';
import './styles.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
// Every page listed in pages.ts at its own path, inside the header and its sign-in guard; `/` goes
// to the organization the person acts in.
const web = createWebApp({ pages, slots });
const router = createBrowserRouter(appRoutes(web));
// A page's load or action that answers 401 sends the person to sign-in, which returns here (spec 006).
const toSignIn = (path: string) => {
  forgetPages(queryClient);
  void router.navigate(signInPath(path));
};

function App() {
  const { lang } = useLanguage();
  return (
    <PagesProvider client={api} language={lang} onUnauthenticated={toSignIn}>
      <RouterProvider router={router} />
    </PagesProvider>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </QueryClientProvider>
  </StrictMode>,
);
