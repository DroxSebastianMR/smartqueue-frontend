import { spawn } from 'node:child_process';
import { existsSync, watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const backend = path.join(root, 'smartqueue-backend');
const frontend = path.join(root, 'smartqueue-frontend');
const dockerDirectory = [
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', 'DockerDesktop', 'resources', 'bin'),
  process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Docker', 'Docker', 'resources', 'bin'),
].find(directory => directory && existsSync(path.join(directory, 'docker.exe')));
const docker = dockerDirectory ? path.join(dockerDirectory, 'docker.exe') : 'docker';
const database = 'postgresql://smartqueue:local-experiment-only@127.0.0.1:55432/smartqueue_experiments';
const databaseEnv = {
  DATABASE_URL: database,
  DIRECT_URL: database,
  NODE_ENV: 'development',
  PORT: '3001',
  HOST: '127.0.0.1',
  FRONTEND_ORIGIN: 'http://localhost:5175,http://127.0.0.1:5175',
  AUTH_TOKEN_SECRET: 'local-experiment-only-not-for-production',
  CACHE_DRIVER: 'redis',
  REDIS_HOST: '127.0.0.1',
  REDIS_PORT: '56379',
  REDIS_KEY_PREFIX: 'smartqueue-experiment:',
  ML_SERVICE_URL: 'http://127.0.0.1:5001',
};
const children = new Set();
let watcher;
let pending;
let backendProcess;
let building = false;
let dirty = false;
let stopping = false;

function launch(command, args, cwd, overrides = {}) {
  const child = spawn(command, args, { cwd, env: { ...process.env, ...overrides }, stdio: 'inherit', windowsHide: true });
  children.add(child);
  child.once('close', () => children.delete(child));
  return child;
}

function run(command, args, cwd, overrides) {
  return new Promise((resolve, reject) => {
    const child = launch(command, args, cwd, overrides);
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(new Error(`${args.join(' ')} terminó con código ${code}`)));
  });
}

function compose(...args) {
  return run(docker, ['compose', '-f', 'compose.experiments.yml', ...args], root, {
    PATH: dockerDirectory ? dockerDirectory + path.delimiter + process.env.PATH : process.env.PATH,
    DIRECT_URL: 'postgresql://smartqueue:local-experiment-only@postgres:5432/smartqueue_experiments',
  });
}

async function rebuild() {
  if (building || stopping) return;
  building = true;
  try {
    do {
      dirty = false;
      await run(process.execPath, ['node_modules/@nestjs/cli/bin/nest.js', 'build'], backend);
      await run(process.execPath, ['node_modules/tsc-alias/dist/bin/index.js'], backend);
      if (stopping || dirty) continue;
      if (backendProcess && backendProcess.exitCode === null && backendProcess.signalCode === null) {
        const previous = backendProcess;
        await new Promise(resolve => { previous.once('close', resolve); previous.kill(); });
      }
      if (stopping) return;
      backendProcess = launch(process.execPath, ['dist/main.js'], backend, databaseEnv);
      backendProcess.once('error', error => console.error(error.message));
    } while (dirty && !stopping);
  } finally {
    building = false;
    if (dirty && !stopping) queueRebuild();
  }
}

function queueRebuild() {
  dirty = true;
  clearTimeout(pending);
  pending = setTimeout(() => void rebuild().catch(error => console.error(error.message)), 250);
}

function stop() {
  stopping = true;
  clearTimeout(pending);
  watcher?.close();
  for (const child of children) child.kill();
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);

try {
  const prisma = 'node_modules/prisma/build/index.js';
  await compose('up', '-d', '--wait', '--wait-timeout', '120', 'postgres', 'redis', 'ai');
  await run(process.execPath, [prisma, 'generate'], backend, databaseEnv);
  await run(process.execPath, [prisma, 'migrate', 'deploy'], backend, databaseEnv);
  await compose('stop', 'frontend', 'backend');
  await rebuild();
  if (!stopping) {
    watcher = watch(path.join(backend, 'src'), { recursive: true }, queueRebuild);
    const vite = launch(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5175', '--strictPort'], frontend, {
      API_PROXY_TARGET: 'http://127.0.0.1:3001',
      VITE_API_URL: '/api/v1',
    });
    vite.once('error', error => { console.error(error.message); stop(); process.exitCode = 1; });
    vite.once('exit', code => { if (!stopping) { stop(); process.exitCode = code || 1; } });
  }
} catch (error) {
  if (!stopping) { console.error(error.message); process.exitCode = 1; }
  stop();
}
