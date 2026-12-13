// `pnpm dev`: build the shared contracts, then run the API (APP_PORT, default 3000) and the web dev
// server (WEB_DEV_PORT, default 5173) together. Start the local database first with `pnpm db:up`.
// If either port is taken, the error names the variable (spec Edge Cases).
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';

const shell = process.platform === 'win32';
const webPort = Number(process.env.WEB_DEV_PORT ?? '5173');

const free = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.listen(port, () => server.close(() => resolve(true)));
  });

if (!(await free(webPort))) {
  console.error(`WEB_DEV_PORT ${webPort} is already in use. Set WEB_DEV_PORT to a free port.`);
  process.exit(1);
}

// Local mail and URL settings (spec 006): Mailpit from `pnpm db:up`, and the web dev server's origin,
// which the API's Origin check expects. A value already set in the environment wins.
process.env.SMTP_URL ??= `smtp://127.0.0.1:${process.env.DEV_SMTP_PORT ?? '51025'}`;
process.env.APP_URL ??= `http://localhost:${webPort}`;

const build = spawnSync('pnpm', ['build:contracts'], { stdio: 'inherit', shell });
if (build.status !== 0) process.exit(build.status ?? 1);

const children = [
  spawn('pnpm', ['--filter', '@app/api', 'dev'], { stdio: 'inherit', shell }),
  spawn('pnpm', ['--filter', '@app/web', 'dev'], { stdio: 'inherit', shell }),
];
let exiting = false;
const stopAll = (code) => {
  if (exiting) return;
  exiting = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  process.exitCode = code;
};
for (const child of children) child.on('exit', (code) => stopAll(code ?? 1));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stopAll(0));
