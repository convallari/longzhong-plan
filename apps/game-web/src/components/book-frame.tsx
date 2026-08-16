import type { ReactNode } from 'react';

interface BookFrameProps {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function BookDecorations() {
  return (
    <div className="book-decorations" aria-hidden="true">
      <span className="book-stitched-frame" />
      <span className="book-paper-corner book-paper-corner--left" />
      <span className="book-paper-corner book-paper-corner--right" />
    </div>
  );
}

export function BookFrame({ label, className = '', children }: BookFrameProps) {
  return (
    <main className="book-stage">
      <div className="book-page-stack" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <section className={`book-spread ${className}`.trim()} aria-label={label}>
        <BookDecorations />
        {children}
      </section>
    </main>
  );
}
