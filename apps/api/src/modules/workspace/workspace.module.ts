import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';
import { GoalsController } from './goals.controller.js';
import { GoalsService } from './goals.service.js';
import { MilestonesService } from './milestones.service.js';
import { MilestonesController, ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';
import { TaskObservers } from './task-observer.js';
import { TasksController } from './tasks.controller.js';
import { TasksService } from './tasks.service.js';

/** Goals, projects, milestones, tasks and events: the user's own records. */
@Module({
  imports: [IdentityModule, ActivityModule],
  controllers: [
    GoalsController,
    ProjectsController,
    MilestonesController,
    TasksController,
    EventsController,
  ],
  providers: [
    GoalsService,
    ProjectsService,
    MilestonesService,
    TasksService,
    EventsService,
    TaskObservers,
  ],
  exports: [
    GoalsService,
    ProjectsService,
    MilestonesService,
    TasksService,
    EventsService,
    TaskObservers,
  ],
})
export class WorkspaceModule {}
