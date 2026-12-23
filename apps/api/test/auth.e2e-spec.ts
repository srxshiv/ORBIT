import {
  createTestApp,
  ORIGIN,
  PASSWORD,
  prisma,
  rawSetCookie,
  resetDatabase,
  sessionCookie,
  signUp,
  type TestApp,
} from './helpers/app.js';

describe('authentication', () => {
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

  describe('the backend authenticates every request', () => {
    it('rejects a protected route without a session, in the problem format', async () => {
      const response = await t.http().get('/api/v1/me').expect(401);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body).toMatchObject({ status: 401, code: 'unauthenticated' });
      expect(response.body.requestId).toBeTruthy();
    });

    it('protects every ORBIT route by default; only health is public', async () => {
      await t.http().get('/api/v1/today').expect(401);
      await t.http().patch('/api/v1/me').set('Origin', ORIGIN).send({ name: 'x' }).expect(401);
      await t.http().patch('/api/v1/me/settings').set('Origin', ORIGIN).send({}).expect(401);
      const health = await t.http().get('/api/v1/health').expect(200);
      expect(health.body).toMatchObject({ status: 'ok', database: 'up' });
    });

    it('rejects a tampered cookie and an unsigned raw token', async () => {
      const user = await signUp(t);
      const session = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });

      await t
        .http()
        .get('/api/v1/me')
        .set('Cookie', `orbit.session_token=${session.token}.forged-signature`)
        .expect(401);
      // The raw token from the database is not enough without the server's signature.
      await t
        .http()
        .get('/api/v1/me')
        .set('Cookie', `orbit.session_token=${session.token}`)
        .expect(401);
    });
  });

  describe('sign-up and sign-in', () => {
    it('sets an HttpOnly, SameSite=Lax session cookie', async () => {
      const response = await t
        .http()
        .post('/api/auth/sign-up/email')
        .set('Origin', ORIGIN)
        .send({ name: 'Ada', email: 'ada@example.test', password: PASSWORD })
        .expect(200);

      const cookie = rawSetCookie(response.headers['set-cookie']);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).toMatch(/Path=\//);
    });

    it('stores a password hash, never the password, and uses UUID v7 identifiers', async () => {
      const user = await signUp(t);
      const account = await prisma.account.findFirstOrThrow({ where: { userId: user.id } });
      expect(account.providerId).toBe('credential');
      expect(account.password).toBeTruthy();
      expect(account.password).not.toContain(PASSWORD);
      // The 13th hex digit of a UUID is its version.
      expect(user.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });

    it('does not let sign-up set server-owned fields such as timezone', async () => {
      const response = await t.http().post('/api/auth/sign-up/email').set('Origin', ORIGIN).send({
        name: 'Ada',
        email: 'ada@example.test',
        password: PASSWORD,
        timezone: 'Mars/Phobos',
      });
      const row = await prisma.user.findUnique({ where: { email: 'ada@example.test' } });
      // Either the request is rejected or the field is ignored; it must never be stored.
      expect(row?.timezone ?? null).toBeNull();
      expect([200, 400, 422]).toContain(response.status);
    });

    it('rejects a short password', async () => {
      await t
        .http()
        .post('/api/auth/sign-up/email')
        .set('Origin', ORIGIN)
        .send({ name: 'Ada', email: 'ada@example.test', password: 'short' })
        .expect(400);
    });

    it('answers a wrong password and an unknown email identically', async () => {
      const user = await signUp(t);
      const wrong = await t
        .http()
        .post('/api/auth/sign-in/email')
        .set('Origin', ORIGIN)
        .send({ email: user.email, password: 'not-the-password-1' });
      const unknown = await t
        .http()
        .post('/api/auth/sign-in/email')
        .set('Origin', ORIGIN)
        .send({ email: 'nobody@example.test', password: 'not-the-password-1' });
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    it('refuses sign-in from an untrusted origin', async () => {
      const user = await signUp(t);
      await t
        .http()
        .post('/api/auth/sign-in/email')
        .set('Origin', 'http://evil.example')
        .send({ email: user.email, password: PASSWORD })
        .expect(403);
    });

    it('sign-in works and sign-out ends the session immediately', async () => {
      const user = await signUp(t);
      const signIn = await t
        .http()
        .post('/api/auth/sign-in/email')
        .set('Origin', ORIGIN)
        .send({ email: user.email, password: PASSWORD })
        .expect(200);
      const cookie = sessionCookie(signIn.headers['set-cookie']);
      await t.http().get('/api/v1/me').set('Cookie', cookie).expect(200);

      await t
        .http()
        .post('/api/auth/sign-out')
        .set('Origin', ORIGIN)
        .set('Cookie', cookie)
        .send({})
        .expect(200);
      await t.http().get('/api/v1/me').set('Cookie', cookie).expect(401);
    });

    it('writes sign-up and sign-in to the audit log', async () => {
      const user = await signUp(t);
      const actions = (
        await prisma.auditLog.findMany({
          where: { userId: user.id },
          orderBy: { occurredAt: 'asc' },
        })
      ).map((row) => row.action);
      expect(actions).toContain('auth.sign_up');
      expect(actions).toContain('auth.sign_in');
    });
  });

  describe('cross-site request protection on ORBIT routes', () => {
    it('rejects a state-changing request with no Origin or a foreign Origin, even with a valid session', async () => {
      const user = await signUp(t);
      const noOrigin = await t
        .http()
        .patch('/api/v1/me')
        .set('Cookie', user.cookie)
        .send({ name: 'Changed' });
      expect(noOrigin.status).toBe(403);
      expect(noOrigin.body.code).toBe('origin_not_allowed');

      await t
        .http()
        .patch('/api/v1/me')
        .set('Cookie', user.cookie)
        .set('Origin', 'http://evil.example')
        .send({ name: 'Changed' })
        .expect(403);

      const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      expect(row.name).not.toBe('Changed');
    });

    it('rejects a form-encoded body, which an HTML form on another site could send', async () => {
      const user = await signUp(t);
      await t
        .http()
        .patch('/api/v1/me')
        .set('Cookie', user.cookie)
        .set('Origin', ORIGIN)
        .type('form')
        .send('name=Changed')
        .expect(415);
    });

    it('allows read-only requests without an Origin', async () => {
      const user = await signUp(t);
      await t.http().get('/api/v1/me').set('Cookie', user.cookie).expect(200);
    });
  });
});
