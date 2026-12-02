import { REACTIONS, type Reaction } from '@app/shared';
import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';
import { REACTION_LOOKS, REACTION_SEND_INTERVAL_MS } from '../lib/reactions';
import { Icon } from './Icon';

interface ReactionPickerProps {
  onReact(reaction: Reaction): void;
}

// A small button that opens the emojis; it stays open so a viewer can send several in a row.
export function ReactionPicker({ onReact }: ReactionPickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastSent = useRef(0);
  const trayId = useId();

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  function react(reaction: Reaction) {
    const now = Date.now();
    if (now - lastSent.current < REACTION_SEND_INTERVAL_MS) return;
    lastSent.current = now;
    onReact(reaction);
  }

  return (
    <div
      className={open ? 'reaction-picker reaction-picker--open' : 'reaction-picker'}
      ref={rootRef}
    >
      <div
        className="reaction-picker__tray glass"
        id={trayId}
        role="group"
        aria-label="Reações"
        inert={!open}
      >
        {REACTIONS.map((reaction, index) => (
          <button
            key={reaction}
            type="button"
            className="reaction-picker__emoji"
            style={{ '--i': REACTIONS.length - 1 - index } as CSSProperties}
            onClick={() => react(reaction)}
            aria-label={`Reagir com ${REACTION_LOOKS[reaction].label.toLowerCase()}`}
            title={REACTION_LOOKS[reaction].label}
          >
            {REACTION_LOOKS[reaction].emoji}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="reaction-picker__toggle glass"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={trayId}
        aria-label={open ? 'Fechar reações' : 'Abrir reações'}
        title="Reações"
      >
        <Icon name={open ? 'close' : 'smile'} size={20} />
      </button>
    </div>
  );
}
