import { Outlet, useLocation } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { useAndroidNotifications } from '../lib/useAndroidNotifications';

export function AppShell({
  navigation,
  accountId
}: {
  accountId?: string;
  navigation?: 'operator' | 'participant';
}) {
  const { pathname } = useLocation();
  useAndroidNotifications(navigation ? accountId : undefined, navigation === 'operator');
  const isDiscovery = pathname === '/swipe' || pathname === '/operator/demo';
  return (
    <div
      className={`min-h-[100dvh] bg-cream-50 font-body text-ink-900 ${isDiscovery ? 'discovery-shell' : ''}`}
    >
      <main
        className={`mx-auto w-full ${navigation === 'operator' ? 'max-w-4xl' : 'max-w-lg'} px-4 pt-6 sm:px-6 sm:pt-9 ${navigation ? 'pb-28' : 'pb-6'}`}
      >
        <Outlet context={accountId} />
      </main>
      {navigation && <BottomNav operator={navigation === 'operator'} />}
    </div>
  );
}
