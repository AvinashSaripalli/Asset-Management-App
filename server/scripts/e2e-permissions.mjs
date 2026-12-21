import { PERMISSIONS } from '../src/domain/permissions.js';

const BASE = process.env.E2E_BASE_URL || 'http://localhost:5000/api';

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

async function call(session, path, { method = 'GET', body, skipCsrf = false, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  if (session) {
    const cookie = session.cookieHeader();
    if (cookie) requestHeaders.cookie = cookie;
  }
  if (body !== undefined) requestHeaders['content-type'] = 'application/json';
  if (session && !skipCsrf && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = session.cookies.get('csrf_token');
    if (csrf) requestHeaders['x-csrf-token'] = csrf;
  }

  try {
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers: requestHeaders,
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
  } catch (error) {
    return { status: 0, data: null, error: error.message };
  }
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

async function login(email, password) {
  const session = new Session();
  const response = await call(session, '/auth/login', {
    method: 'POST',
    body: { email, password },
    skipCsrf: true,
  });
  check(
    `login ${email}`,
    response.status === 200 && Boolean(response.data?.user),
    `${response.status} ${JSON.stringify(response.data)}`
  );
  return { session, user: response.data?.user, status: response.status };
}

const READ_ENDPOINTS = [
  { path: '/dashboard', label: 'dashboard' },
  { path: '/assets?limit=5', label: 'assets' },
  { path: '/categories', label: 'categories' },
  { path: '/locations', label: 'locations' },
  { path: '/users', label: 'users' },
  { path: '/audit-logs', label: 'audit-logs' },
  { path: '/reports/register', label: 'reports' },
  { path: '/floor-audits/locations', label: 'floor-audits' },
];

const ROLE_MATRIX = [
  {
    email: 'avinashs@knadvisors.pro',
    password: 'Admin@123',
    allow: READ_ENDPOINTS.map((endpoint) => endpoint.path),
    deny: [],
  },
  {
    email: 'itsupport@knadvisors.pro',
    password: 'It@12345',
    allow: READ_ENDPOINTS.map((endpoint) => endpoint.path),
    deny: [],
  },
  {
    email: 'avinashsaripalli2000@gmail.com',
    password: 'Hr@12345',
    allow: ['/dashboard', '/assets?limit=5', '/categories', '/locations', '/users', '/reports/register'],
    deny: ['/audit-logs', '/floor-audits/locations'],
  },
  {
    email: 'princeavinash2000@gmail.com',
    password: 'Finance@123',
    allow: ['/dashboard', '/assets?limit=5', '/categories', '/locations', '/audit-logs', '/reports/register'],
    deny: ['/users', '/floor-audits/locations'],
  },
  {
    email: 'sathishm@knadvisors.pro',
    password: 'Manager@123',
    allow: READ_ENDPOINTS.map((endpoint) => endpoint.path),
    deny: [],
  },
];

async function main() {
  const anonymous = new Session();
  const anonymousAssets = await call(anonymous, '/assets');
  check('anonymous assets denied', anonymousAssets.status === 401, `${anonymousAssets.status}`);

  const sessions = {};
  for (const role of ROLE_MATRIX) {
    const { session, user } = await login(role.email, role.password);
    sessions[role.email] = { session, user, role };
  }

  const admin = sessions['avinashs@knadvisors.pro'];
  const finance = sessions['princeavinash2000@gmail.com'];
  const hr = sessions['avinashsaripalli2000@gmail.com'];
  const it = sessions['itsupport@knadvisors.pro'];

  for (const role of ROLE_MATRIX) {
    const { session } = sessions[role.email];
    for (const path of role.allow) {
      const response = await call(session, path);
      check(`${role.email} allows ${path}`, response.status === 200, `${response.status} ${JSON.stringify(response.data)}`);
    }
    for (const path of role.deny) {
      const response = await call(session, path);
      check(`${role.email} denies ${path}`, response.status === 403, `${response.status} ${JSON.stringify(response.data)}`);
    }
  }

  check(
    'admin receives full permission set',
    (admin.user?.permissions?.length || 0) === Object.values(PERMISSIONS).length,
    `received ${admin.user?.permissions?.length}`
  );
  check(
    'finance lacks people:read',
    !finance.user?.permissions?.includes('people:read'),
    JSON.stringify(finance.user?.permissions)
  );
  check(
    'hr can manage people',
    hr.user?.permissions?.includes('people:manage'),
    JSON.stringify(hr.user?.permissions)
  );
  check(
    'it can read reports and manage people',
    it.user?.permissions?.includes('report:read') && it.user?.permissions?.includes('people:manage'),
    JSON.stringify(it.user?.permissions)
  );

  const orgs = await call(admin.session, '/organizations');
  const clientOrg = orgs.data?.organizations?.find((org) => !org.isInternal);
  check('msp organization list visible', orgs.status === 200 && Boolean(clientOrg), `${orgs.status}`);

  if (clientOrg) {
    const clientAssets = await call(admin.session, '/assets?limit=50', {
      headers: { 'x-organization-id': clientOrg.id },
    });
    const items = clientAssets.data?.items || [];
    check(
      'msp cross-org isolation',
      clientAssets.status === 200 &&
        items.length > 0 &&
        items.every((asset) => asset.organizationId === clientOrg.id),
      `${clientAssets.status} items=${items.length}`
    );

    const bogusOrg = await call(admin.session, '/assets', {
      headers: { 'x-organization-id': '00000000-0000-0000-0000-000000000000' },
    });
    check('msp unknown organization rejected', bogusOrg.status === 404, `${bogusOrg.status}`);

    const hrWithClientHeader = await call(hr.session, '/assets?limit=50', {
      headers: { 'x-organization-id': clientOrg.id },
    });
    const hrItems = hrWithClientHeader.data?.items || [];
    check(
      'non-msp organization header is ignored',
      hrWithClientHeader.status === 200 &&
        hrItems.length > 0 &&
        hrItems.every((asset) => asset.organizationId === hr.user.organizationId),
      `${hrWithClientHeader.status} items=${hrItems.length}`
    );
  }

  const ownAssets = await call(admin.session, '/assets?limit=50');
  const ownItems = ownAssets.data?.items || [];
  check(
    'own-organization assets are scoped',
    ownAssets.status === 200 &&
      ownItems.length > 0 &&
      ownItems.every((asset) => asset.organizationId === admin.user.organizationId),
    `${ownAssets.status} items=${ownItems.length}`
  );

  const noCsrf = await call(admin.session, '/categories', {
    method: 'POST',
    body: { name: 'E2E Category', code: `E2E${Date.now().toString().slice(-6)}` },
    skipCsrf: true,
  });
  check('mutation without csrf rejected', noCsrf.status === 403, `${noCsrf.status}`);

  const categoryCode = `E2E${Date.now().toString().slice(-6)}`;
  const adminCreate = await call(admin.session, '/categories', {
    method: 'POST',
    body: { name: 'E2E Category', code: categoryCode },
  });
  check('admin can create category with csrf', adminCreate.status === 201, `${adminCreate.status} ${JSON.stringify(adminCreate.data)}`);

  const financeCreate = await call(finance.session, '/categories', {
    method: 'POST',
    body: { name: 'E2E Finance Category', code: `EF${Date.now().toString().slice(-6)}` },
  });
  check('finance mutation denied by permission', financeCreate.status === 403, `${financeCreate.status}`);

  const selfClearance = await call(admin.session, `/users/${admin.user.id}/exit-clearance`, {
    method: 'POST',
    body: { reclaimAll: false },
  });
  check('segregation blocks self exit-clearance', selfClearance.status === 403, `${selfClearance.status}`);

  console.log(failures === 0 ? 'E2E permissions: ALL PASSED' : `E2E permissions: ${failures} FAILED`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error('E2E permissions crashed:', error);
  process.exit(1);
});
