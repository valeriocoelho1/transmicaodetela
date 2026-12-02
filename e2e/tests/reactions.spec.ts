import { expect, test } from '@playwright/test';
import { closeContexts, expectVideoPlaying, openHostRoom, openViewer } from '../support/helpers';

test.afterEach(closeContexts);

test('15. a viewer reaction rises over the video for the host and every viewer', async ({
  browser,
}) => {
  const { host, link } = await openHostRoom(browser);
  await host.getByRole('button', { name: 'Compartilhar tela' }).click();
  const first = await openViewer(browser, link);
  const second = await openViewer(browser, link);
  await expectVideoPlaying(first);
  await expectVideoPlaying(second);

  await first.getByRole('button', { name: 'Abrir reações' }).click();
  await first.getByRole('button', { name: 'Reagir com coração' }).click();

  const pages = [first, second, host];
  await Promise.all(
    pages.map((page) => expect(page.locator('[data-reaction="heart"]')).toHaveCount(1)),
  );
  // Each reaction leaves the screen by itself after its animation.
  await Promise.all(
    pages.map((page) =>
      expect(page.locator('[data-reaction="heart"]')).toHaveCount(0, { timeout: 6_000 }),
    ),
  );
});

test('16. the viewer sees the host in the people panel instead of the top bar', async ({
  browser,
}) => {
  const { host, link } = await openHostRoom(browser);
  const hostName = (await host.locator('.room-bar .profile__name').first().textContent())?.trim();
  const viewer = await openViewer(browser, link);

  const hostRow = viewer.getByTestId('room-host');
  await expect(viewer.getByRole('heading', { name: 'Anfitrião' })).toBeVisible();
  await expect(hostRow.locator('.avatar')).toBeVisible();
  if (hostName) await expect(hostRow).toContainText(hostName);
  await expect(viewer.locator('.room-bar')).not.toContainText('Transmissão');
});
