import { DEFAULT_SETTINGS } from '@orbit/contracts';
import {
  createTestApp,
  ORIGIN,
  prisma,
  resetDatabase,
  signUp,
  type TestApp,
} from './helpers/app.js';

describe('profile and settings', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await resetDatabase();
  });

  it('returns the signed-in user with default settings and no timezone yet', async () => {
    const user = await signUp(t, { name: 'Ada' });
    const response = await t.http().get('/api/v1/me').set('Cookie', user.cookie).expect(200);
    expect(response.body.user).toMatchObject({
      id: user.id,
      name: 'Ada',
      email: user.email,
      timezone: null,
    });
    expect(response.body.settings).toEqual(DEFAULT_SETTINGS);
    // Nothing sensitive leaks into the profile.
    expect(JSON.stringify(response.body)).not.toMatch(/password|token/i);
  });

  it('updates name and timezone, and validates the timezone', async () => {
    const user = await signUp(t);
    const ok = await t
      .http()
      .patch('/api/v1/me')
      .set('Cookie', user.cookie)
      .set('Origin', ORIGIN)
      .send({ name: 'Grace', timezone: 'Europe/London' })
      .expect(200);
    expect(ok.body.user).toMatchObject({ name: 'Grace', timezone: 'Europe/London' });

    const bad = await t
      .http()
      .patch('/api/v1/me')
      .set('Cookie', user.cookie)
      .set('Origin', ORIGIN)
      .send({ timezone: '+05:30' })
      .expect(422);
    expect(bad.body.code).toBe('validation_failed');
    expect(bad.body.errors[0].path).toBe('timezone');
  });

  it('updates settings partially and rejects invalid values', async () => {
    const user = await signUp(t);
    const updated = await t
      .http()
      .patch('/api/v1/me/settings')
      .set('Cookie', user.cookie)
      .set('Origin', ORIGIN)
      .send({
        theme: 'dark',
        dailyCheckinTime: '07:30',
        quietHoursStart: null,
        quietHoursEnd: null,
      })
      .expect(200);
    expect(updated.body).toMatchObject({
      theme: 'dark',
      dailyCheckinTime: '07:30',
      quietHoursStart: null,
      quietHoursEnd: null,
      weekStartsOn: DEFAULT_SETTINGS.weekStartsOn,
    });

    await t
      .http()
      .patch('/api/v1/me/settings')
      .set('Cookie', user.cookie)
      .set('Origin', ORIGIN)
      .send({ dailyCheckinTime: '25:00' })
      .expect(422);
    await t
      .http()
      .patch('/api/v1/me/settings')
      .set('Cookie', user.cookie)
      .set('Origin', ORIGIN)
      .send({ planningSlackPercent: 500 })
      .expect(422);
  });

  describe('isolation: identity comes only from the session', () => {
    it('a request cannot act as another user by naming them', async () => {
      const alice = await signUp(t, { name: 'Alice' });
      const bob = await signUp(t, { name: 'Bob' });

      // Bob tries every place a user identifier could be smuggled in.
      for (const body of [
        { name: 'Hacked', id: alice.id },
        { name: 'Hacked', userId: alice.id },
        { name: 'Hacked', user: { id: alice.id } },
      ]) {
        await t
          .http()
          .patch('/api/v1/me')
          .set('Cookie', bob.cookie)
          .set('Origin', ORIGIN)
          .send(body)
          .expect(422);
      }
      await t
        .http()
        .patch(`/api/v1/me?userId=${alice.id}`)
        .set('Cookie', bob.cookie)
        .set('Origin', ORIGIN)
        .set('X-User-Id', alice.id)
        .send({ name: 'Renamed by Bob' })
        .expect(200);

      const aliceRow = await prisma.user.findUniqueOrThrow({ where: { id: alice.id } });
      const bobRow = await prisma.user.findUniqueOrThrow({ where: { id: bob.id } });
      expect(aliceRow.name).toBe('Alice');
      expect(bobRow.name).toBe('Renamed by Bob');
    });

    it('settings changes never touch another user', async () => {
      const alice = await signUp(t);
      const bob = await signUp(t);
      await t.http().get('/api/v1/me').set('Cookie', alice.cookie).expect(200); // creates Alice's row

      await t
        .http()
        .patch('/api/v1/me/settings')
        .set('Cookie', bob.cookie)
        .set('Origin', ORIGIN)
        .send({ theme: 'dark', userId: alice.id })
        .expect(422);
      await t
        .http()
        .patch('/api/v1/me/settings')
        .set('Cookie', bob.cookie)
        .set('Origin', ORIGIN)
        .send({ theme: 'dark' })
        .expect(200);

      const aliceMe = await t.http().get('/api/v1/me').set('Cookie', alice.cookie).expect(200);
      const bobMe = await t.http().get('/api/v1/me').set('Cookie', bob.cookie).expect(200);
      expect(aliceMe.body.settings.theme).toBe('system');
      expect(bobMe.body.settings.theme).toBe('dark');
      expect(aliceMe.body.user.id).toBe(alice.id);
      expect(bobMe.body.user.id).toBe(bob.id);
    });

    it("one user cannot revoke another user's session", async () => {
      const alice = await signUp(t);
      const bob = await signUp(t);
      const aliceSession = await prisma.session.findFirstOrThrow({ where: { userId: alice.id } });

      await t
        .http()
        .post('/api/auth/revoke-session')
        .set('Cookie', bob.cookie)
        .set('Origin', ORIGIN)
        .send({ token: aliceSession.token });

      await t.http().get('/api/v1/me').set('Cookie', alice.cookie).expect(200);
    });

    it('deleting a user removes all of their rows', async () => {
      const alice = await signUp(t);
      await t.http().get('/api/v1/me').set('Cookie', alice.cookie).expect(200);
      await prisma.user.delete({ where: { id: alice.id } });

      expect(await prisma.session.count({ where: { userId: alice.id } })).toBe(0);
      expect(await prisma.account.count({ where: { userId: alice.id } })).toBe(0);
      expect(await prisma.userSettings.count({ where: { userId: alice.id } })).toBe(0);
      expect(await prisma.auditLog.count({ where: { userId: alice.id } })).toBe(0);
      await t.http().get('/api/v1/me').set('Cookie', alice.cookie).expect(401);
    });
  });
});
