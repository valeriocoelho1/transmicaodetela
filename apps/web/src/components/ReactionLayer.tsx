import type { CSSProperties } from 'react';
import type { FloatingReaction } from '../hooks/useReactionFeed';
import { REACTION_LOOKS } from '../lib/reactions';

interface ReactionLayerProps {
  reactions: FloatingReaction[];
  onDone(id: number): void;
}

// Drawn over the video; each reaction rises, sways and fades, then leaves the list.
export function ReactionLayer({ reactions, onDone }: ReactionLayerProps) {
  return (
    <div className="reactions" aria-hidden="true">
      {reactions.map(({ id, reaction, drift }) => (
        <span
          key={id}
          className="reactions__item"
          data-reaction={reaction}
          style={{ '--drift': drift } as CSSProperties}
          onAnimationEnd={() => onDone(id)}
        >
          {REACTION_LOOKS[reaction].emoji}
        </span>
      ))}
    </div>
  );
}
