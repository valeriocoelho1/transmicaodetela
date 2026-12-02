import type { Reaction } from '@app/shared';

export const REACTION_LOOKS: Record<Reaction, { emoji: string; label: string }> = {
  heart: { emoji: '❤️', label: 'Coração' },
  laugh: { emoji: '😂', label: 'Risada' },
  wow: { emoji: '😮', label: 'Uau' },
  clap: { emoji: '👏', label: 'Aplausos' },
  fire: { emoji: '🔥', label: 'Fogo' },
};

// The API drops more than 5 reactions per second from one viewer; staying under it keeps what a
// viewer sees on its own screen equal to what the room sees.
export const REACTION_SEND_INTERVAL_MS = 250;
// Older reactions leave the screen early when many arrive at once.
export const MAX_FLOATING_REACTIONS = 30;
