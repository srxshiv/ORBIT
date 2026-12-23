import { as, createTestApp, resetDatabase, signUp, type TestApp } from './helpers/app.js';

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
      events: [],
      plan: null,
      notOnPlan: [],
      goals: [],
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

  it('turns over at local midnight, not at UTC midnight', async () => {
    const user = await signUp(t, { timezone: 'Asia/Kolkata' });
    const api = as(t, user);
    await api.post('/tasks', { title: 'Due Wednesday', dueOn: '2026-12-23' });
    await api.post('/tasks', { title: 'Due Thursday', dueOn: '2026-12-24' });

    const shown = async (instant: string) => {
      t.clock.set(instant);
      const today = await api.get('/today');
      return [today.date, ...today.notOnPlan.map((task: { title: string }) => task.title)];
    };
    expect(await shown('2026-12-23T18:29:00Z')).toEqual(['2026-12-23', 'Due Wednesday']);
    expect(await shown('2026-12-23T18:30:00Z')).toEqual([
      '2026-12-24',
      'Due Wednesday',
      'Due Thursday',
    ]);
  });

  it('shows what needs attention, without repeating the plan or nagging about decisions', async () => {
    t.clock.set('2026-12-23T04:30:00Z');
    const api = as(t, await signUp(t, { timezone: 'Asia/Kolkata' }));
    const paused = await api.post('/projects', { title: 'Paused', status: 'paused' });
    await api.post('/tasks', { title: 'Paused work', dueOn: '2026-12-01', projectId: paused.id });
    await api.post('/tasks', {
      title: 'Moved to Monday',
      dueOn: '2026-12-22',
      scheduledOn: '2026-12-28',
    });
    await api.post('/plans/2026-12-23/items', { title: 'On the plan' });
    await api.post('/tasks', { title: 'Added later', scheduledOn: '2026-12-23' });

    const today = await api.get('/today');
    expect(today.notOnPlan.map((task: { title: string }) => task.title)).toEqual(['Added later']);
    expect(today.plan.items).toHaveLength(1);
  });

  it('lists active goals, the most neglected first', async () => {
    const api = as(t, await signUp(t, { timezone: 'Asia/Kolkata' }));
    t.clock.set('2026-12-01T04:30:00Z');
    const neglected = await api.post('/goals', { title: 'Neglected' });
    const recent = await api.post('/goals', { title: 'Recent' });
    const project = await api.post('/projects', { title: 'P', goalId: recent.id });
    t.clock.set('2026-12-23T04:30:00Z');
    await api.post('/tasks', { title: 'Work', projectId: project.id });
    await api.patch(`/goals/${(await api.post('/goals', { title: 'Off' })).id}`, {
      status: 'paused',
    });

    const { goals } = await api.get('/today');
    expect(goals.map((goal: { title: string }) => goal.title)).toEqual(['Neglected', 'Recent']);
    expect(goals[0]).toMatchObject({
      id: neglected.id,
      lastActivityAt: '2026-12-01T04:30:00.000Z',
    });
  });
});
