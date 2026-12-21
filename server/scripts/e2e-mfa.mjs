import { generateTotp } from '../src/domain/totp.js';

const BASE = process.env.E2E_BASE_URL || 'http://localhost:5000/api';
const EMAIL = 'sathishm@knadvisors.pro';
const PASSWORD = 'Manager@123';

class Session {
  constructor() {
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  applySetCookies(headers) {
    const list = headers.getSetCookie ? headers.getSetCookie() : [];
    for (const raw of list) {
      const [pair] = raw.split(';');
      const separator = pair.indexOf('=');
      if (separator < 0) continue;
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      if (!value) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, decodeURIComponent(value));
      }
    }
  }
}

async function call(session, path, { method = 'GET', body, skipCsrf = false } = {}) {
  const headers = {};
  if (session) {
    const cookie = session.cookieHeader();
    if (cookie) headers.cookie = cookie;
  }
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (session && !skipCsrf && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = session.cookies.get('csrf_token');
    if (csrf) headers['x-csrf-token'] = csrf;
  }

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (session) session.applySetCookies(response.headers);
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

let failures = 0;
function check(name, ok, detail = '') {
  if (ok) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function passwordLogin() {
  const session = new Session();
  const response = await call(session, '/auth/login', {
    method: 'POST',
    body: { email: EMAIL, password: PASSWORD },
    skipCsrf: true,
  });
  return { session, response };
}

async function verify(session, code) {
  return call(session, '/auth/mfa/verify', { method: 'POST', body: { code } });
}

async function main() {
  let secret = null;
  let current = null;
  let enabled = false;

  const initial = await passwordLogin();
  check(
    'baseline login succeeds without MFA',
    initial.response.status === 200 && Boolean(initial.response.data?.user),
    `${initial.response.status} ${JSON.stringify(initial.response.data)}`
  );
  check(
    'baseline account has MFA disabled',
    initial.response.data?.user?.mfaEnabled === false,
    JSON.stringify(initial.response.data?.user)
  );
  current = initial.session;

  try {
    const setup = await call(current, '/auth/mfa/setup', { method: 'POST' });
    secret = setup.data?.secret;
    check(
      'MFA setup returns secret and otpauth URL',
      setup.status === 200 && Boolean(secret) && String(setup.data?.otpauthUrl).startsWith('otpauth://totp/'),
      `${setup.status} ${JSON.stringify(setup.data)}`
    );

    const enable = await call(current, '/auth/mfa/enable', {
      method: 'POST',
      body: { code: generateTotp(secret) },
    });
    const recoveryCodes = enable.data?.recoveryCodes || [];
    check(
      'MFA enable returns 10 recovery codes',
      enable.status === 200 && recoveryCodes.length === 10,
      `${enable.status} count=${recoveryCodes.length}`
    );
    enabled = enable.status === 200;

    await call(current, '/auth/logout', { method: 'POST' });

    const challenged = await passwordLogin();
    check(
      'password login now requires MFA',
      challenged.response.status === 200 && challenged.response.data?.mfaRequired === true,
      `${challenged.response.status} ${JSON.stringify(challenged.response.data)}`
    );
    check(
      'MFA challenge does not issue a session cookie',
      !challenged.session.cookies.has('token') && challenged.session.cookies.has('mfa_token'),
      [...challenged.session.cookies.keys()].join(',')
    );

    const wrong = await verify(challenged.session, '000000');
    check('invalid authenticator code rejected', wrong.status === 401, `${wrong.status}`);

    const verified = await verify(challenged.session, generateTotp(secret));
    check(
      'valid authenticator code completes login',
      verified.status === 200 && verified.data?.user?.mfaEnabled === true,
      `${verified.status} ${JSON.stringify(verified.data)}`
    );
    current = challenged.session;

    const sessions = await call(current, '/auth/sessions');
    const currentSession = sessions.data?.sessions?.find((entry) => entry.current);
    check(
      'session list marks the current session',
      sessions.status === 200 && Boolean(currentSession) && sessions.data.sessions.length >= 1,
      `${sessions.status} count=${sessions.data?.sessions?.length}`
    );

    const otherChallenge = await passwordLogin();
    const otherAuth = await verify(otherChallenge.session, generateTotp(secret));
    check('second authenticated session established', otherAuth.status === 200, `${otherAuth.status}`);

    const listBefore = await call(current, '/auth/sessions');
    const otherSession = listBefore.data?.sessions?.find((entry) => !entry.current);
    const revokeOther = await call(current, `/auth/sessions/${otherSession?.id}`, { method: 'DELETE' });
    check(
      'revoking another session succeeds',
      revokeOther.status === 200 && revokeOther.data?.current === false,
      `${revokeOther.status} ${JSON.stringify(revokeOther.data)}`
    );
    const revokedMe = await call(otherChallenge.session, '/auth/me');
    check('revoked session is rejected', revokedMe.status === 401, `${revokedMe.status}`);

    const thirdChallenge = await passwordLogin();
    const thirdAuth = await verify(thirdChallenge.session, generateTotp(secret));
    check('third authenticated session established', thirdAuth.status === 200, `${thirdAuth.status}`);

    const revokeAll = await call(current, '/auth/sessions/revoke-all', { method: 'POST' });
    check(
      'revoke-all revokes other sessions',
      revokeAll.status === 200 && (revokeAll.data?.revoked || 0) >= 1,
      `${revokeAll.status} ${JSON.stringify(revokeAll.data)}`
    );
    const thirdMe = await call(thirdChallenge.session, '/auth/me');
    check('session removed by revoke-all is rejected', thirdMe.status === 401, `${thirdMe.status}`);
    const currentMe = await call(current, '/auth/me');
    check('current session survives revoke-all', currentMe.status === 200, `${currentMe.status}`);

    await call(current, '/auth/logout', { method: 'POST' });

    const recoveryChallenge = await passwordLogin();
    const recoveryLogin = await verify(recoveryChallenge.session, recoveryCodes[0]);
    check('recovery code completes login', recoveryLogin.status === 200, `${recoveryLogin.status}`);
    current = recoveryChallenge.session;

    await call(current, '/auth/logout', { method: 'POST' });

    const reusedChallenge = await passwordLogin();
    const reused = await verify(reusedChallenge.session, recoveryCodes[0]);
    check('used recovery code cannot be reused', reused.status === 401, `${reused.status}`);

    const cleanupChallenge = await passwordLogin();
    const cleanupAuth = await verify(cleanupChallenge.session, generateTotp(secret));
    check('authenticated session available for cleanup', cleanupAuth.status === 200, `${cleanupAuth.status}`);
    current = cleanupChallenge.session;
  } finally {
    // Teardown: leave the manager account without MFA so later suites and the
    // demo quick-fill login keep working. Re-authenticate if the session was
    // lost, then disable MFA with a fresh TOTP code.
    try {
      let session = current;
      const me = session ? await call(session, '/auth/me') : { status: 401 };
      if (me.status !== 200) {
        const challenge = await passwordLogin();
        if (challenge.response.data?.mfaRequired) {
          const authed = await verify(challenge.session, generateTotp(secret));
          session = authed.status === 200 ? challenge.session : null;
        } else if (challenge.response.status === 200) {
          session = challenge.session;
        } else {
          session = null;
        }
      }
      if (session && enabled && secret) {
        const disabled = await call(session, '/auth/mfa/disable', {
          method: 'POST',
          body: { password: PASSWORD, code: generateTotp(secret) },
        });
        if (disabled.status !== 200) {
          console.warn(`MFA teardown failed: ${disabled.status} ${JSON.stringify(disabled.data)}`);
        }
      }
    } catch (e) {
      console.warn(`MFA teardown error: ${e.message}`);
    }
  }

  console.log(failures === 0 ? 'E2E MFA: ALL PASSED' : `E2E MFA: ${failures} FAILED`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error('E2E MFA crashed:', error);
  process.exit(1);
});
