// T006: a fake `joist` CLI for the server's unit tests (spec 015). What it does comes from the
// environment, so each test chooses the result:
//   FAKE_STDOUT   text printed to standard output as is (default: nothing)
//   FAKE_EXIT     the exit status (default 0)
//   FAKE_PROGRESS progress lines for standard error, separated by "|", each printed as "• <line>"
//   FAKE_WAIT     "interrupt": wait until "interrupt" arrives on the IPC channel, then print
//                 FAKE_STDOUT and exit; the file named by FAKE_MARK records "interrupted"
//   FAKE_ARGS     a file to which the arguments and working folder are written as JSON
import { writeFileSync } from 'node:fs';

const env = process.env;
if (env.FAKE_ARGS) writeFileSync(env.FAKE_ARGS, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }));
for (const line of (env.FAKE_PROGRESS ?? '').split('|').filter(Boolean)) process.stderr.write(`• ${line}\n`);
process.stderr.write('a diagnostic line that is not progress\n');
const finish = () => {
  process.stdout.write(env.FAKE_STDOUT ?? '');
  process.exitCode = Number(env.FAKE_EXIT ?? 0);
};
if (env.FAKE_WAIT === 'interrupt') {
  const keep = setInterval(() => {}, 1000);
  process.on('message', (message) => {
    if (message !== 'interrupt') return;
    if (env.FAKE_MARK) writeFileSync(env.FAKE_MARK, 'interrupted');
    clearInterval(keep);
    finish();
    process.disconnect(); // a listened-to channel would keep the process alive
  });
} else finish();
