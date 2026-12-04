import { spawn } from 'node:child_process';
const child = spawn(
  process.execPath,
  ['node_modules/@react-router/serve/dist/cli.js', './build/server/index.js'],
  {
    stdio: 'inherit',
    env: { ...process.env, HOST: '127.0.0.1', PORT: process.env.PORT ?? '3000' },
  },
);
child.on('exit', (code) => process.exit(code ?? 1));
