import { execSync, spawn } from 'node:child_process';
import net from 'node:net';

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
