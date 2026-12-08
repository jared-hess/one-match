import { Heart, MessageCircle, Settings, Inbox } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/swipe', label: 'Discover', icon: Heart },
  { to: '/messages', label: 'Messages', icon: MessageCircle },
  { to: '/settings', label: 'Settings', icon: Settings }
];

const operatorItems = [
  { to: '/operator', label: 'Home', icon: Heart },
  { to: '/operator/inbound', label: 'Likes', icon: Inbox },
  { to: '/operator/messages', label: 'Messages', icon: MessageCircle },
  { to: '/operator/settings', label: 'Settings', icon: Settings }
];

export function BottomNav({ operator }: { operator: boolean }) {
  return (
    <nav
      className="app-nav fixed inset-x-0 bottom-0 z-20 border-t border-blush-100 bg-white"
      aria-label="Primary navigation"
    >
      <div className="mx-auto grid max-w-md grid-flow-col auto-cols-fr px-3 pt-1">
        {(operator ? operatorItems : navItems).map((item) => (
          <NavLink
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 rounded-xl px-2 py-2  text-[0.68rem] font-bold transition ${
                isActive
                  ? 'bg-blush-50 text-merlot-900'
                  : 'text-ink-600 hover:bg-blush-50 hover:text-merlot-900'
              }`
            }
            end={item.to === '/operator'}
            key={item.to}
            to={item.to}
          >
            <item.icon className="h-5 w-5" aria-hidden="true" />
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
