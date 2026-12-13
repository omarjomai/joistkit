import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { NotFound } from './components/ui';
import { Landing, SetPassword, SignIn, SignUp } from './pages/account';
import { AuctionDetail, AuctionList, NewAuction } from './pages/auctions';
import { AddMember, Members } from './pages/members';
import { RequirePermission, RequireSession } from './session';
import './styles.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/set-password/:token" element={<SetPassword />} />
      <Route
        element={
          <RequireSession>
            <Layout />
          </RequireSession>
        }
      >
        <Route path="/auctions" element={<AuctionList />} />
        <Route path="/auctions/new" element={<RequirePermission permission="auctions.manage"><NewAuction /></RequirePermission>} />
        <Route path="/auctions/:id" element={<AuctionDetail />} />
        <Route path="/members" element={<RequirePermission permission="members.manage"><Members /></RequirePermission>} />
        <Route path="/members/new" element={<RequirePermission permission="members.manage"><AddMember /></RequirePermission>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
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
