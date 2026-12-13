import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { NotFound } from './components/ui';
import { DocumentLanguage } from './language';
import { Landing, SignIn, SignUp } from './pages/account';
import { AddCandidate, CandidateDetail } from './pages/candidate';
import { CandidateList } from './pages/candidate-list';
import { RequireSession } from './session';
import './styles.css';

// No background refetching: a list stays as the user selected it until they act on it.
const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

function App() {
  return (
    <>
      <DocumentLanguage />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/signin" element={<SignIn />} />
        <Route
          element={
            <RequireSession>
              <Layout />
            </RequireSession>
          }
        >
          <Route path="/candidates" element={<CandidateList />} />
          <Route path="/candidates/new" element={<AddCandidate />} />
          <Route path="/candidates/:id" element={<CandidateDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
