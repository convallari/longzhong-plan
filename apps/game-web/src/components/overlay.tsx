import { useEffect, useRef, type ReactNode } from 'react';

interface OverlayProps {
  readonly title: string;
  readonly kind?: 'drawer' | 'modal';
  readonly children: ReactNode;
  readonly onClose: () => void;
}

function focusableElements(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>('button, textarea, input, [tabindex]')].filter(
    (element) => !element.hasAttribute('disabled') && element.tabIndex >= 0,
  );
}

export function Overlay({ title, kind = 'drawer', children, onClose }: OverlayProps) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const current = panel.current;
    const initialFocusRoot =
      kind === 'modal' ? current?.querySelector<HTMLElement>('.overlay-body') : current;
    focusableElements(initialFocusRoot ?? current ?? document.body)[0]?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) {
        event.stopImmediatePropagation();
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || current === null) return;
      const focusable = focusableElements(current);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      previouslyFocused?.focus();
    };
  }, [kind, onClose]);

  return (
    <div
      className={`overlay-backdrop overlay-backdrop--${kind}`}
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        ref={panel}
        className={`overlay-panel overlay-panel--${kind}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="overlay-heading">
          <div>
            <span className="overlay-heading__kicker">
              {kind === 'drawer' ? '夹页' : '校改确认'}
            </span>
            <h2>{title}</h2>
          </div>
          <button
            className="overlay-close-button"
            type="button"
            onClick={onClose}
            aria-label={`关闭${title}`}
          >
            合上
          </button>
        </header>
        <div className="overlay-body">{children}</div>
      </div>
    </div>
  );
}
