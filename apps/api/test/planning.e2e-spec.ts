import type { Plan, PlanItem, Task } from '@orbit/contracts';
import {
  as,
  type Client,
  createTestApp,
  prisma,
  resetDatabase,
  signUp,
  type TestApp,
} from './helpers/app.js';

const WED = '2026-12-23';
const THU = '2026-12-24';

describe('the daily loop', () => {
  let t: TestApp;
  let api: Client;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await resetDatabase();
    t.clock.set('2026-12-23T04:30:00Z'); // Wednesday 10:00 in Kolkata
    api = as(t, await signUp(t, { timezone: 'Asia/Kolkata' }));
  });

  const add = (title: string, rest: object = {}): Promise<Task> =>
    api.post('/tasks', { title, ...rest });
  const titles = (plan: Plan) => plan.items.map((item) => item.task.title);
  const find = (plan: Plan, title: string) =>
    plan.items.find((item) => item.task.title === title) as PlanItem;
  const generate = async (): Promise<Plan> => (await api.post(`/plans/${WED}/generate`)).plan;
  const accept = async (): Promise<Plan> => (await api.post(`/plans/${WED}/accept`)).plan;
  const current = async (date = WED): Promise<Plan> => (await api.get(`/plans/${date}`)).plan;

  it('proposes from real records, within the time the calendar leaves', async () => {
    await api.post('/events', {
      title: 'Workshop',
      when: {
        allDay: false,
        startDate: WED,
        startTime: '09:00',
        endDate: WED,
        endTime: '13:00',
      },
    });
    const project = await api.post('/projects', { title: 'Site' });
    await add('Next step', { projectId: project.id, estimateMinutes: 30 });
    await add('Overdue', { dueOn: '2026-12-20', estimateMinutes: 60 });
    await add('Huge', { scheduledOn: WED, estimateMinutes: 600 });
    await add('Someday');

    const plan = await generate();
    expect(plan).toMatchObject({
      status: 'proposed',
      generatedBy: 'rules',
      capacity: { workingMinutes: 480, eventMinutes: 240, slackMinutes: 60, availableMinutes: 180 },
    });
    expect(titles(plan)).toEqual(['Overdue', 'Next step']);
    expect(plan.leftOut).toMatchObject([
      { reasonText: expect.stringContaining('Needs 600 minutes'), task: { title: 'Huge' } },
    ]);
  });

  it('a proposal changes nothing until it is accepted', async () => {
    const carried = await add('Carried', { scheduledOn: '2026-12-21' });
    await generate();
    expect((await api.get(`/tasks/${carried.id}`)).scheduledOn).toBe('2026-12-21');

    expect((await accept()).status).toBe('accepted');
    expect(await api.get(`/tasks/${carried.id}`)).toMatchObject({
      scheduledOn: WED,
      // Carrying over is recorded as itself, not as a decision to postpone.
      deferralCount: 0,
    });
    const { items } = await api.get('/activity');
    expect(items.map((item: { type: string }) => item.type)).toEqual(
      expect.arrayContaining(['task.carried_over', 'plan.accepted']),
    );
  });

  it('can be proposed again until accepted, and never overwrites an accepted plan', async () => {
    await add('One', { dueOn: WED });
    await generate();
    await add('Two', { dueOn: WED });
    expect(titles(await generate())).toEqual(['One', 'Two']);
    await accept();
    expect((await api.post(`/plans/${WED}/generate`, undefined, 409)).code).toBe(
      'plan_already_accepted',
    );
    expect(await prisma.dailyPlan.count()).toBe(1);
  });

  it('simultaneous requests produce one plan', async () => {
    await add('One', { dueOn: WED });
    await Promise.all([generate(), generate(), generate()]);
    expect(await prisma.dailyPlan.count()).toBe(1);
    expect(titles(await current())).toEqual(['One']);
  });

  it('follows what happens to its tasks during the day', async () => {
    const [a, b, c, d] = await Promise.all(
      ['A', 'B', 'C', 'D'].map((title) => add(title, { scheduledOn: WED })),
    );
    await generate();
    await accept();

    await api.post(`/tasks/${a?.id}/complete`);
    await api.post(`/tasks/${b?.id}/defer`, { to: THU });
    await api.del(`/tasks/${c?.id}`);
    const plan = await current();
    expect(find(plan, 'A').state).toBe('completed');
    expect(find(plan, 'B').state).toBe('deferred');
    expect(find(plan, 'D').state).toBe('planned');
    expect(titles(plan)).not.toContain('C');

    await api.post(`/tasks/${a?.id}/reopen`);
    await api.patch(`/tasks/${b?.id}`, { scheduledOn: WED });
    const again = await current();
    expect(find(again, 'A').state).toBe('planned');
    expect(find(again, 'B').state).toBe('planned');
    expect(d).toBeDefined();
  });

  it('lets the user write their own list, add, remove and reorder', async () => {
    const existing = await add('Existing');
    let { plan } = await api.post(`/plans/${WED}/items`, { title: 'Typed in' });
    expect(plan).toMatchObject({ status: 'accepted', generatedBy: 'user' });
    ({ plan } = await api.post(`/plans/${WED}/items`, { taskId: existing.id }));
    expect(titles(plan)).toEqual(['Typed in', 'Existing']);
    expect((await api.get(`/tasks/${existing.id}`)).scheduledOn).toBe(WED);

    const ids = plan.items.map((item: PlanItem) => item.id).reverse();
    ({ plan } = await api.put(`/plans/${WED}/order`, { ids }));
    expect(titles(plan)).toEqual(['Existing', 'Typed in']);

    ({ plan } = await api.del(`/plans/${WED}/items/${find(plan, 'Existing').id}`));
    expect(titles(plan)).toEqual(['Typed in']);
    // The task is still there, no longer tied to today.
    expect(await api.get(`/tasks/${existing.id}`)).toMatchObject({
      status: 'todo',
      scheduledOn: null,
    });
    // Finishing it now does not count as a plan kept.
    await api.post(`/tasks/${existing.id}/complete`);
    expect(titles(await current())).toEqual(['Typed in']);
  });

  it('completing and removing the same item at once does not fail', async () => {
    for (let round = 0; round < 5; round += 1) {
      const { plan } = await api.post(`/plans/${WED}/items`, { title: `Race ${round}` });
      const item = find(plan, `Race ${round}`);
      const statuses = await Promise.all([
        api.post(`/tasks/${item.task.id}/complete`).then(() => 'ok'),
        api.del(`/plans/${WED}/items/${item.id}`).then(
          () => 'ok',
          (error: Error) => (/409/.test(error.message) ? 'ok' : error.message),
        ),
      ]);
      expect(statuses).toEqual(['ok', 'ok']);
    }
  });

  it('carries unfinished work into the next day and measures planned versus completed', async () => {
    const done = await add('Done', { scheduledOn: WED });
    const deferred = await add('Deferred', { scheduledOn: WED });
    await add('Unfinished', { scheduledOn: WED });
    await generate();
    await accept();
    await api.post(`/tasks/${done.id}/complete`);
    await api.post(`/tasks/${deferred.id}/defer`, { to: '2026-12-28' });

    t.clock.set('2026-12-24T04:30:00Z');
    const { plan } = await api.post(`/plans/${THU}/generate`);
    expect(titles(plan)).toEqual(['Unfinished']);
    expect(plan.items[0]).toMatchObject({
      reason: 'carried_over',
      reasonText: 'Left over from 23 December',
    });
    // Finishing yesterday's task today does not rewrite yesterday.
    await api.post(`/tasks/${plan.items[0].task.id}/complete`);

    expect(await api.get(`/stats/summary?from=${WED}&to=${THU}`)).toMatchObject({
      // Thursday's proposal was never accepted, so it is absent.
      days: [{ date: WED, planned: 3, completed: 1 }],
      tasksCompleted: 2,
      deferrals: 1,
    });
  });

  it("only today's plan can change, and today is the server's answer", async () => {
    for (const date of ['2026-12-22', THU]) {
      const problem = await api.post(`/plans/${date}/generate`, undefined, 409);
      expect(problem.code).toBe('plan_not_today');
    }
    // 19:00 UTC on Wednesday is already Thursday in Kolkata.
    t.clock.set('2026-12-23T19:00:00Z');
    await api.post(`/plans/${WED}/generate`, undefined, 409);
    await api.post(`/plans/${THU}/generate`);
  });

  it('keeps plans private', async () => {
    const task = await add('Secret', { dueOn: WED });
    const plan = await generate();
    const bob = as(t, await signUp(t, { timezone: 'Asia/Kolkata' }));
    expect(await bob.get(`/plans/${WED}`)).toEqual({ plan: null });
    await bob.post(`/plans/${WED}/accept`, undefined, 404);
    await bob.post(`/plans/${WED}/items`, { taskId: task.id }, 404);
    await bob.post(`/plans/${WED}/items`, { title: 'Own' });
    await bob.del(`/plans/${WED}/items/${plan.items[0]?.id}`, 404);
    await bob.put(`/plans/${WED}/order`, { ids: [plan.items[0]?.id] }, 409);
    expect(await current()).toEqual(plan);
  });
});
