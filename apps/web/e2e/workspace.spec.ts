import { expect, test } from '@playwright/test';
import { capture, goTo, newUser, serverDate, shown, taskMenu } from './helpers';

// Flows 2, 3 and 4 in docs/02-USER-FLOWS.md.

test('flow 2: a task is captured from anywhere, filed later, and a deletion undone', async ({
  page,
}) => {
  await newUser(page);
  await capture(page, 'Renew passport');
  await goTo(page, 'Tasks');
  const task = page.getByRole('checkbox', { name: 'Renew passport' });
  await expect(task).toBeVisible();

  // Give it a deadline: it is now upcoming as well.
  await taskMenu(page, 'Renew passport', 'Edit…');
  await page.getByLabel('Due').fill('2099-01-15');
  await page.getByLabel('Priority').selectOption('High');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('tab', { name: 'Upcoming' }).click();
  await expect(shown(page.getByText('Due 15 Jan 2099'))).toBeVisible();

  await taskMenu(page, 'Renew passport', 'Delete');
  await expect(task).toBeHidden();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(task).toBeVisible();
});

test('flow 2: a failed capture is reported and the text is not lost', async ({ page }) => {
  await newUser(page);
  await goTo(page, 'Tasks');
  await page.route('**/api/v1/tasks', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  );
  const input = page.getByLabel('Add a task to your inbox');
  await input.fill('Precious thought');
  await input.press('Enter');
  await expect(shown(page.getByText('Check your connection and try again.'))).toBeVisible();
  await expect(input).toHaveValue('Precious thought');
  await expect(page.getByRole('checkbox', { name: 'Precious thought' })).toHaveCount(0);
});

test('flow 3: a goal breaks down into work, and progress follows the work', async ({ page }) => {
  await newUser(page);
  await goTo(page, 'Goals');
  await page.getByRole('button', { name: 'New goal' }).click();
  await page.getByLabel('Title').fill('Ship my portfolio');
  await page.getByLabel('Area').selectOption('Career');
  await page.getByRole('button', { name: 'Create goal' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ship my portfolio' })).toBeVisible();
  await expect(shown(page.getByTestId('progress'))).toHaveText('Nothing to count yet');

  await page.getByRole('button', { name: 'Add project' }).click();
  await page.getByLabel('Title').fill('Portfolio site');
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Portfolio site' })).toBeVisible();

  for (const milestone of ['Design', 'Launch']) {
    await page.getByLabel('Add a milestone').fill(milestone);
    await page.getByLabel('Add a milestone').press('Enter');
    await expect(page.getByRole('region', { name: milestone })).toBeVisible();
  }
  const add = page.getByLabel('Add a task to Design');
  await add.fill('Sketch the home page');
  await add.press('Enter');
  await page.getByRole('checkbox', { name: 'Sketch the home page' }).click();
  await expect(shown(page.getByTestId('progress'))).toHaveText(
    '0 of 2 milestones · 1 of 1 task done',
  );
  await page.getByRole('checkbox', { name: 'Milestone reached: Design' }).click();
  await expect(shown(page.getByTestId('progress'))).toHaveText(
    '1 of 2 milestones · 1 of 1 task done',
  );

  // The goal counts the same work.
  await page.getByRole('main').getByRole('link', { name: 'Ship my portfolio' }).click();
  await expect(shown(page.getByTestId('progress'))).toHaveText(
    '1 of 2 milestones · 1 of 1 task done',
  );
  await expect(shown(page.getByText('Last activity less than a day ago'))).toBeVisible();

  // Deleting the project takes its work with it; undo brings all of it back.
  await page.getByRole('link', { name: 'Portfolio site' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Portfolio site' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Goals' })).toBeVisible();
  await expect(shown(page.getByText('Nothing to count yet'))).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(shown(page.getByText('1 of 2 milestones · 1 of 1 task done'))).toBeVisible();
});

test('flow 4: the day is proposed, reviewed, accepted, worked through and measured', async ({
  page,
}) => {
  await newUser(page);
  const today = await serverDate(page);
  for (const title of ['Pay the bill', 'Send the form', 'Call the bank']) {
    await capture(page, title);
  }
  await goTo(page, 'Tasks');
  for (const title of ['Pay the bill', 'Send the form', 'Call the bank']) {
    await taskMenu(page, title, 'Edit…');
    await page.getByLabel('Due').fill(today);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  }

  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { name: 'Waiting for you' })).toBeVisible();
  await page.getByRole('button', { name: 'Plan my day' }).click();

  // Every proposal says why, and assumptions are named.
  await expect(page.getByRole('heading', { name: 'Proposed for today' })).toBeVisible();
  await expect(shown(page.getByText('Due today'))).toHaveCount(3);
  await expect(shown(page.getByText('3 tasks had no estimate'))).toBeVisible();

  await page.getByRole('button', { name: 'Leave out Call the bank' }).click();
  await expect(page.getByRole('button', { name: 'Leave out Call the bank' })).toBeHidden();
  await page.getByRole('button', { name: 'Accept plan' }).click();
  await expect(shown(page.getByTestId('list-count'))).toHaveText('0 of 2 done');
  await expect(page.getByRole('heading', { name: 'Not on your list' })).toBeVisible();

  const add = page.getByLabel('Add something to today');
  await add.fill('Water the plants');
  await add.press('Enter');
  await expect(shown(page.getByTestId('list-count'))).toHaveText('0 of 3 done');

  await page.getByRole('checkbox', { name: 'Pay the bill' }).click();
  await expect(shown(page.getByTestId('list-count'))).toHaveText('1 of 3 done');
  await taskMenu(page, 'Send the form', 'Move to tomorrow');
  await expect(shown(page.getByTestId('list-count'))).toHaveText('1 of 2 done');
  await expect(shown(page.getByText('1 task moved to another day.'))).toBeVisible();

  // It all survives a reload.
  await page.reload();
  await expect(shown(page.getByTestId('list-count'))).toHaveText('1 of 2 done');
  await expect(page.getByRole('checkbox', { name: 'Pay the bill' })).toBeChecked();

  await goTo(page, 'Insights');
  await expect(shown(page.getByText('You finished 1 of 3 items'))).toBeVisible();
});

test('events appear on the calendar and in today’s schedule', async ({ page }) => {
  await newUser(page);
  await page.getByRole('button', { name: 'Add event' }).click();
  await page.getByLabel('Title').fill('Dentist');
  await page.getByLabel('Start time').fill('16:00');
  await page.getByLabel('End time').fill('15:00');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(shown(page.getByText('The end must be after the start'))).toBeVisible();
  await page.getByLabel('End time').fill('17:00');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('button', { name: /16:00 – 17:00\s*Dentist/ })).toBeVisible();

  await goTo(page, 'Calendar');
  await page.getByRole('button', { name: /Dentist/ }).click();
  await page.getByRole('button', { name: 'Delete event' }).click();
  await expect(page.getByRole('button', { name: /Dentist/ })).toBeHidden();
});
