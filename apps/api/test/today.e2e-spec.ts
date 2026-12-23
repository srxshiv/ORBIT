import { createTestApp, resetDatabase, signUp, type TestApp } from './helpers/app.js';

describe('today', () => {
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

  it('asks for a timezone before it will say what today is', async () => {
    const user = await signUp(t);
    const response = await t.http().get('/api/v1/today').set('Cookie', user.cookie).expect(409);
    expect(response.body.code).toBe('timezone_required');
  });

  it('computes the date on the server from the user timezone: one instant, two different days', async () => {
    // 20:00 UTC on New Year's Eve.
    t.clock.set('2026-12-31T20:00:00Z');
    const india = await signUp(t, { name: 'Asha', timezone: 'Asia/Kolkata' });
    const california = await signUp(t, { name: 'Cal', timezone: 'America/Los_Angeles' });

    const inIndia = await t.http().get('/api/v1/today').set('Cookie', india.cookie).expect(200);
    expect(inIndia.body).toEqual({
      date: '2027-01-01',
      weekday: 'fri',
      localTime: '01:30',
      partOfDay: 'night',
      timezone: 'Asia/Kolkata',
      name: 'Asha',
    });

    const inCalifornia = await t
      .http()
      .get('/api/v1/today')
      .set('Cookie', california.cookie)
      .expect(200);
    expect(inCalifornia.body).toMatchObject({
      date: '2026-12-31',
      weekday: 'thu',
      localTime: '12:00',
      partOfDay: 'afternoon',
    });
  });

  it('ignores what the client claims about the date or timezone', async () => {
    t.clock.set('2026-06-15T09:00:00Z');
    const user = await signUp(t, { timezone: 'Europe/London' });
    const response = await t
      .http()
      .get('/api/v1/today?date=1999-01-01&timezone=Pacific/Auckland')
      .set('Cookie', user.cookie)
      .set('X-Timezone', 'Pacific/Auckland')
      .expect(200);
    expect(response.body).toMatchObject({
      date: '2026-06-15',
      timezone: 'Europe/London',
      localTime: '10:00',
    });
  });
});
