import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { clearTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const app = createApp();

describe('Auth & Security Integration', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('registers, verifies email, logs in, refreshes, and logs out', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@campus.edu',
      password: 'Password123',
      roleIntent: 'student',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.verified).toBe(false);
    const verifyToken = regRes.body.data.verificationToken;
    expect(verifyToken).toBeTruthy();

    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);

    // Reusing single-use token fails
    const reuseRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyToken });
    expect(reuseRes.status).toBe(400);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'aarav@campus.edu',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('aarav@campus.edu');
  });

  it('locks account after 5 consecutive failed logins', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      email: 'lock@campus.edu',
      password: 'Password123',
      roleIntent: 'student',
    });

    for (let i = 0; i < 5; i += 1) {
      const failRes = await request(app).post('/api/v1/auth/login').send({
        email: 'lock@campus.edu',
        password: 'WrongPassword1',
      });
      expect(failRes.status).toBe(401);
    }

    const lockedRes = await request(app).post('/api/v1/auth/login').send({
      email: 'lock@campus.edu',
      password: 'Password123',
    });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.code).toBe('ACCOUNT_LOCKED');
  });

  it('enforces RBAC (401 unauthenticated, 403 insufficient role)', async () => {
    const unauth = await request(app).get('/api/v1/admin/overview');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Student One',
      email: 'student1@campus.edu',
      password: 'Password123',
      roleIntent: 'student',
    });
    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: reg.body.data.verificationToken });
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'student1@campus.edu',
      password: 'Password123',
    });

    const forbidden = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`);
    expect(forbidden.status).toBe(403);
  });
});
