import { describe, expect, it } from 'vitest';

import { PlayerCompositionActivity } from '../../apps/game-web/src/player-composition-activity';

class CompositionDocumentDouble {
  private readonly listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();

  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    const listeners = this.listeners.get(type) ?? new Set<EventListenerOrEventListenerObject>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string, target: EventTarget): void {
    const event = { target } as Event;
    for (const listener of this.listeners.get(type) ?? []) {
      if (typeof listener === 'function') listener(event);
      else listener.handleEvent(event);
    }
  }
}

function inputTarget(value = '') {
  return {
    value,
    getAttribute: (name: string) => (name === 'data-player-intent-input' ? '' : null),
  } as unknown as EventTarget & { value: string };
}

describe('player composition activity', () => {
  it('stays active across focus, IME composition, and a blurred non-empty draft', () => {
    const document = new CompositionDocumentDouble();
    const changes: boolean[] = [];
    const activity = new PlayerCompositionActivity(document as unknown as Document, (active) =>
      changes.push(active),
    );
    const input = inputTarget();

    document.dispatch('focusin', input);
    document.dispatch('compositionstart', input);
    input.value = '主公';
    document.dispatch('compositionend', input);
    document.dispatch('input', input);
    document.dispatch('focusout', input);
    expect(changes).toEqual([true]);

    input.value = '';
    document.dispatch('input', input);
    expect(changes).toEqual([true, false]);
    activity.close();
  });

  it('ignores unrelated text controls and removes its listeners on close', () => {
    const document = new CompositionDocumentDouble();
    const changes: boolean[] = [];
    const activity = new PlayerCompositionActivity(document as unknown as Document, (active) =>
      changes.push(active),
    );
    const unrelated = {
      value: '不会进入玩家草稿',
      getAttribute: () => null,
    } as unknown as EventTarget;

    document.dispatch('focusin', unrelated);
    activity.close();
    document.dispatch('compositionstart', inputTarget());

    expect(changes).toEqual([]);
  });
});
