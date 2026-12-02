import type { BrowserContext } from '@playwright/test';

export async function installFakeDisplayMedia(
  context: BrowserContext,
  { audio = false }: { audio?: boolean } = {},
): Promise<void> {
  await context.addInitScript((withAudio: boolean) => {
    if (!navigator.mediaDevices) return;
    navigator.mediaDevices.getDisplayMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new DOMException('Canvas unavailable', 'NotReadableError');
      let frame = 0;
      const draw = () => {
        frame += 1;
        ctx.fillStyle = `hsl(${frame % 360} 70% 45%)`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ffffff';
        ctx.font = '64px sans-serif';
        ctx.fillText(`frame ${frame}`, 48, 120);
      };
      draw();
      setInterval(draw, 1000 / 30);
      const stream = canvas.captureStream(30);
      if (withAudio) {
        // A different tone on each side, like stereo presentation sound.
        const audioContext = new AudioContext();
        const merger = audioContext.createChannelMerger(2);
        const destination = audioContext.createMediaStreamDestination();
        destination.channelCount = 2;
        [440, 660].forEach((frequency, channel) => {
          const oscillator = audioContext.createOscillator();
          oscillator.frequency.value = frequency;
          oscillator.connect(merger, 0, channel);
          oscillator.start();
        });
        merger.connect(destination);
        const [track] = destination.stream.getAudioTracks();
        if (track) stream.addTrack(track);
      }
      return stream;
    };
  }, audio);
}
