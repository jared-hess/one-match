import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { handleAuthCallback } from '../lib/auth';

export function AuthCallbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    handleAuthCallback()
      .then((route) => navigate(route, { replace: true }))
      .catch(() => navigate('/complete-profile', { replace: true }));
  }, [navigate]);

  return (
    <main className="p-6" role="status">
      Signing in…
    </main>
  );
}
