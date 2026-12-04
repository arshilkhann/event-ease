import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { runOfferExpiryCascadeJob } from '../../src/jobs/worker.jobs.js';
import { RegistrationModel } from '../../src/models/tenant.models.js';
import { clearTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const app = createApp();

async function createVerifiedUser(name: string, email: string, roleIntent: 'student' | 'organizer') {
  const reg = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123',
    roleIntent,
  });
  await request(app)
    .post('/api/v1/auth/verify-email')
    .send({ token: reg.body.data.verificationToken });
  const login = await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'Password123',
  });
  return { token: login.body.data.accessToken as string, user: login.body.data.user };
}

describe('Registration Concurrency & Waitlist Cascade', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('prevents overbooking under concurrent requests and cascades waitlist offers', async () => {
    const organizer = await createVerifiedUser('Meera', 'meera@club.edu', 'organizer');

    await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        name: 'Robotics Club',
        city: 'Pilot City',
        type: 'club',
        contactEmail: 'robotics@club.edu',
      });

    const start = new Date(Date.now() + 48 * 3600_000).toISOString();
    const end = new Date(Date.now() + 50 * 3600_000).toISOString();

    const wsRes = await request(app)
      .post('/api/v1/organizer/workshops')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        title: 'Embedded Rust Workshop',
        description: 'Hands-on ESP32 Rust',
        category: 'Hardware & IoT',
        eligibility: 'Open to All',
        mode: 'In-person',
        startIso: start,
        endIso: end,
        venue: 'Lab 204',
        capacity: 5,
        waitlistEnabled: true,
      });
    expect(wsRes.status).toBe(201);
    const workshopId = wsRes.body.data.workshop.id;

    const pubRes = await request(app)
      .post(`/api/v1/organizer/workshops/${workshopId}/publish`)
      .set('Authorization', `Bearer ${organizer.token}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.workshop.status).toBe('Published');

    // Create 10 students and fire 10 concurrent registration requests for 5 seats
    const students = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        createVerifiedUser(`Student ${i}`, `s${i}@campus.edu`, 'student')
      )
    );

    const results = await Promise.all(
      students.map((s) =>
        request(app)
          .post(`/api/v1/workshops/${workshopId}/registrations`)
          .set('Authorization', `Bearer ${s.token}`)
          .send({})
      )
    );

    const confirmed = results.filter((r) => r.status === 201);
    const full = results.filter((r) => r.status === 409 && r.body.code === 'WORKSHOP_FULL');
    expect(confirmed).toHaveLength(5);
    expect(full).toHaveLength(5);

    // Idempotent retry for an already-confirmed student returns 200 and same registration
    const firstConfirmedIdx = results.findIndex((r) => r.status === 201);
    const retryRes = await request(app)
      .post(`/api/v1/workshops/${workshopId}/registrations`)
      .set('Authorization', `Bearer ${students[firstConfirmedIdx].token}`)
      .send({});
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.idempotent).toBe(true);

    // Two full students join the waitlist
    const fullIndices = results
      .map((r, idx) => (r.status === 409 ? idx : -1))
      .filter((idx) => idx !== -1);
    const wl1 = await request(app)
      .post(`/api/v1/workshops/${workshopId}/waitlist`)
      .set('Authorization', `Bearer ${students[fullIndices[0]].token}`);
    expect(wl1.status).toBe(201);
    expect(wl1.body.data.registration.waitlistPosition).toBe(1);

    const wl2 = await request(app)
      .post(`/api/v1/workshops/${workshopId}/waitlist`)
      .set('Authorization', `Bearer ${students[fullIndices[1]].token}`);
    expect(wl2.status).toBe(201);
    expect(wl2.body.data.registration.waitlistPosition).toBe(2);

    // Confirmed student cancels -> first waitlisted user gets Offered
    const regToCancel = confirmed[0].body.data.registration.id;
    const cancelRes = await request(app)
      .post(`/api/v1/registrations/${regToCancel}/cancel`)
      .set('Authorization', `Bearer ${students[firstConfirmedIdx].token}`);
    expect(cancelRes.status).toBe(200);

    const offeredReg = await RegistrationModel.findById(wl1.body.data.registration.id);
    expect(offeredReg?.status).toBe('Offered');

    // Simulate offer expiry -> cascades to second waitlisted user
    await RegistrationModel.updateOne(
      { _id: wl1.body.data.registration.id },
      { $set: { offerExpiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredCount = await runOfferExpiryCascadeJob(new Date());
    expect(expiredCount).toBe(1);

    const wl1After = await RegistrationModel.findById(wl1.body.data.registration.id);
    const wl2After = await RegistrationModel.findById(wl2.body.data.registration.id);
    expect(wl1After?.status).toBe('Expired');
    expect(wl2After?.status).toBe('Offered');
  });
});
