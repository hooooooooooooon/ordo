import { spawn } from 'node:child_process';
const child = spawn(
  process.execPath,
  ['node_modules/@react-router/serve/dist/cli.js', './build/server/index.js'],
  {
    stdio: 'inherit',
    env: { ...process.env, HOST: '127.0.0.1', PORT: process.env.PORT ?? '3000' },
  },
);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code) => process.exit(code ?? 0));
