import { Link, useParams } from 'react-router';
import { Button } from '../components/Button';
import { Icon, type IconName } from '../components/Icon';
import { Layout } from '../components/Layout';
import { ReactionBar } from '../components/ReactionBar';
import { ReactionLayer } from '../components/ReactionLayer';
import { RemoteVideo } from '../components/RemoteVideo';
import { RoomBar } from '../components/RoomBar';
import { StateMessage } from '../components/StateMessage';
import { StatusPill } from '../components/StatusPill';
import { ViewerList } from '../components/ViewerList';
import { useProfile } from '../hooks/useProfile';
import { useViewerSession, type ViewerState } from '../hooks/useViewerSession';
import {
  CONNECTING_MESSAGE,
  END_REASON_MESSAGES,
  HOST_AWAY_MESSAGE,
  HOST_RECONNECTING_LABEL,
  RECONNECTING_MESSAGE,
  ROOM_NOT_FOUND_MESSAGE,
  SIGNALING_LOST_LABEL,
} from '../lib/end-reason';

const stateIcons: Record<Exclude<ViewerState, 'watching'>, IconName> = {
  connecting: 'link',
  not_found: 'alert',
  full: 'users',
  waiting: 'clock',
  reconnecting: 'link',
  failed: 'alert',
  ended: 'stop',
};

export function ViewerPage() {
  const { roomId = '' } = useParams();
  const [profile, setProfile] = useProfile();
  const session = useViewerSession(roomId, profile);
  const { state, stream, endedReason, host } = session;
  const watching = state === 'watching' && stream !== null;
  const hostAway = host !== null && !host.online;

  const current = state === 'watching' ? 'waiting' : state;
  const message = {
    connecting: CONNECTING_MESSAGE,
    not_found: ROOM_NOT_FOUND_MESSAGE,
    full: 'A sala está cheia. Tente novamente mais tarde.',
    waiting: hostAway ? HOST_AWAY_MESSAGE : 'Aguardando o anfitrião iniciar a transmissão.',
    reconnecting: RECONNECTING_MESSAGE,
    failed: 'Não foi possível receber o vídeo. Verifique sua rede e tente novamente.',
    ended: endedReason ? END_REASON_MESSAGES[endedReason] : ROOM_NOT_FOUND_MESSAGE,
  }[current];
  const isFinal = current === 'not_found' || current === 'full' || current === 'ended';
  const isError = current === 'not_found' || current === 'failed' || current === 'full';
  const busy = current === 'connecting' || current === 'reconnecting' || current === 'waiting';
  const showList = !isFinal && session.selfId !== null;

  return (
    <Layout fill>
      <RoomBar profile={profile} role="Você" onProfileChange={setProfile}>
        {watching &&
          (session.signalingLost ? (
            <StatusPill tone="warning" label={SIGNALING_LOST_LABEL} />
          ) : hostAway ? (
            <StatusPill tone="warning" label={HOST_RECONNECTING_LABEL} />
          ) : (
            <StatusPill tone="live" label="Ao vivo" />
          ))}
      </RoomBar>
      <h1 className="sr-only">{host?.name ? `Transmissão de ${host.name}` : 'Transmissão'}</h1>
      <div className={showList ? 'room-grid room-grid--viewer' : 'room-grid room-grid--single'}>
        {watching ? (
          <RemoteVideo
            stream={stream}
            hasAudio={session.hasAudio}
            overlay={
              <ReactionLayer reactions={session.reactions} onDone={session.dismissReaction} />
            }
            footer={
              <div className="stage__bar stage__bar--center">
                <ReactionBar onReact={session.sendReaction} />
              </div>
            }
          />
        ) : (
          <div className="stage">
            <div className="stage__screen">
              <div className="tv pixel-box">
                <div className="stage__frame">
                  <StateMessage
                    icon={stateIcons[current]}
                    tone={isError ? 'error' : 'neutral'}
                    busy={busy}
                    message={message}
                  >
                    {current === 'failed' && (
                      <Button variant="primary" onClick={session.retry}>
                        Tentar novamente
                      </Button>
                    )}
                    {isFinal && (
                      <Link className="btn btn--secondary" to="/">
                        <Icon name="arrowLeft" />
                        <span>Voltar ao início</span>
                      </Link>
                    )}
                  </StateMessage>
                </div>
                <div className="tv__knobs" aria-hidden="true">
                  <span />
                  <span />
                </div>
              </div>
            </div>
          </div>
        )}
        {showList && (
          <aside className="room-side">
            <ViewerList
              viewers={session.viewers}
              maxViewers={session.maxViewers}
              selfId={session.selfId}
              host={host}
              emptyText="Ninguém na sala ainda."
            />
          </aside>
        )}
      </div>
    </Layout>
  );
}
