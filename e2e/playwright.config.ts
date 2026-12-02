import { defineConfig, devices } from '@playwright/test';
import { EXTERNAL_BASE_URL, LOCAL_API_PORT, LOCAL_WEB_PORT } from './support/target';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    trace: 'retain-on-failure',
    ignoreHTTPSErrors: Boolean(EXTERNAL_BASE_URL),
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: EXTERNAL_BASE_URL
    ? undefined
    : [
        {
          // Builds without wiping packages/shared/dist and into its own folder instead of
          // apps/api/dist, so a `pnpm dev` running at the same time keeps its API up.
          command:
            'pnpm --filter @app/shared exec tsup src/index.ts --format esm,cjs --dts' +
            ' && pnpm --filter @app/api exec tsc -p tsconfig.build.json --outDir node_modules/.e2e-dist' +
            ' && node apps/api/node_modules/.e2e-dist/main.js',
          cwd: '..',
          url: `http://localhost:${LOCAL_API_PORT}/api/health`,
          env: {
            NODE_ENV: 'test',
            PORT: String(LOCAL_API_PORT),
            MAX_VIEWERS_PER_ROOM: '2',
            ROOM_HOST_GRACE_MS: '3000',
            SWEEP_INTERVAL_MS: '500',
            // The suite creates more rooms per minute than one person would.
            ROOM_CREATE_LIMIT_PER_MINUTE: '100',
            ALLOWED_ORIGINS: `http://localhost:${LOCAL_WEB_PORT}`,
          },
          reuseExistingServer: false,
          timeout: 120_000,
        },
        {
          // Runs on its own port, so it may share the project with a `pnpm dev` already running.
          command: 'pnpm --filter @app/web exec vite --bypass-lock',
          cwd: '..',
          url: `http://localhost:${LOCAL_WEB_PORT}`,
          env: { WEB_PORT: String(LOCAL_WEB_PORT), API_PORT: String(LOCAL_API_PORT) },
          reuseExistingServer: false,
          timeout: 120_000,
        },
      ],
});
