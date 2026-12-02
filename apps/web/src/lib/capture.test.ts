import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  captureErrorMessage,
  isDisplayCaptureSupported,
  offersSystemAudio,
  startDisplayCapture,
} from './capture';

const domError = (name: string) => new DOMException('message', name);

describe('captureErrorMessage', () => {
  it.each([
    ['NotAllowedError', 'Você cancelou ou não permitiu o compartilhamento.'],
    ['NotFoundError', 'Nenhuma tela disponível para compartilhar.'],
    ['NotReadableError', 'O sistema impediu a captura da tela.'],
    ['AbortError', 'Não foi possível iniciar o compartilhamento.'],
  ])('maps %s', (name, message) => {
    expect(captureErrorMessage(domError(name))).toBe(message);
  });

  it('maps unknown values to the generic message', () => {
    expect(captureErrorMessage('boom')).toBe('Não foi possível iniciar o compartilhamento.');
  });
});

describe('isDisplayCaptureSupported', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is false without getDisplayMedia', () => {
    vi.stubGlobal('navigator', { mediaDevices: {} });
    expect(isDisplayCaptureSupported()).toBe(false);
  });

  it('is true when getDisplayMedia exists', () => {
    vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia: () => undefined } });
    expect(isDisplayCaptureSupported()).toBe(true);
  });
});

describe('offersSystemAudio', () => {
  it.each([
    ['Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0', true],
    [
      'Mac with Chrome 141',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/141.0.0.0',
      true,
    ],
    [
      'Mac with Chrome 140',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0.0.0',
      false,
    ],
    [
      'Mac with Safari',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/19.0 Safari',
      false,
    ],
  ])('%s', (_name, userAgent, expected) => {
    expect(offersSystemAudio(userAgent)).toBe(expected);
  });
});

describe('startDisplayCapture', () => {
  const fakeTrack = (kind: string, readyState: MediaStreamTrackState = 'live') => ({
    kind,
    readyState,
    contentHint: '',
  });
  const fakeStream = (audioTracks: ReturnType<typeof fakeTrack>[] = []) => {
    const audio = [...audioTracks];
    const video = [fakeTrack('video')];
    return {
      getVideoTracks: () => video,
      getAudioTracks: () => [...audio],
      removeTrack: (track: ReturnType<typeof fakeTrack>) => audio.splice(audio.indexOf(track), 1),
    } as unknown as MediaStream;
  };
  const windowsAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/141.0.0.0';
  const macAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/141.0.0.0';
  const oldMacAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0.0.0';
  const capture = () =>
    vi.fn<(options: DisplayMediaStreamOptions) => Promise<MediaStream>>(async () => fakeStream());

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['Windows', windowsAgent],
    ['Mac', macAgent],
  ])('asks %s for tab and system audio, on screens and windows', async (_name, userAgent) => {
    vi.stubGlobal('navigator', { userAgent });
    const getDisplayMedia = capture();
    await startDisplayCapture({}, getDisplayMedia);
    expect(getDisplayMedia).toHaveBeenCalledTimes(1);
    expect(getDisplayMedia.mock.calls[0]?.[0]).toMatchObject({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      systemAudio: 'include',
      windowAudio: 'system',
    });
  });

  it('asks an older Mac browser for tab audio only', async () => {
    vi.stubGlobal('navigator', { userAgent: oldMacAgent });
    const getDisplayMedia = capture();
    await startDisplayCapture({}, getDisplayMedia);
    expect(getDisplayMedia.mock.calls[0]?.[0]).toMatchObject({
      audio: { echoCancellation: false },
      systemAudio: 'exclude',
      windowAudio: 'exclude',
    });
  });

  it('asks for screen only, without system audio, when sound is turned off', async () => {
    vi.stubGlobal('navigator', { userAgent: windowsAgent });
    const getDisplayMedia = capture();
    await startDisplayCapture({ audio: false }, getDisplayMedia);
    expect(getDisplayMedia.mock.calls[0]?.[0]).toMatchObject({
      audio: false,
      systemAudio: 'exclude',
      windowAudio: 'exclude',
    });
  });

  it('marks the sound as music and drops a sound track that already ended', async () => {
    vi.stubGlobal('navigator', { userAgent: macAgent });
    const live = fakeTrack('audio');
    const ended = fakeTrack('audio', 'ended');
    const stream = await startDisplayCapture({}, async () => fakeStream([live, ended]));
    expect(stream.getAudioTracks()).toEqual([live]);
    expect(live.contentHint).toBe('music');
    expect(stream.getVideoTracks()[0]?.contentHint).toBe('detail');
  });

  it('retries with video only when the browser rejects the options', async () => {
    const getDisplayMedia = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('audio not supported'))
      .mockResolvedValueOnce(fakeStream());
    await startDisplayCapture({}, getDisplayMedia);
    expect(getDisplayMedia).toHaveBeenCalledTimes(2);
    expect(getDisplayMedia.mock.calls[1]?.[0]).toMatchObject({ audio: false });
  });

  it('does not ask again when the user cancels', async () => {
    const getDisplayMedia = vi.fn().mockRejectedValue(domError('NotAllowedError'));
    await expect(startDisplayCapture({}, getDisplayMedia)).rejects.toThrow();
    expect(getDisplayMedia).toHaveBeenCalledTimes(1);
  });
});
