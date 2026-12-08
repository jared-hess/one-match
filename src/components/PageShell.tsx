import type { ReactNode } from 'react';

type PageShellProps = {
  title: string;
  description?: string;
  children?: ReactNode;
};

export function PageShell({ title, description, children }: PageShellProps) {
  return (
    <section className="pb-3">
      <h1 className="font-display text-4xl font-semibold leading-[0.98] tracking-[-0.04em] text-merlot-900">
        {title}
      </h1>
      {description && (
        <p className="mt-2 max-w-prose text-sm leading-6 text-ink-600">{description}</p>
      )}
      {children ? <div className="mt-6">{children}</div> : null}
    </section>
  );
}
