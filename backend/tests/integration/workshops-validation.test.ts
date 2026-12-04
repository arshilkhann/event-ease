import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { clearTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const app = createApp();

async function createVerifiedOrganizer() {
  const reg = await request(app).post('/api/v1/auth/register').send({
    name: 'Meera Coordinator',
    email: 'meera.ws@campus.edu',
    password: 'Password123',
    roleIntent: 'organizer',
  });
  await request(app)
    .post('/api/v1/auth/verify-email')
    .send({ token: reg.body.data.verificationToken });
  const login = await request(app).post('/api/v1/auth/login').send({
    email: 'meera.ws@campus.edu',
    password: 'Password123',
  });
  const token = login.body.data.accessToken as string;

  await request(app)
    .post('/api/v1/organizations')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Cloud Guild',
      city: 'Pilot City',
      type: 'club',
      contactEmail: 'cloud@campus.edu',
    });

  return token;
}

describe('Workshops Lifecycle, Validation & Discovery', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('validates input, enforces optimistic concurrency, and filters public discovery', async () => {
    const token = await createVerifiedOrganizer();

    // Validation failure returns consistent VALIDATION_ERROR shape
    const badRes = await request(app)
      .post('/api/v1/organizer/workshops')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Hi',
        category: 'AI & Data',
        startIso: new Date(Date.now() + 3600_000).toISOString(),
        endIso: new Date(Date.now() + 1800_000).toISOString(),
        venue: 'Room 1',
        capacity: 10,
      });
    expect(badRes.status).toBe(400);
    expect(badRes.body.success).toBe(false);
    expect(badRes.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(badRes.body.errors)).toBe(true);

    // Create Draft
    const start = new Date(Date.now() + 48 * 3600_000).toISOString();
    const end = new Date(Date.now() + 50 * 3600_000).toISOString();
    const createRes = await request(app)
      .post('/api/v1/organizer/workshops')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Kubernetes Fundamentals',
        description: 'Deep dive into pods and services',
        category: 'Systems & Cloud',
        startIso: start,
        endIso: end,
        venue: 'Auditorium B',
        capacity: 40,
      });
    expect(createRes.status).toBe(201);
    const ws = createRes.body.data.workshop;

    // Draft is hidden from public (404) but visible to organizer (200)
    const publicDraft = await request(app).get(`/api/v1/workshops/${ws.id}`);
    expect(publicDraft.status).toBe(404);

    const orgDraft = await request(app)
      .get(`/api/v1/organizer/workshops/${ws.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(orgDraft.status).toBe(200);
    expect(orgDraft.body.data.workshop.status).toBe('Draft');

    // Optimistic concurrency: update v1 -> v2, then stale v1 fails with 409 STALE_VERSION
    const up1 = await request(app)
      .patch(`/api/v1/organizer/workshops/${ws.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ version: 1, venue: 'Main Hall' });
    expect(up1.status).toBe(200);
    expect(up1.body.data.workshop.version).toBe(2);

    const stale = await request(app)
      .patch(`/api/v1/organizer/workshops/${ws.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ version: 1, venue: 'Old Hall' });
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('STALE_VERSION');

    // Publish and search in public discovery
    const pub = await request(app)
      .post(`/api/v1/organizer/workshops/${ws.id}/publish`)
      .set('Authorization', `Bearer ${token}`);
    expect(pub.status).toBe(200);

    const listRes = await request(app).get('/api/v1/workshops?q=Kubernetes&category=Systems+%26+Cloud');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.workshops).toHaveLength(1);
    expect(listRes.body.data.workshops[0].seatsRemaining).toBe(40);
  });
});
