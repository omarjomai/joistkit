import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { NotFound } from './components/ui';
import { AcceptInvitation, Landing, SignIn, SignUp } from './pages/account';
import { ActivityDetail, ActivityFormPage, ActivityList } from './pages/activities';
import { ActivityLogPage } from './pages/activity-log';
import { InviteMember, Members } from './pages/members';
import { VolunteerDetail, VolunteerForm, VolunteerList } from './pages/volunteers';
import { RequirePermission, RequireSession } from './session';
import './styles.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/invitations/:token" element={<AcceptInvitation />} />
      <Route
        element={
          <RequireSession>
            <Layout />
          </RequireSession>
        }
      >
        <Route path="/volunteers" element={<VolunteerList />} />
        <Route path="/volunteers/new" element={<RequirePermission permission="volunteers.write"><VolunteerForm mode="create" /></RequirePermission>} />
        <Route path="/volunteers/:id" element={<VolunteerDetail />} />
        <Route path="/volunteers/:id/edit" element={<RequirePermission permission="volunteers.write"><VolunteerForm mode="edit" /></RequirePermission>} />
        <Route path="/activities" element={<ActivityList />} />
        <Route path="/activities/new" element={<RequirePermission permission="activities.write"><ActivityFormPage mode="create" /></RequirePermission>} />
        <Route path="/activities/:id" element={<ActivityDetail />} />
        <Route path="/activities/:id/edit" element={<RequirePermission permission="activities.write"><ActivityFormPage mode="edit" /></RequirePermission>} />
        <Route path="/members" element={<Members />} />
        <Route path="/members/invite" element={<RequirePermission permission="members.invite"><InviteMember /></RequirePermission>} />
        <Route path="/activity" element={<RequirePermission permission="activityLog.read"><ActivityLogPage /></RequirePermission>} />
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
