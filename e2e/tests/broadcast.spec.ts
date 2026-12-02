import { expect, test } from '@playwright/test';
import {
  closeContexts,
  expectVideoPlaying,
  openHostRoom,
  openViewer,
  trackPeerConnections,
  url,
  WAITING,
} from '../support/helpers';

test.afterEach(closeContexts);

test('1. viewer who joins before the broadcast receives the video', async ({ browser }) => {
  const { host, link } = await openHostRoom(browser);
  const viewer = await openViewer(browser, link);
  await expect(viewer.getByText(WAITING)).toBeVisible();
  await expect(host.getByLabel('1 espectador', { exact: true })).toBeVisible();

  await host.getByRole('button', { name: 'Compartilhar tela' }).click();
  await expect(host.getByText('Ao vivo')).toBeVisible();
  await expectVideoPlaying(viewer);
  await expect(host.getByLabel('1 espectador', { exact: true })).toBeVisible();
  await expect(viewer.getByText('Esta transmissão está sem áudio.')).toBeVisible();
});

test('2. viewer who joins during the broadcast receives the video', async ({ browser }) => {
  const { host, link } = await openHostRoom(browser);
  const first = await openViewer(browser, link);
  await host.getByRole('button', { name: 'Compartilhar tela' }).click();
  await expectVideoPlaying(first);

  const second = await openViewer(browser, link);
  await expectVideoPlaying(second);
  await expect(host.getByLabel('2 espectadores', { exact: true })).toBeVisible();
  await expect(second.getByLabel('2 espectadores', { exact: true })).toBeVisible();
  await expect(second.getByText('você', { exact: true })).toBeVisible();
});

test('3. a third viewer sees that the room is full', async ({ browser }) => {
  const { host, link } = await openHostRoom(browser);
  await openViewer(browser, link);
  await openViewer(browser, link);
  await expect(host.getByLabel('2 espectadores', { exact: true })).toBeVisible();
  const third = await openViewer(browser, link);
  await expect(third.getByText('A sala está cheia. Tente novamente mais tarde.')).toBeVisible();
});

test('4. missing or malformed rooms show the not found message', async ({ browser }) => {
  const missing = await openViewer(browser, url('/r/aaaaaaaaaaaa'));
  await expect(missing.getByText('Sala não encontrada ou já encerrada.')).toBeVisible();
  const malformed = await openViewer(browser, url('/r/nao-existe'));
  await expect(malformed.getByText('Sala não encontrada ou já encerrada.')).toBeVisible();
});

test('5. stopping and sharing again brings the video back', async ({ browser }) => {
  const { host, link } = await openHostRoom(browser);
  const viewer = await openViewer(browser, link);
  await host.getByRole('button', { name: 'Compartilhar tela' }).click();
  await expectVideoPlaying(viewer);

  await host.getByRole('button', { name: 'Parar transmissão' }).click();
  await expect(viewer.getByText(WAITING)).toBeVisible();
  await expect(viewer.getByTestId('remote-video')).toHaveCount(0);

  await host.getByRole('button', { name: 'Compartilhar novamente' }).click();
  await expect(host.getByText('Ao vivo')).toBeVisible();
  await expectVideoPlaying(viewer);
});

test('6. ending the room tells viewers the host ended it', async ({ browser }) => {
  const { host, link } = await openHostRoom(browser);
  const viewer = await openViewer(browser, link);
  await host.getByRole('button', { name: 'Compartilhar tela' }).click();
  await expectVideoPlaying(viewer);

  await host.getByRole('button', { name: 'Encerrar sala' }).click();
  await expect(viewer.getByText('A transmissão foi encerrada pelo anfitrião.')).toBeVisible();
  await expect(viewer.getByTestId('remote-video')).toHaveCount(0);
});

test('14. the presentation sound reaches the viewer in stereo', async ({ browser }) => {
  const { host, link } = await openHostRoom(browser, trackPeerConnections, { audio: true });
  const viewer = await openViewer(browser, link);
  await host.getByRole('button', { name: 'Compartilhar tela' }).click();
  await expectVideoPlaying(viewer);
  await expect(viewer.getByRole('button', { name: 'Ativar som' })).toBeVisible();
  await expect(host.getByText('O som não foi compartilhado.', { exact: false })).toBeHidden();

  const audio = () =>
    host.evaluate(async () => {
      const [pc] = (window as unknown as { peerConnections: RTCPeerConnection[] }).peerConnections;
      const stats = [...(await pc!.getStats()).values()];
      const outbound = stats.find((s) => s.type === 'outbound-rtp' && s.kind === 'audio');
      const codec = stats.find((s) => s.id === outbound?.codecId);
      return { bytesSent: outbound?.bytesSent ?? 0, codec: codec?.sdpFmtpLine ?? '' };
    });
  await expect.poll(async () => (await audio()).bytesSent, { timeout: 10_000 }).toBeGreaterThan(0);
  const { codec } = await audio();
  expect(codec).toContain('stereo=1');
  expect(codec).toContain('maxaveragebitrate=96000');
});
