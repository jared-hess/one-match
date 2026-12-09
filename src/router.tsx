import {
  createBrowserRouter,
  createMemoryRouter,
  Navigate,
  type RouteObject
} from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AuthGate } from './components/AuthGate';
import { AuthCallbackPage } from './routes/AuthCallbackPage';
import { ChildSafetyPage, PrivacyPage, TermsPage } from './routes/PolicyPages';
import {
  DeleteDataPage,
  EditProfilePage,
  MessagesPage,
  ProfileDetailPage,
  SettingsPage,
  SwipePage
} from './routes/NormalPages';
import {
  OperatorDemoPage,
  OperatorHomePage,
  OperatorInboundDetailPage,
  OperatorInboundPage,
  OperatorMatchesPage,
  OperatorMessagesDetailPage,
  OperatorMessagesPage,
  DiscoveryProfileEditPage,
  DiscoveryProfileNewPage,
  DiscoveryProfilesPage,
  OperatorSettingsPage
} from './routes/OperatorPages';

const appRouteObjects: RouteObject[] = [
  { path: 'auth/callback', element: <AuthCallbackPage /> },
  {
    element: <AppShell />,
    children: [
      { path: 'privacy', element: <PrivacyPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: 'child-safety', element: <ChildSafetyPage /> },
      { path: 'delete-data', element: <DeleteDataPage /> }
    ]
  },
  {
    element: <AuthGate />,
    children: [
      { index: true, element: <Navigate to="/swipe" replace /> },
      { path: 'swipe', element: <SwipePage /> },
      { path: 'profile/:id', element: <ProfileDetailPage /> },
      { path: 'messages', element: <MessagesPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'settings/profile', element: <EditProfilePage /> },
      { path: 'operator', element: <OperatorHomePage /> },
      { path: 'operator/inbound', element: <OperatorInboundPage /> },
      { path: 'operator/inbound/:id', element: <OperatorInboundDetailPage /> },
      { path: 'operator/matches', element: <OperatorMatchesPage /> },
      { path: 'operator/messages', element: <OperatorMessagesPage /> },
      { path: 'operator/messages/:id', element: <OperatorMessagesDetailPage /> },
      { path: 'operator/profiles', element: <DiscoveryProfilesPage /> },
      { path: 'operator/profiles/new', element: <DiscoveryProfileNewPage /> },
      { path: 'operator/profiles/:id', element: <DiscoveryProfileEditPage /> },
      { path: 'operator/demo', element: <OperatorDemoPage /> },
      { path: 'operator/settings', element: <OperatorSettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> }
    ]
  }
];

export function createAppRouter() {
  return createBrowserRouter(appRouteObjects);
}
export function createTestRouter(initialEntries = ['/']) {
  return createMemoryRouter(appRouteObjects, { initialEntries });
}
