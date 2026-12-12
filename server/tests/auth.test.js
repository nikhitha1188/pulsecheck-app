const request = require('supertest');
const app = require('../app');

describe('Auth API (/api/auth)', () => {
  const validUser = {
    name: 'Nikhitha',
    email: 'nikhitha@example.com',
    username: 'nikhitha',
    password: 'password123',
  };

  it('registers a new user and returns a JWT token', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).toMatchObject({
      name: 'Nikhitha',
      email: 'nikhitha@example.com',
      username: 'nikhitha',
    });
    expect(res.body.user.password).toBeUndefined();
  });

  it('returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'only@example.com',
    });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('message');
    expect(res.body.status).toBe(400);
  });

  it('rejects whitespace-only short passwords without trimming accepted passwords', async () => {
    const invalid = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, password: '      ' });
    expect(invalid.status).toBe(400);

    const password = '  valid1  ';
    const registered = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: 'spaces@example.com', username: 'spaceuser', password });
    expect(registered.status).toBe(201);

    const login = await request(app).post('/api/auth/login').send({
      email: 'spaces@example.com',
      password,
    });
    expect(login.status).toBe(200);
  });

  it('returns 409 on duplicate email or username', async () => {
    await request(app).post('/api/auth/register').send(validUser);

    const dupEmail = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, username: 'nikhitha2' });
    expect(dupEmail.status).toBe(409);

    const dupUsername = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: 'other@example.com' });
    expect(dupUsername.status).toBe(409);
  });

  it('logs in with valid credentials and rejects wrong password with 401', async () => {
    await request(app).post('/api/auth/register').send(validUser);

    const okRes = await request(app).post('/api/auth/login').send({
      email: validUser.email,
      password: validUser.password,
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeDefined();

    const badRes = await request(app).post('/api/auth/login').send({
      email: validUser.email,
      password: 'wrong-password',
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.status).toBe(401);
  });

  it('requires authentication on /api/auth/me', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send(validUser);
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`);

    expect(me.status).toBe(200);
    expect(me.body.user.username).toBe('nikhitha');
  });
});
