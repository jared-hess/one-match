import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';

self.skipWaiting();
clientsClaim();

// Prefer the deployed page on refresh. The bundled shell also supports offline deep links.
registerRoute(
  ({ request, sameOrigin }) => sameOrigin && request.mode === 'navigate',
  async ({ request }) => {
    try {
      return await fetch(request, { cache: 'no-cache' });
    } catch (error) {
      const offlinePage = await matchPrecache('/index.html');
      if (offlinePage) return offlinePage;
      throw error;
    }
  }
);

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
