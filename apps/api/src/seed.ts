// Development seed data. Run with `pnpm db:seed` (or as part of `pnpm db:reset`).
// Creates a demo account with a small, realistic workspace. Safe to run again: it
// adds nothing to an account that already has goals, projects or tasks.
// Refuses to run in production.
//
// Records are created through the same services the API uses, so the seed cannot
// contain anything a real user could not have made.

import { addDays, type EventWhen } from '@orbit/contracts';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { auth } from './modules/identity/auth.js';
import { LocalTimeService } from './modules/identity/local-time.service.js';
import { EventsService } from './modules/workspace/events.service.js';
import { GoalsService } from './modules/workspace/goals.service.js';
import { MilestonesService } from './modules/workspace/milestones.service.js';
import { ProjectsService } from './modules/workspace/projects.service.js';
import { TasksService } from './modules/workspace/tasks.service.js';
import { env } from './platform/config/env.js';
import type { RequestContext } from './platform/context.js';
import { prisma } from './platform/database/prisma.js';

const DEMO = {
  name: 'Demo User',
  email: 'demo@orbit.local',
  // A development-only credential for a local database. Not a secret.
  password: 'orbit-demo-password',
  timezone: 'Asia/Kolkata',
};

async function demoUser(): Promise<string> {
  const existing = await prisma.user.findUnique({ where: { email: DEMO.email } });
  if (existing) {
    console.log(`✓ demo user already exists (${DEMO.email})`);
    return existing.id;
  }
  // Go through Better Auth so the password is hashed exactly as a real sign-up would.
  const { user } = await auth.api.signUpEmail({
    body: { name: DEMO.name, email: DEMO.email, password: DEMO.password },
  });
  await prisma.user.update({ where: { id: user.id }, data: { timezone: DEMO.timezone } });
  console.log(`✓ created demo user: ${DEMO.email} / ${DEMO.password}`);
  return user.id;
}

async function main() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed a production database.');
  }
  const userId = await demoUser();
  const owned = { where: { userId } };
  const present = await Promise.all([
    prisma.goal.count(owned),
    prisma.project.count(owned),
    prisma.task.count(owned),
  ]);
  if (present.some((count) => count > 0)) {
    console.log('✓ the demo workspace already has data; nothing added');
    return;
  }

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const ctx: RequestContext = { userId, actor: 'system' };
  const goals = app.get(GoalsService);
  const projects = app.get(ProjectsService);
  const milestones = app.get(MilestonesService);
  const tasks = app.get(TasksService);
  const events = app.get(EventsService);
  const today = (await app.get(LocalTimeService).forUser(ctx)).now.date;
  const inDays = (days: number) => addDays(today, days);

  const portfolio = await goals.create(ctx, {
    title: 'Ship my portfolio',
    description: 'A site that shows three projects properly, ready to send with applications.',
    area: 'career',
    targetDate: inDays(24),
  });
  const rust = await goals.create(ctx, {
    title: 'Become comfortable in Rust',
    area: 'learning',
  });

  const site = await projects.create(ctx, {
    title: 'Portfolio site',
    status: 'active',
    goalId: portfolio.id,
    targetDate: inDays(20),
  });
  const design = await milestones.create(ctx, site.id, { title: 'Design agreed' });
  const studies = await milestones.create(ctx, site.id, {
    title: 'Case studies written',
    dueOn: inDays(10),
  });
  await milestones.create(ctx, site.id, { title: 'Live on my domain', dueOn: inDays(20) });
  const inSite = { projectId: site.id };
  const sketch = await tasks.create(ctx, {
    title: 'Sketch the home page',
    priority: 2,
    estimateMinutes: 60,
    milestoneId: design.id,
    ...inSite,
  });
  await tasks.complete(ctx, sketch.id);
  await milestones.complete(ctx, design.id);
  await tasks.create(ctx, {
    title: 'Write the ORBIT case study',
    priority: 3,
    estimateMinutes: 90,
    scheduledOn: today,
    dueOn: inDays(3),
    milestoneId: studies.id,
    ...inSite,
  });
  await tasks.create(ctx, {
    title: 'Choose two more projects to feature',
    priority: 2,
    milestoneId: studies.id,
    ...inSite,
  });

  const book = await projects.create(ctx, {
    title: 'Work through the Rust book',
    status: 'active',
    goalId: rust.id,
  });
  await tasks.create(ctx, {
    title: 'Read the ownership chapter',
    priority: 1,
    estimateMinutes: 45,
    projectId: book.id,
  });

  await tasks.create(ctx, {
    title: 'Pay the electricity bill',
    priority: 3,
    estimateMinutes: 10,
    dueOn: today,
  });
  await tasks.create(ctx, {
    title: 'Send the signed lease back',
    priority: 2,
    estimateMinutes: 15,
    dueOn: inDays(-2),
  });
  await tasks.create(ctx, { title: 'Look into travel insurance', priority: 0 });

  const at = (date: string, startTime: string, endTime: string): EventWhen => ({
    allDay: false,
    startDate: date,
    startTime,
    endDate: date,
    endTime,
  });
  await events.create(ctx, { title: 'Team stand-up', when: at(today, '09:30', '10:00') });
  await events.create(ctx, {
    title: 'Dentist',
    location: 'MG Road',
    when: at(inDays(1), '16:00', '17:00'),
  });
  await events.create(ctx, {
    title: 'Visiting family',
    when: { allDay: true, startDate: inDays(4), endDate: inDays(6) },
  });

  console.log('✓ created a demo workspace: 2 goals, 2 projects, 7 tasks, 3 events');
  await app.close();
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
