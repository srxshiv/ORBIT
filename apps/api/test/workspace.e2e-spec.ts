import {
  as,
  type Client,
  createTestApp,
  prisma,
  resetDatabase,
  type SignedInUser,
  signUp,
  type TestApp,
} from './helpers/app.js';

describe('workspace', () => {
  let t: TestApp;
  let alice: SignedInUser;
  let api: Client;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await resetDatabase();
    // 23 December 2026, 10:00 in Kolkata.
    t.clock.set('2026-12-23T04:30:00Z');
    alice = await signUp(t, { timezone: 'Asia/Kolkata' });
    api = as(t, alice);
  });

  const history = async (id: string) =>
    (await prisma.activityEvent.findMany({ where: { entityId: id }, orderBy: { id: 'asc' } })).map(
      (row) => row.type,
    );

  describe('goals, projects and milestones', () => {
    it('computes progress from rows as work is completed', async () => {
      const goal = await api.post('/goals', { title: 'Ship portfolio', area: 'career' });
      const project = await api.post('/projects', { title: 'Site', goalId: goal.id });
      const first = await api.post(`/projects/${project.id}/milestones`, { title: 'Design' });
      await api.post(`/projects/${project.id}/milestones`, { title: 'Build' });
      const inFirst = { projectId: project.id, milestoneId: first.id };
      const a = await api.post('/tasks', { title: 'Sketch', ...inFirst });
      const b = await api.post('/tasks', { title: 'Pick fonts', ...inFirst });
      await api.post('/tasks', { title: 'Buy domain', projectId: project.id });

      await api.post(`/tasks/${a.id}/complete`);
      // A cancelled task is no longer part of the work.
      await api.patch(`/tasks/${b.id}`, { status: 'cancelled' });
      await api.post(`/milestones/${first.id}/complete`);

      const expected = {
        milestonesTotal: 2,
        milestonesCompleted: 1,
        tasksTotal: 2,
        tasksCompleted: 1,
      };
      expect((await api.get(`/projects/${project.id}`)).progress).toEqual(expected);
      const after = await api.get(`/goals/${goal.id}`);
      expect(after.progress).toEqual(expected);
      expect(after.lastActivityAt).toBe('2026-12-23T04:30:00.000Z');

      const { items } = await api.get(`/projects/${project.id}/milestones`);
      expect(items[0]).toMatchObject({ title: 'Design', tasksTotal: 1, tasksCompleted: 1 });
    });

    it('deleting a project hides its tasks, and restoring brings everything back', async () => {
      const project = await api.post('/projects', { title: 'Site' });
      const milestone = await api.post(`/projects/${project.id}/milestones`, { title: 'M' });
      const task = await api.post('/tasks', {
        title: 'Inside',
        projectId: project.id,
        milestoneId: milestone.id,
      });

      await api.del(`/projects/${project.id}`);
      await api.get(`/projects/${project.id}`, 404);
      await api.get(`/tasks/${task.id}`, 404);
      expect((await api.get('/tasks')).items).toEqual([]);

      await api.post(`/projects/${project.id}/restore`);
      expect(await api.get(`/tasks/${task.id}`)).toEqual(task);
      expect(await history(project.id)).toEqual([
        'project.created',
        'project.deleted',
        'project.restored',
      ]);
    });

    it('reorders milestones, and refuses an order made from an outdated list', async () => {
      const project = await api.post('/projects', { title: 'P' });
      const path = `/projects/${project.id}/milestones`;
      const a = await api.post(path, { title: 'A' });
      const b = await api.post(path, { title: 'B' });
      const { items } = await api.put(`${path}/order`, { ids: [b.id, a.id] });
      expect(items.map((m: { title: string }) => m.title)).toEqual(['B', 'A']);
      expect((await api.put(`${path}/order`, { ids: [a.id] }, 409)).code).toBe('stale_order');
    });
  });

  describe('tasks', () => {
    it('captures into the inbox with nothing assumed', async () => {
      const task = await api.post('/tasks', { title: ' Call the bank ' });
      expect(task).toMatchObject({
        title: 'Call the bank',
        status: 'todo',
        priority: 0,
        dueOn: null,
        scheduledOn: null,
        estimateMinutes: null,
        project: null,
      });
      expect((await api.get('/tasks?view=inbox')).items).toHaveLength(1);
      expect((await api.get('/tasks?view=upcoming')).items).toHaveLength(0);
    });

    it('counts postponements however they are made, and leaves the deadline alone', async () => {
      const task = await api.post('/tasks', {
        title: 'Taxes',
        dueOn: '2026-12-31',
        scheduledOn: '2026-12-23',
      });
      await api.post(`/tasks/${task.id}/defer`, { to: '2026-12-24' });
      await api.patch(`/tasks/${task.id}`, { scheduledOn: '2026-12-26' });
      // Bringing it forward, or taking the day off it, is not a postponement.
      await api.patch(`/tasks/${task.id}`, { scheduledOn: '2026-12-25' });
      const after = await api.patch(`/tasks/${task.id}`, { scheduledOn: null });
      expect(after).toMatchObject({ deferralCount: 2, dueOn: '2026-12-31', scheduledOn: null });
      expect(await history(task.id)).toEqual([
        'task.created',
        'task.deferred',
        'task.deferred',
        'task.scheduled',
        'task.scheduled',
      ]);
    });

    it('refuses to defer to today, to the past or to an earlier day than planned', async () => {
      const task = await api.post('/tasks', { title: 'x', scheduledOn: '2026-12-28' });
      for (const to of ['2026-12-22', '2026-12-23', '2026-12-28']) {
        await api.post(`/tasks/${task.id}/defer`, { to }, 422);
      }
      expect((await api.get(`/tasks/${task.id}`)).deferralCount).toBe(0);
    });

    it('completing twice, even at once, is recorded once', async () => {
      const task = await api.post('/tasks', { title: 'x' });
      await Promise.all([1, 2, 3].map(() => api.post(`/tasks/${task.id}/complete`)));
      expect(await history(task.id)).toEqual(['task.created', 'task.completed']);

      expect((await api.patch(`/tasks/${task.id}`, { status: 'todo' }, 409)).code).toBe(
        'task_closed',
      );
      const reopened = await api.post(`/tasks/${task.id}/reopen`);
      expect(reopened).toMatchObject({ status: 'todo', completedAt: null });
    });

    it('keeps a milestone and its project together', async () => {
      const one = await api.post('/projects', { title: 'One' });
      const two = await api.post('/projects', { title: 'Two' });
      const milestone = await api.post(`/projects/${one.id}/milestones`, { title: 'M' });
      const wrong = { title: 'x', projectId: two.id, milestoneId: milestone.id };
      await api.post('/tasks', wrong, 422);

      const task = await api.post('/tasks', { ...wrong, projectId: one.id });
      expect(await api.patch(`/tasks/${task.id}`, { projectId: two.id })).toMatchObject({
        project: { id: two.id },
        milestoneId: null,
      });
    });

    it('pages through a list without gaps or repeats', async () => {
      for (let i = 0; i < 5; i += 1) await api.post('/tasks', { title: `T${i}`, priority: i % 2 });
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const page = await api.get(`/tasks?limit=2${cursor ? `&cursor=${cursor}` : ''}`);
        seen.push(...page.items.map((task: { title: string }) => task.title));
        cursor = page.nextCursor;
      } while (cursor);
      expect(seen).toEqual(['T1', 'T3', 'T0', 'T2', 'T4']);
    });

    it('delete can be undone', async () => {
      const task = await api.post('/tasks', { title: 'x' });
      await api.del(`/tasks/${task.id}`);
      await api.get(`/tasks/${task.id}`, 404);
      expect(await api.post(`/tasks/${task.id}/restore`)).toEqual(task);
      await api.post(`/tasks/${task.id}/restore`, undefined, 404);
    });

    it('a change and its history are written together or not at all', async () => {
      const task = await api.post('/tasks', { title: 'x' });
      const other = await api.post('/projects', { title: 'P' });
      await api.del(`/projects/${other.id}`);
      await api.patch(`/tasks/${task.id}`, { title: 'changed', projectId: other.id }, 404);
      expect((await api.get(`/tasks/${task.id}`)).title).toBe('x');
      expect(await history(task.id)).toEqual(['task.created']);
    });
  });

  describe('events', () => {
    const timed = {
      allDay: false,
      startDate: '2026-12-23',
      startTime: '23:30',
      endDate: '2026-12-24',
      endTime: '00:30',
    };

    it('stores instants for timed events and shows them in the current timezone', async () => {
      const event = await api.post('/events', { title: 'Late call', when: timed });
      const row = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(row.startsAt?.toISOString()).toBe('2026-12-23T18:00:00.000Z');
      expect(event.when).toEqual(timed);

      await api.patch('/me', { timezone: 'Europe/London' });
      const { events } = await api.get('/events?from=2026-12-23&to=2026-12-23');
      expect(events[0].when).toMatchObject({ startTime: '18:00', endTime: '19:00' });
    });

    it('all-day events stay on their dates in every timezone', async () => {
      const when = { allDay: true, startDate: '2026-12-25', endDate: '2026-12-26' };
      await api.post('/events', { title: 'Holiday', when });
      for (const timezone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
        await api.patch('/me', { timezone });
        expect((await api.get('/events?from=2026-12-26&to=2026-12-26')).events[0].when).toEqual(
          when,
        );
        expect((await api.get('/events?from=2026-12-27&to=2026-12-28')).events).toEqual([]);
      }
    });

    it('lists an event on every day it touches, but not where it only ends at midnight', async () => {
      await api.post('/events', { title: 'Late call', when: timed });
      await api.post('/events', {
        title: 'Dinner',
        when: { ...timed, startTime: '20:00', endTime: '00:00' },
      });
      const { events } = await api.get('/events?from=2026-12-24&to=2026-12-24');
      expect(events.map((event: { title: string }) => event.title)).toEqual(['Late call']);
    });

    it('rejects a backwards event, and the database would too', async () => {
      await api.post('/events', { title: 'x', when: { ...timed, endDate: '2026-12-23' } }, 422);
      await expect(
        prisma.event.create({ data: { userId: alice.id, title: 'x', allDay: true } }),
      ).rejects.toThrow();
    });
  });

  describe('isolation', () => {
    it('another user can neither see, change, nor link to any record', async () => {
      const goal = await api.post('/goals', { title: 'Secret goal' });
      const project = await api.post('/projects', { title: 'Secret project', goalId: goal.id });
      const milestone = await api.post(`/projects/${project.id}/milestones`, { title: 'Secret m' });
      const task = await api.post('/tasks', { title: 'Secret task', projectId: project.id });
      const event = await api.post('/events', {
        title: 'Secret event',
        when: { allDay: true, startDate: '2026-12-23', endDate: '2026-12-23' },
      });
      const before = await prisma.activityEvent.count({ where: { userId: alice.id } });

      const bob = as(t, await signUp(t, { timezone: 'Asia/Kolkata' }));
      const title = { title: 'Hacked' };
      const own = await bob.post('/projects', { title: "Bob's" });
      const ownTask = await bob.post('/tasks', { title: "Bob's" });

      await bob.get(`/goals/${goal.id}`, 404);
      await bob.get(`/goals/${goal.id}/projects`, 404);
      await bob.get(`/projects/${project.id}`, 404);
      await bob.get(`/projects/${project.id}/milestones`, 404);
      await bob.get(`/tasks/${task.id}`, 404);

      for (const path of [
        `/goals/${goal.id}`,
        `/projects/${project.id}`,
        `/milestones/${milestone.id}`,
        `/tasks/${task.id}`,
        `/events/${event.id}`,
      ]) {
        await bob.patch(path, title, 404);
        await bob.del(path, 404);
        await bob.post(`${path}/restore`, undefined, 404);
      }
      await bob.post(`/milestones/${milestone.id}/complete`, undefined, 404);
      await bob.post(`/tasks/${task.id}/complete`, undefined, 404);
      await bob.post(`/tasks/${task.id}/reopen`, undefined, 404);
      await bob.post(`/tasks/${task.id}/defer`, { to: '2026-12-30' }, 404);
      await bob.post(`/projects/${project.id}/milestones`, title, 404);
      await bob.put(`/projects/${project.id}/milestones/order`, { ids: [milestone.id] }, 404);

      // Linking his own records to hers.
      await bob.post('/projects', { ...title, goalId: goal.id }, 404);
      await bob.patch(`/projects/${own.id}`, { goalId: goal.id }, 404);
      await bob.post('/tasks', { ...title, projectId: project.id }, 404);
      await bob.patch(`/tasks/${ownTask.id}`, { projectId: project.id }, 404);
      await bob.patch(
        `/tasks/${ownTask.id}`,
        { projectId: own.id, milestoneId: milestone.id },
        404,
      );

      // Nothing of hers appears in any list.
      const lists = [
        await bob.get('/goals'),
        await bob.get('/projects'),
        await bob.get('/tasks'),
        await bob.get(`/tasks?projectId=${project.id}`),
        await bob.get('/events?from=2026-12-20&to=2026-12-27'),
        await bob.get('/activity'),
        await bob.get(`/activity?goalId=${goal.id}`),
        await bob.get('/stats/summary?from=2026-12-01&to=2026-12-31'),
        await bob.get('/today'),
      ];
      expect(JSON.stringify(lists)).not.toContain('Secret');

      expect(await api.get(`/tasks/${task.id}`)).toEqual(task);
      expect(await prisma.activityEvent.count({ where: { userId: alice.id } })).toBe(before);
    });

    it('requires a session on every new route', async () => {
      for (const path of ['goals', 'projects', 'tasks', 'activity', 'events', 'stats/summary']) {
        await t.http().get(`/api/v1/${path}`).expect(401);
      }
      await t.http().get('/api/v1/plans/2026-12-23').expect(401);
    });

    it('deleting a user removes a fully linked workspace', async () => {
      const goal = await api.post('/goals', { title: 'G' });
      const project = await api.post('/projects', { title: 'P', goalId: goal.id });
      const milestone = await api.post(`/projects/${project.id}/milestones`, { title: 'M' });
      await api.post('/tasks', {
        title: 'T',
        projectId: project.id,
        milestoneId: milestone.id,
        scheduledOn: '2026-12-23',
      });
      await api.post('/plans/2026-12-23/generate');
      await prisma.user.delete({ where: { id: alice.id } });
      const counts = await Promise.all([
        prisma.goal.count(),
        prisma.project.count(),
        prisma.milestone.count(),
        prisma.task.count(),
        prisma.dailyPlan.count(),
        prisma.dailyPlanItem.count(),
        prisma.activityEvent.count(),
      ]);
      expect(counts).toEqual([0, 0, 0, 0, 0, 0, 0]);
    });
  });
});
