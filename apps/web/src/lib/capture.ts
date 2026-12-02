import { CAPTURE_FRAME_RATE, CAPTURE_MAX_HEIGHT, CAPTURE_MAX_WIDTH } from '../config';

export const UNSUPPORTED_BROWSER_MESSAGE =
  'Este navegador não permite compartilhar a tela. Use um navegador de computador atualizado.';
export const NO_AUDIO_SHARED_MESSAGE =
  'O som não foi compartilhado. Use o Chrome ou o Edge e, na janela de compartilhamento, ative a opção de áudio: numa guia, o som da guia; em tela inteira ou janela, o som do sistema. No Mac, o som do sistema precisa do macOS 14.2 ou mais novo e da permissão do navegador em Ajustes do Sistema, Privacidade e Segurança, Gravação de Tela e Áudio do Sistema; depois de liberar, reinicie o navegador. Safari e Firefox não compartilham som.';

export function isDisplayCaptureSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  );
}

export function captureErrorMessage(error: unknown): string {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
      return 'Você cancelou ou não permitiu o compartilhamento.';
    case 'NotFoundError':
      return 'Nenhuma tela disponível para compartilhar.';
    case 'NotReadableError':
      return 'O sistema impediu a captura da tela.';
    default:
      return 'Não foi possível iniciar o compartilhamento.';
  }
}

export const CAPTURE_STUCK_MESSAGE =
  'A janela de compartilhamento não abriu ou travou? Clique em Cancelar e tente de novo. No Mac, confira se o navegador tem permissão em Ajustes do Sistema, Privacidade e Segurança, Gravação de Tela e Áudio do Sistema, e reinicie o navegador depois de liberar.';

interface DisplayCaptureHints {
  selfBrowserSurface: 'exclude';
  surfaceSwitching: 'include';
  // Whole screen: offer the computer's sound.
  systemAudio: 'include' | 'exclude';
  // A single window (a presentation app, for example): offer the computer's sound too.
  windowAudio: 'system' | 'exclude';
}

const video: MediaTrackConstraints = {
  frameRate: { ideal: CAPTURE_FRAME_RATE, max: CAPTURE_FRAME_RATE },
  width: { max: CAPTURE_MAX_WIDTH },
  height: { max: CAPTURE_MAX_HEIGHT },
};

// Presentation sound is often music or video: echo cancellation, noise suppression and gain
// control are made for voice and would distort it.
const audio: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
};

// Chromium offers the Mac's system sound from version 141 on (with macOS 14.2 or newer); older
// versions only get tab audio. If the macOS permission is missing the request may hang, and the
// host page then explains how to grant it.
const MAC_SYSTEM_AUDIO_MIN_CHROMIUM = 141;

export function offersSystemAudio(userAgent: string): boolean {
  if (!/Macintosh|Mac OS X/.test(userAgent)) return true;
  const chromium = Number(/Chrome\/(\d+)/.exec(userAgent)?.[1] ?? 0);
  return chromium >= MAC_SYSTEM_AUDIO_MIN_CHROMIUM;
}

// Errors thrown while the browser validates the options, before it shows its picker.
const OPTION_ERRORS = ['TypeError', 'NotSupportedError', 'OverconstrainedError'];

export async function startDisplayCapture(
  { audio: withAudio = true }: { audio?: boolean } = {},
  getDisplayMedia = (options: DisplayMediaStreamOptions) =>
    navigator.mediaDevices.getDisplayMedia(options),
): Promise<MediaStream> {
  const systemAudio =
    withAudio && typeof navigator !== 'undefined' && offersSystemAudio(navigator.userAgent);
  const options: DisplayMediaStreamOptions & DisplayCaptureHints = {
    video,
    audio: withAudio ? audio : false,
    selfBrowserSurface: 'exclude',
    surfaceSwitching: 'include',
    systemAudio: systemAudio ? 'include' : 'exclude',
    windowAudio: systemAudio ? 'system' : 'exclude',
  };
  let stream: MediaStream;
  try {
    stream = await getDisplayMedia(options);
  } catch (error) {
    // Some browsers reject the audio request or the capture hints outright instead of ignoring
    // them. Ask again with video only so the host can still share the screen.
    const name = error instanceof Error || error instanceof DOMException ? error.name : '';
    if (!OPTION_ERRORS.includes(name)) throw error;
    stream = await getDisplayMedia({ video, audio: false });
  }
  const [videoTrack] = stream.getVideoTracks();
  if (videoTrack) videoTrack.contentHint = 'detail';
  for (const track of stream.getAudioTracks()) {
    // Without the macOS permission the system sound track can arrive already ended.
    if (track.readyState === 'ended') stream.removeTrack(track);
    else track.contentHint = 'music';
  }
  return stream;
}
