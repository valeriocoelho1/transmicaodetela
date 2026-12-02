import { useCallback, useRef, useState } from 'react';
import type { Reaction } from '@app/shared';
import { MAX_FLOATING_REACTIONS } from '../lib/reactions';

export interface FloatingReaction {
  id: number;
  reaction: Reaction;
  // From -1 to 1: how far the reaction sways to each side while it rises.
  drift: number;
}

export function useReactionFeed() {
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const nextId = useRef(0);

  const add = useCallback((reaction: Reaction) => {
    nextId.current += 1;
    const item = { id: nextId.current, reaction, drift: Math.random() * 2 - 1 };
    setReactions((list) => [...list, item].slice(-MAX_FLOATING_REACTIONS));
  }, []);

  const dismiss = useCallback((id: number) => {
    setReactions((list) => list.filter((item) => item.id !== id));
  }, []);

  return { reactions, add, dismiss };
}
