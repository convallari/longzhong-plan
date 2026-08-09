import type { ReactNode } from 'react';

interface BookFrameProps {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function BookFrame({ label, className = '', children }: BookFrameProps) {
  return (
    <main className="book-stage">
      <section className={`book-spread ${className}`.trim()} aria-label={label}>
        {children}
      </section>
    </main>
  );
}
