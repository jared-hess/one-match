import { ArrowUpRight, ChevronRight, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { InboundRelationshipContext, DiscoveryProfile } from '../../types';

type OperatorHomeProps = {
  pendingContexts: InboundRelationshipContext[];
  matchedContexts: InboundRelationshipContext[];
  activeProfiles: DiscoveryProfile[];
};

export function OperatorHome({
  pendingContexts,
  matchedContexts,
  activeProfiles
}: OperatorHomeProps) {
  const destinations = [
    { path: '/operator/inbound', label: 'Incoming likes', count: pendingContexts.length },
    { path: '/operator/matches', label: 'Matches', count: matchedContexts.length },
    { path: '/operator/profiles', label: 'Active profiles', count: activeProfiles.length }
  ];
  return (
    <section>
      <h1 className="mb-6 font-display text-4xl font-semibold tracking-tight text-merlot-900">
        Workspace
      </h1>
      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <div className="overflow-hidden rounded-app border border-blush-100 bg-white">
          {destinations.map(({ path, label, count }) => (
            <Link
              key={path}
              to={path}
              className="flex min-h-16 items-center gap-3 border-b border-blush-100 px-5 py-4 last:border-0 hover:bg-blush-50"
            >
              <span className="flex-1 font-semibold">{label}</span>
              <span className="tabular-nums text-ink-600">{count}</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>
        <Link
          to="/operator/demo"
          className="flex min-h-32 flex-col items-start justify-between gap-4 rounded-app bg-merlot-900 p-6 text-cream-50 hover:brightness-110"
        >
          <Play size={24} aria-hidden="true" />
          <span className="flex w-full items-center justify-between font-display text-3xl">
            Demo mode <ArrowUpRight size={22} aria-hidden="true" />
          </span>
        </Link>
      </div>
    </section>
  );
}
