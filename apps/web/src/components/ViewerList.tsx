import type { PublicViewer, RoomHost } from '@app/shared';
import { formatViewerCount } from '../lib/format';
import { Avatar } from './Avatar';
import { Card } from './Card';
import { Icon } from './Icon';
import { ProfileHover } from './ProfileHover';

interface ViewerListProps {
  viewers: PublicViewer[];
  maxViewers: number | null;
  selfId?: string | null;
  emptyText: string;
  hint?: string;
  host?: RoomHost | null;
}

export function ViewerList({
  viewers,
  maxViewers,
  selfId,
  emptyText,
  hint,
  host,
}: ViewerListProps) {
  return (
    <Card className="viewers glass">
      {host && (
        <section className="viewers__host" aria-labelledby="viewers-host-title">
          <h2 className="card__title" id="viewers-host-title">
            Anfitrião
          </h2>
          <div
            className={
              host.online ? 'viewer-list__item' : 'viewer-list__item viewer-list__item--away'
            }
            data-testid="room-host"
          >
            <ProfileHover profile={host} role="Anfitrião" className="viewer-list__person" focusable>
              <Avatar name={host.name} avatar={host.avatar} size={34} />
              <span className="viewer-list__name">{host.name}</span>
              {!host.online && <span className="viewer-list__badge">reconectando…</span>}
            </ProfileHover>
          </div>
        </section>
      )}
      <div className="viewers__head">
        <h2 className="card__title">Espectadores</h2>
        <span className="viewers__count" aria-label={formatViewerCount(viewers.length)}>
          {viewers.length}
          {maxViewers !== null && <span className="muted">/{maxViewers}</span>}
        </span>
      </div>
      {viewers.length === 0 ? (
        <p className="viewers__empty">
          <Icon name="users" />
          {emptyText}
        </p>
      ) : (
        <ul className="viewer-list" aria-live="polite">
          {viewers.map((viewer) => (
            <li
              key={viewer.id}
              className={
                viewer.id === selfId
                  ? 'viewer-list__item viewer-list__item--self'
                  : 'viewer-list__item'
              }
            >
              <ProfileHover
                profile={viewer}
                role={viewer.id === selfId ? 'Você' : 'Espectador'}
                className="viewer-list__person"
                focusable
              >
                <Avatar name={viewer.name} avatar={viewer.avatar} size={34} />
                <span className="viewer-list__name">{viewer.name}</span>
                {viewer.id === selfId && <span className="viewer-list__self">você</span>}
              </ProfileHover>
            </li>
          ))}
        </ul>
      )}
      {hint && <p className="viewers__hint muted">{hint}</p>}
    </Card>
  );
}
