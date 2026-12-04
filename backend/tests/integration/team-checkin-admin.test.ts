import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { UserModel } from '../../src/models/platform.models.js';
import { clearTestDb, setupTestDb, teardownTestDb } from '../helpers/testDb.js';

const app = createApp();

async function createUserWithRole(
  name: string,
  email: string,
  role: 'student' | 'organizer' | 'admin'
) {
  const reg = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123',
    roleIntent: role === 'admin' ? 'student' : role,
  });
  await request(app)
    .post('/api/v1/auth/verify-email')
    .send({ token: reg.body.data.verificationToken });
  if (role === 'admin') {
    await UserModel.updateOne({ email }, { $set: { role: 'admin' } });
  }
  const login = await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'Password123',
  });
  return { token: login.body.data.accessToken as string, user: login.body.data.user };
}

describe('Team Delegation, Check-in & Admin Audit', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('enforces volunteer restrictions, check-in codes, and admin audit logs', async () => {
    const organizer = await createUserWithRole('Org Owner', 'org@campus.edu', 'organizer');
    const volunteerUser = await createUserWithRole('Rohan Vol', 'rohan@campus.edu', 'student');
    const student = await createUserWithRole('Aarav', 'aarav@campus.edu', 'student');
    const admin = await createUserWithRole('Platform Admin', 'admin@eventease.local', 'admin');

    await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        name: 'Design Guild',
        city: 'Pilot City',
        type: 'club',
        contactEmail: 'design@campus.edu',
      });

    // Workshop starting in 20 minutes (within 60-min check-in window)
    const start = new Date(Date.now() + 20 * 60_000).toISOString();
    const end = new Date(Date.now() + 140 * 60_000).toISOString();
    const wsRes = await request(app)
      .post('/api/v1/organizer/workshops')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        title: 'Figma Systems Sprint',
        category: 'Design & UX',
        startIso: start,
        endIso: end,
        venue: 'Studio A',
        capacity: 20,
      });
    const workshopId = wsRes.body.data.workshop.id;
    await request(app)
      .post(`/api/v1/organizer/workshops/${workshopId}/publish`)
      .set('Authorization', `Bearer ${organizer.token}`);

    // Invite volunteer & accept
    const inviteRes = await request(app)
      .post('/api/v1/organizer/team/invite')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        name: 'Rohan Vol',
        email: 'rohan@campus.edu',
        role: 'volunteer',
        assignedWorkshopIds: [workshopId],
      });
    expect(inviteRes.status).toBe(201);

    const acceptRes = await request(app)
      .post('/api/v1/team/accept-invite')
      .set('Authorization', `Bearer ${volunteerUser.token}`)
      .send({ token: inviteRes.body.data.member.inviteToken });
    expect(acceptRes.status).toBe(200);

    // Volunteer cannot export CSV (403)
    const exportDenied = await request(app)
      .get(`/api/v1/organizer/workshops/${workshopId}/registrations/export`)
      .set('Authorization', `Bearer ${volunteerUser.token}`);
    expect(exportDenied.status).toBe(403);

    // Student registers and volunteer checks them in
    const regRes = await request(app)
      .post(`/api/v1/workshops/${workshopId}/registrations`)
      .set('Authorization', `Bearer ${student.token}`)
      .send({});
    expect(regRes.status).toBe(201);
    const checkInCode = regRes.body.data.registration.checkInCode;

    const scan1 = await request(app)
      .post(`/api/v1/checkin/workshops/${workshopId}/scan`)
      .set('Authorization', `Bearer ${volunteerUser.token}`)
      .send({ code: checkInCode, method: 'code' });
    expect(scan1.status).toBe(200);
    expect(scan1.body.data.status).toBe('success');

    // Duplicate scan returns 'already'
    const scan2 = await request(app)
      .post(`/api/v1/checkin/workshops/${workshopId}/scan`)
      .set('Authorization', `Bearer ${volunteerUser.token}`)
      .send({ code: checkInCode, method: 'code' });
    expect(scan2.body.data.status).toBe('already');

    // Admin can view overview and immutable audit logs
    const adminOverview = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.data.kpis.weeklyConfirmedAttendances).toBe(1);

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.auditLogs.length).toBeGreaterThan(0);
  });
});
