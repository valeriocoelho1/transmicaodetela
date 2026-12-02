// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REACTION_SEND_INTERVAL_MS } from '../lib/reactions';
import { ReactionPicker } from './ReactionPicker';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ReactionPicker', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onReact = vi.fn();
  const button = (label: string) =>
    container.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;

  beforeEach(() => {
    vi.useFakeTimers();
    onReact.mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<ReactionPicker onReact={onReact} />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('opens from the small button and closes with Escape', () => {
    const tray = container.querySelector('[role="group"]')!;
    expect(tray.hasAttribute('inert')).toBe(true);

    act(() => button('Abrir reações').click());
    expect(tray.hasAttribute('inert')).toBe(false);
    expect(button('Fechar reações').getAttribute('aria-expanded')).toBe('true');

    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(button('Abrir reações').getAttribute('aria-expanded')).toBe('false');
  });

  it('stays open and ignores clicks that come too fast', () => {
    act(() => button('Abrir reações').click());
    act(() => button('Reagir com coração').click());
    act(() => button('Reagir com aplausos').click());
    vi.advanceTimersByTime(REACTION_SEND_INTERVAL_MS);
    act(() => button('Reagir com aplausos').click());

    expect(onReact.mock.calls).toEqual([['heart'], ['clap']]);
    expect(button('Fechar reações')).not.toBeNull();
  });
});
