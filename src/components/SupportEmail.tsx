import type { ReactNode } from 'react';

export function SupportEmail({ children, subject }: { children: ReactNode; subject: string }) {
  const email = 'support@datejared.com';
  return (
    <a href={`mailto:${email}?subject=${encodeURIComponent('DateJared · ' + subject)}`}>
      {children} ({email})
    </a>
  );
}
