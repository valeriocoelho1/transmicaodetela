// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REACTION_SEND_INTERVAL_MS } from '../lib/reactions';
import { ReactionBar } from './ReactionBar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ReactionBar', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('sends one reaction per click, ignoring clicks that come too fast', () => {
    const onReact = vi.fn();
    act(() => root.render(<ReactionBar onReact={onReact} />));
    const heart = container.querySelector<HTMLButtonElement>('[aria-label="Reagir com coração"]')!;
    const clap = container.querySelector<HTMLButtonElement>('[aria-label="Reagir com aplausos"]')!;

    act(() => heart.click());
    act(() => clap.click());
    vi.advanceTimersByTime(REACTION_SEND_INTERVAL_MS);
    act(() => clap.click());

    expect(onReact.mock.calls).toEqual([['heart'], ['clap']]);
  });
});
