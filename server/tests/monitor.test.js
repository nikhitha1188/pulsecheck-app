const request = require('supertest');
const axios = require('axios');
const app = require('../app');
const Monitor = require('../models/Monitor');
const Check = require('../models/Check');
const { pingMonitor, runPingCycle } = require('../jobs/pingJob');

jest.mock('axios');

async function registerUser(overrides = {}) {
  const payload = {
    name: 'Test User',
    email: 'user1@example.com',
    username: 'userone',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return res.body;
}

describe('Monitors, Ping Job, and Public Status API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('retains the compound Check index and expires checks after 30 days', () => {
    const indexes = Check.schema.indexes();

    expect(
      indexes.some(
        ([keys]) => keys.monitor === 1 && keys.checkedAt === -1
      )
    ).toBe(true);
    expect(
      indexes.some(
        ([keys, options]) => keys.checkedAt === 1 && options.expireAfterSeconds === 2592000
      )
    ).toBe(true);
  });

  it('filters check history by range, defaults to latest, and rejects invalid ranges', async () => {
    const { token } = await registerUser();
    const created = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Range Test', url: 'https://range.example.com' });
    const monitorId = created.body.monitor._id;
    const now = Date.now();

    await Check.insertMany([
      { monitor: monitorId, status: 'up', responseTime: 8, checkedAt: new Date(now - 8 * 86400000) },
      { monitor: monitorId, status: 'up', responseTime: 6, checkedAt: new Date(now - 6 * 86400000) },
      { monitor: monitorId, status: 'up', responseTime: 25, checkedAt: new Date(now - 25 * 3600000) },
      { monitor: monitorId, status: 'up', responseTime: 23, checkedAt: new Date(now - 23 * 3600000) },
      { monitor: monitorId, status: 'up', responseTime: 1, checkedAt: new Date(now - 3600000) },
    ]);

    const latestRes = await request(app)
      .get(`/api/monitors/${monitorId}/checks`)
      .set('Authorization', `Bearer ${token}`);
    expect(latestRes.status).toBe(200);
    expect(latestRes.body.checks.map((check) => check.responseTime)).toEqual([8, 6, 25, 23, 1]);

    const dayRes = await request(app)
      .get(`/api/monitors/${monitorId}/checks?range=24h`)
      .set('Authorization', `Bearer ${token}`);
    expect(dayRes.status).toBe(200);
    expect(dayRes.body.checks.map((check) => check.responseTime)).toEqual([23, 1]);

    const weekRes = await request(app)
      .get(`/api/monitors/${monitorId}/checks?range=7d`)
      .set('Authorization', `Bearer ${token}`);
    expect(weekRes.status).toBe(200);
    expect(weekRes.body.checks.map((check) => check.responseTime)).toEqual([6, 25, 23, 1]);

    const invalidRes = await request(app)
      .get(`/api/monitors/${monitorId}/checks?range=30d`)
      .set('Authorization', `Bearer ${token}`);
    expect(invalidRes.status).toBe(400);
  });

  it('caps ranged check history at 200 records in oldest-first order', async () => {
    const { token } = await registerUser();
    const created = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Capped Range', url: 'https://capped.example.com' });
    const monitorId = created.body.monitor._id;
    const now = Date.now();

    await Check.insertMany(
      Array.from({ length: 205 }, (_, index) => ({
        monitor: monitorId,
        status: 'up',
        responseTime: index + 1,
        checkedAt: new Date(now - index * 60000),
      }))
    );

    const res = await request(app)
      .get(`/api/monitors/${monitorId}/checks?range=24h`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.checks).toHaveLength(200);
    expect(res.body.checks[0].responseTime).toBe(200);
    expect(res.body.checks[199].responseTime).toBe(1);
  });

  it('creates, updates, pauses, and deletes a monitor with cascade check cleanup', async () => {
    const { token } = await registerUser();

    const createRes = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Example App', url: 'https://example.com' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.monitor.recentChecks).toEqual([]);
    expect(createRes.body.monitor.uptime24h).toBeNull();
    expect(createRes.body.monitor.avgResponseTime24h).toBeNull();
    expect(createRes.body.monitor.p95ResponseTime24h).toBeNull();
    expect(createRes.body.monitor.slowThresholdMs).toBe(1000);
    const monitorId = createRes.body.monitor._id;

    await Check.create({
      monitor: monitorId,
      status: 'up',
      statusCode: 200,
      responseTime: 120,
    });

    const pauseRes = await request(app)
      .put(`/api/monitors/${monitorId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false });

    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.monitor.isActive).toBe(false);

    const deleteRes = await request(app)
      .delete(`/api/monitors/${monitorId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
    expect(await Monitor.findById(monitorId)).toBeNull();
    expect(await Check.countDocuments({ monitor: monitorId })).toBe(0);
  });

  it('rejects invalid URLs and private/localhost URLs with 400', async () => {
    const { token } = await registerUser();

    const badFormat = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bad', url: 'not-a-url' });
    expect(badFormat.status).toBe(400);

    const ftpUrl = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'FTP', url: 'ftp://example.com' });
    expect(ftpUrl.status).toBe(400);

    const localhostUrl = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Local', url: 'http://127.0.0.1:5000' });
    expect(localhostUrl.status).toBe(400);
  });

  it.each(['::ffff:127.0.0.1', '::ffff:10.0.0.1'])(
    'rejects IPv4-mapped private host %s',
    async (host) => {
      const { token } = await registerUser();
      const res = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Mapped Private', url: `http://[${host}]` });

      expect(res.status).toBe(400);
    }
  );

  it('rejects duplicate normalized monitor URLs per user on create and update', async () => {
    const { token } = await registerUser();
    const first = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'First', url: 'https://example.com' });
    expect(first.status).toBe(201);

    const duplicateCreate = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Duplicate', url: 'https://EXAMPLE.com/' });
    expect(duplicateCreate.status).toBe(409);
    expect(duplicateCreate.body.message).toBe('You already monitor this URL');

    const second = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Second', url: 'https://other.example.com' });
    expect(second.status).toBe(201);

    const unchangedUrl = await request(app)
      .put(`/api/monitors/${first.body.monitor._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Renamed' });
    expect(unchangedUrl.status).toBe(200);

    const duplicateUpdate = await request(app)
      .put(`/api/monitors/${second.body.monitor._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ url: 'https://example.com/' });
    expect(duplicateUpdate.status).toBe(409);
    expect(duplicateUpdate.body.message).toBe('You already monitor this URL');
  });

  it('prevents editing or deleting another user monitor with 403', async () => {
    const owner = await registerUser({
      email: 'owner@example.com',
      username: 'owneruser',
    });
    const attacker = await registerUser({
      email: 'attacker@example.com',
      username: 'attackeruser',
    });

    const created = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Owner API', url: 'https://example.org' });

    const monitorId = created.body.monitor._id;

    const editAttempt = await request(app)
      .put(`/api/monitors/${monitorId}`)
      .set('Authorization', `Bearer ${attacker.token}`)
      .send({ name: 'Hacked' });
    expect(editAttempt.status).toBe(403);

    const deleteAttempt = await request(app)
      .delete(`/api/monitors/${monitorId}`)
      .set('Authorization', `Bearer ${attacker.token}`);
    expect(deleteAttempt.status).toBe(403);
  });

  it('returns recentChecks (last 40, oldest first), 24h metrics, and privacy-safe public status', async () => {
    const { token } = await registerUser({
      name: 'Nikhitha',
      email: 'nik@example.com',
      username: 'nikhitha',
    });

    const created = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Portfolio', url: 'https://example.com' });

    const emptyMonitor = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Fresh Service', url: 'https://fresh.example.com' });

    const monitorId = created.body.monitor._id;
    const now = Date.now();

    // Seed 45 checks in the last 24h (and 1 old check >24h ago) to test limit=40 and 24h window
    const checksToSeed = [];
    checksToSeed.push({
      monitor: monitorId,
      status: 'down',
      statusCode: 500,
      responseTime: 900,
      checkedAt: new Date(now - 30 * 60 * 60 * 1000),
    });

    for (let i = 0; i < 45; i += 1) {
      checksToSeed.push({
        monitor: monitorId,
        status: i === 44 ? 'down' : 'up',
        statusCode: i === 44 ? 503 : 200,
        responseTime: 100 + i,
        checkedAt: new Date(now - (45 - i) * 60 * 1000),
      });
    }

    await Check.insertMany(checksToSeed);
    await Monitor.findByIdAndUpdate(monitorId, {
      lastStatus: 'down',
      lastCheckedAt: new Date(now - 60 * 1000),
    });

    const listRes = await request(app)
      .get('/api/monitors')
      .set('Authorization', `Bearer ${token}`);

    expect(listRes.status).toBe(200);
    const portfolio = listRes.body.monitors.find((m) => m._id === monitorId);
    const fresh = listRes.body.monitors.find((m) => m._id === emptyMonitor.body.monitor._id);

    expect(portfolio.recentChecks).toHaveLength(40);
    // Oldest of the last 40 is index 5 (responseTime 105), newest is index 44 (responseTime 144)
    expect(portfolio.recentChecks[0].responseTime).toBe(105);
    expect(portfolio.recentChecks[39].responseTime).toBe(144);
    expect(portfolio.recentChecks[39].status).toBe('down');
    expect(Object.keys(portfolio.recentChecks[0]).sort()).toEqual([
      'checkedAt',
      'responseTime',
      'status',
    ]);
    // 44 up out of 45 checks in last 24h = 97.78%
    expect(portfolio.uptime24h).toBeCloseTo(97.78, 2);
    expect(portfolio.avgResponseTime24h).toBe(122);
    expect(portfolio.p95ResponseTime24h).toBe(142);

    expect(fresh.recentChecks).toEqual([]);
    expect(fresh.uptime24h).toBeNull();
    expect(fresh.avgResponseTime24h).toBeNull();
    expect(fresh.p95ResponseTime24h).toBeNull();

    const publicRes = await request(app).get('/api/status/nikhitha');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.username).toBe('nikhitha');
    expect(publicRes.body.email).toBeUndefined();

    const publicPortfolio = publicRes.body.monitors.find((m) => m.name === 'Portfolio');
    expect(Object.keys(publicPortfolio).sort()).toEqual([
      'lastCheckedAt',
      'lastStatus',
      'name',
      'recentChecks',
      'uptime24h',
    ]);
    expect(publicPortfolio.url).toBeUndefined();
    expect(publicPortfolio._id).toBeUndefined();
    expect(publicPortfolio.recentChecks).toHaveLength(40);
    expect(Object.keys(publicPortfolio.recentChecks[0]).sort()).toEqual(['checkedAt', 'status']);

    const missingRes = await request(app).get('/api/status/nobody_here');
    expect(missingRes.status).toBe(404);
  });

  it('records up and down checks safely in pingJob even on timeouts/network errors', async () => {
    const { token } = await registerUser();

    const upMonitorRes = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Healthy Site', url: 'https://healthy.example.com' });

    const downMonitorRes = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Broken Site', url: 'https://thisdoesnotexist12345.com' });

    const pausedMonitorRes = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Paused Site', url: 'https://paused.example.com' });

    await Monitor.findByIdAndUpdate(pausedMonitorRes.body.monitor._id, { isActive: false });

    axios.get.mockImplementation(async (url) => {
      if (url.includes('healthy')) {
        return { status: 200 };
      }
      const err = new Error('timeout of 10000ms exceeded');
      err.code = 'ECONNABORTED';
      throw err;
    });

    await runPingCycle();

    const upMonitor = await Monitor.findById(upMonitorRes.body.monitor._id);
    const downMonitor = await Monitor.findById(downMonitorRes.body.monitor._id);
    const pausedMonitor = await Monitor.findById(pausedMonitorRes.body.monitor._id);

    expect(upMonitor.lastStatus).toBe('up');
    expect(downMonitor.lastStatus).toBe('down');
    expect(pausedMonitor.lastStatus).toBe('pending');
    expect(axios.get).toHaveBeenCalledTimes(2);

    axios.get.mockResolvedValueOnce({ status: 502 });
    const check502 = await pingMonitor(upMonitor);
    expect(check502.status).toBe('down');
    expect(check502.statusCode).toBe(502);
  });

  it('marks slow 200 responses as degraded when exceeding slowThresholdMs', async () => {
    const { token } = await registerUser({
      email: 'slow@example.com',
      username: 'slowuser',
    });

    const res = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Slow API', url: 'https://slow.example.com', slowThresholdMs: 300 });

    expect(res.status).toBe(201);
    expect(res.body.monitor.slowThresholdMs).toBe(300);

    const monitor = await Monitor.findById(res.body.monitor._id);
    const perfSpy = jest.spyOn(performance, 'now');
    perfSpy.mockReturnValueOnce(1000).mockReturnValueOnce(1550);
    axios.get.mockResolvedValueOnce({ status: 200 });

    const check = await pingMonitor(monitor);
    perfSpy.mockRestore();

    expect(check.status).toBe('degraded');
    expect(check.responseTime).toBe(550);

    const updated = await Monitor.findById(monitor._id);
    expect(updated.lastStatus).toBe('degraded');
  });

  it('groups consecutive down checks into incidents and computes MTTR', async () => {
    const { token } = await registerUser({
      email: 'inc@example.com',
      username: 'incuser',
    });

    const res = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Payment API', url: 'https://pay.example.com' });

    const monitorId = res.body.monitor._id;
    const t0 = new Date('2026-12-11T10:00:00Z').getTime();

    await Check.insertMany([
      { monitor: monitorId, status: 'up', statusCode: 200, responseTime: 100, checkedAt: new Date(t0) },
      { monitor: monitorId, status: 'down', statusCode: 503, responseTime: 250, checkedAt: new Date(t0 + 60_000) },
      { monitor: monitorId, status: 'down', statusCode: 503, responseTime: 260, checkedAt: new Date(t0 + 120_000) },
      { monitor: monitorId, status: 'up', statusCode: 200, responseTime: 110, checkedAt: new Date(t0 + 180_000) },
      { monitor: monitorId, status: 'down', statusCode: 500, responseTime: 300, checkedAt: new Date(t0 + 240_000) },
    ]);

    const incRes = await request(app)
      .get(`/api/monitors/${monitorId}/incidents`)
      .set('Authorization', `Bearer ${token}`);

    expect(incRes.status).toBe(200);
    expect(incRes.body.totalIncidents).toBe(2);
    expect(incRes.body.mttrMs).toBe(120_000);
    expect(incRes.body.incidents[0].resolved).toBe(false);
    expect(incRes.body.incidents[0].failedChecks).toBe(1);
    expect(incRes.body.incidents[1].resolved).toBe(true);
    expect(incRes.body.incidents[1].failedChecks).toBe(2);
    expect(incRes.body.incidents[1].durationMs).toBe(120_000);
  });
});
