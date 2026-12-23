import { expect, test } from '@playwright/test';

// Flow 1 in docs/02-USER-FLOWS.md: first run.
test('a new user signs up, confirms their timezone, sees Today, changes a setting and signs out', async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@example.test`;

  // A signed-out visitor is sent to sign-in.
  await page.goto('/today');
  await expect(page).toHaveURL(/\/sign-in$/);

  // Sign up.
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page).toHaveURL(/\/sign-up$/);

  // A password that is too short is caught before any request.
  await page.getByLabel('Name').fill('Ada Lovelace');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Use at least 10 characters')).toBeVisible();

  await page.getByLabel('Password').fill('correct-horse-battery-1');
  await page.getByRole('button', { name: 'Create account' }).click();

  // Onboarding: the browser's timezone is offered for confirmation, never assumed.
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole('heading', { name: 'Welcome, Ada.' })).toBeVisible();
  await expect(page.getByLabel('Your timezone')).toHaveValue('Europe/London');
  await page.getByLabel('Your timezone').selectOption('America/New_York');
  await page.getByRole('button', { name: 'Confirm and continue' }).click();

  // Today: greeting by name, honest empty states, the confirmed timezone.
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByTestId('greeting')).toContainText(
    /Good (morning|afternoon|evening), Ada\./,
  );
  await expect(page.getByText('Nothing is planned yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Plan my day' })).toBeVisible();
  await expect(page.getByText('No active goals')).toBeVisible();
  await expect(page.getByText('America / New York')).toBeVisible();

  // The session survives a reload.
  await page.reload();
  await expect(page.getByTestId('greeting')).toContainText('Ada');

  // Navigation and a setting that persists on the server.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tasks' }).click();
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).toHaveClass(/dark/);

  // The command bar opens from the keyboard and navigates.
  await page.keyboard.press('ControlOrMeta+k');
  await page.getByPlaceholder('Jump to…').fill('goals');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/goals$/);

  // The assistant panel opens and closes from the keyboard. It is an honest placeholder.
  await page.keyboard.press('ControlOrMeta+j');
  await expect(page.getByText('The assistant is not here yet.')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+j');
  await expect(page.getByText('The assistant is not here yet.')).toBeHidden();

  // Sign out ends the session: the signed-in area is closed again.
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto('/today');
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('signing in with a wrong password shows one generic error', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('nobody@example.test');
  await page.getByLabel('Password').fill('not-the-password-1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Invalid email or password')).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in$/);
});
