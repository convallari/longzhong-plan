import type { ReactNode } from 'react';

interface BookFrameProps {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function BookDecorations() {
  return (
    <div className="book-decorations" aria-hidden="true">
      <span className="book-binding-ring book-binding-ring--top" />
      <span className="book-binding-ring book-binding-ring--middle" />
      <span className="book-binding-ring book-binding-ring--bottom" />
      <span className="book-paper-corner book-paper-corner--left" />
      <span className="book-paper-corner book-paper-corner--right" />
    </div>
  );
}

export function BookFrame({ label, className = '', children }: BookFrameProps) {
  return (
    <main className="book-stage">
      <section className={`book-spread ${className}`.trim()} aria-label={label}>
        <BookDecorations />
        {children}
      </section>
    </main>
  );
}
