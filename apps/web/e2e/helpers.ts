import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Only what the user can see. Next.js keeps the previous screen in the document, hidden,
 * so text and test-id locators can match it too. (Role locators already ignore it.)
 */
export const shown = (locator: Locator): Locator => locator.filter({ visible: true });

let count = 0;

/** Signs a new user up through the interface and confirms their timezone. */
export async function newUser(page: Page, name = 'Ada Lovelace'): Promise<void> {
  count += 1;
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(`e2e-${Date.now()}-${process.pid}-${count}@example.test`);
  await page.getByLabel('Password').fill('correct-horse-battery-1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'Confirm and continue' }).click();
  await expect(shown(page.getByTestId('greeting'))).toBeVisible();
}

/** Today's date as the server sees it for this user. Call it on the Today screen. */
export async function serverDate(page: Page): Promise<string> {
  const date = await shown(page.locator('time[datetime]')).first().getAttribute('datetime');
  if (!date) throw new Error('The Today screen shows no date');
  return date;
}

/** Captures a task from wherever the user is, through the command bar. */
export async function capture(page: Page, title: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByPlaceholder('type a task').fill(title);
  await page.getByRole('option', { name: `Add task “${title}”` }).click();
  await expect(shown(page.getByText(`Added “${title}” to your inbox`))).toBeVisible();
}

/** Opens a task's menu and chooses an item. */
export async function taskMenu(page: Page, title: string, item: string): Promise<void> {
  await page.getByRole('button', { name: `Actions for ${title}` }).click();
  await page.getByRole('menuitem', { name: item }).click();
}

export async function goTo(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}
