import { REACTIONS, type Reaction } from '@app/shared';
import { useRef } from 'react';
import { REACTION_LOOKS, REACTION_SEND_INTERVAL_MS } from '../lib/reactions';

interface ReactionBarProps {
  onReact(reaction: Reaction): void;
}

export function ReactionBar({ onReact }: ReactionBarProps) {
  const lastSent = useRef(0);

  function react(reaction: Reaction) {
    const now = Date.now();
    if (now - lastSent.current < REACTION_SEND_INTERVAL_MS) return;
    lastSent.current = now;
    onReact(reaction);
  }

  return (
    <div className="reaction-bar" role="group" aria-label="Reagir">
      {REACTIONS.map((reaction) => (
        <button
          key={reaction}
          type="button"
          className="reaction-bar__btn"
          onClick={() => react(reaction)}
          aria-label={`Reagir com ${REACTION_LOOKS[reaction].label.toLowerCase()}`}
          title={REACTION_LOOKS[reaction].label}
        >
          {REACTION_LOOKS[reaction].emoji}
        </button>
      ))}
    </div>
  );
}
