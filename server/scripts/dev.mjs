import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import net from 'node:net';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '..', '.env') });

const port = Number(process.env.PORT || 5000);

function pidsOnPort(portNum) {
  if (process.platform === 'win32') {
    try {
      const out = execSync(`netstat -ano -p tcp`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const pids = new Set();
      for (const line of out.split(/\r?\n/)) {
        const m = line.trim().match(/^TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)$/i);
        if (m && Number(m[1]) === portNum && Number(m[2]) !== process.pid) pids.add(Number(m[2]));
      }
      return [...pids];
    } catch {
      return [];
    }
  }
  try {
    const out = execSync(`lsof -ti tcp:${portNum} -sTCP:LISTEN`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split(/\s+/).map(Number).filter((n) => n && n !== process.pid);
  } catch {
    return [];
  }
}

function killPid(pid) {
  try {
    if (process.platform === 'win32') execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
    else process.kill(pid, 'SIGTERM');
  } catch {
    // already gone
  }
}

async function ensurePortFree(portNum) {
  const pids = pidsOnPort(portNum);
  for (const pid of pids) {
    console.log(`[dev] Port ${portNum} in use by PID ${pid}; stopping it...`);
    killPid(pid);
  }
  if (pids.length === 0) return;

  // wait until released
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const free = await new Promise((resolve) => {
      const tester = net.createServer();
      tester.once('error', () => resolve(false));
      tester.once('listening', () => tester.close(() => resolve(true)));
      tester.listen(portNum);
    });
    if (free) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Port ${portNum} is still in use. Stop the process using it and retry.`);
}

function databaseTarget() {
  const url = process.env.APP_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return { host: parsed.hostname, port: Number(parsed.port || 5432) };
  } catch {
    return null;
  }
}

function isLocalHost(host) {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
}

function canConnect(host, portNum) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port: portNum });
    const finish = (ok) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(1000);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

function findLocalPostgres() {
  const ctl = process.env.PG_CTL_PATH;
  const dataDir = process.env.PG_DATA_DIR || process.env.PGDATA;
  if (ctl && dataDir && existsSync(ctl) && existsSync(dataDir)) {
    return { ctl, dataDir };
  }

  const roots = [
    'D:\\pgsql',
    'C:\\Program Files\\PostgreSQL\\17',
    'C:\\Program Files\\PostgreSQL\\16',
    'C:\\Program Files\\PostgreSQL\\15',
  ];
  for (const root of roots) {
    const candidateCtl = path.join(root, 'bin', process.platform === 'win32' ? 'pg_ctl.exe' : 'pg_ctl');
    const candidateData = path.join(root, 'data');
    if (existsSync(candidateCtl) && existsSync(candidateData)) {
      return { ctl: candidateCtl, dataDir: candidateData };
    }
  }
  return null;
}

async function ensureDatabase() {
  const target = databaseTarget();
  if (!target || !isLocalHost(target.host)) return;

  if (await canConnect(target.host, target.port)) return;

  const pg = findLocalPostgres();
  if (!pg) {
    console.warn('[dev] Database is not reachable and no local PostgreSQL install was found.');
    console.warn('[dev] Start PostgreSQL, or set PG_CTL_PATH and PG_DATA_DIR in server/.env, then retry.');
    return;
  }

  console.log(`[dev] Database on ${target.host}:${target.port} is down; starting PostgreSQL...`);
  try {
    const logFile = path.join(pg.dataDir, '..', 'postgres.log');
    const starter = spawn(pg.ctl, ['-D', pg.dataDir, '-l', logFile, 'start'], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    starter.on('error', () => {});
    starter.unref();
  } catch {
    // fall through to readiness polling
  }

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (await canConnect(target.host, target.port)) {
      console.log('[dev] PostgreSQL is ready.');
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  console.warn('[dev] PostgreSQL did not become ready in time. The API will start, but database requests will fail until it is up.');
}

await ensureDatabase();
await ensurePortFree(port);

const child = spawn('npx nodemon src/server.js', {
  stdio: 'inherit',
  env: process.env,
  shell: true,
});

const forward = (signal) => {
  try {
    if (!child.killed) child.kill(signal);
  } catch {
    // ignore
  }
};
process.on('SIGINT', () => forward('SIGINT'));
process.on('SIGTERM', () => forward('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 0));
