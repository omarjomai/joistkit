import { createWebApp, PagesProvider } from '@joistkit/web-primitives';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { createApiClient } from './generated/api.js';
import { LanguageProvider, useLanguage } from './i18n.js';
import { pages, slots } from './pages.js';
import { StartPage } from './start-page.js';
import './styles.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
// The start page at /, then every page listed in pages.ts at its own path.
const web = createWebApp({ pages, slots });
const router = createBrowserRouter([{ path: '/', element: <StartPage /> }, ...web.routes]);
const api = createApiClient(window.location.origin);

function App() {
  const { lang } = useLanguage();
  return (
    <PagesProvider client={api} language={lang}>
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
