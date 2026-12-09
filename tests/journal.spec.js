import { test, expect } from '@playwright/test';

test('logs symptoms, handles failures, plots daily averages and isolates patient records', async ({ page }) => {
  await page.goto('/?demo=demo');
  const description = page.getByLabel('Symptom description');
  const save = page.getByRole('button', { name: 'Save symptom' });
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('Enter a symptom description.');

  await description.fill('Headache after breakfast');
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('Select a severity from 1 to 10.');
  await page.getByRole('radio', { name: '4', exact: true }).check();

  await page.route('**/api/symptoms', (route) => route.abort());
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Could not connect');
  await expect(description).toHaveValue('Headache after breakfast');

  await page.unroute('**/api/symptoms');
  await page.route('**/api/symptoms', (route) => route.fulfill({ status: 500 }));
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Could not save your symptom');
  await expect(page.getByRole('radio', { name: '4', exact: true })).toBeChecked();
  await page.unroute('**/api/symptoms');

  await save.click();
  await expect(page.locator('.feedback')).toContainText('Symptom logged successfully');
  await expect(description).toHaveValue('');
  await description.fill('Fatigue after lunch');
  await page.getByRole('radio', { name: '7', exact: true }).check();
  await save.click();
  const rows = page.getByRole('table').locator('tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Headache after breakfast');
  await expect(rows.last()).toContainText('Fatigue after lunch');
  await expect(page.locator('.chart circle title')).toContainText('5.5 / 10');
  await page.reload();
  await expect(rows).toHaveCount(2);

  await page.getByRole('button', { name: 'Open patient journal' }).click();
  await expect(page.getByText('You’re already viewing demo.')).toBeVisible();
  await page.getByLabel('Patient ID').fill('another-patient');
  await page.getByRole('button', { name: 'Open patient journal' }).click();
  await expect(page.getByText('Opened journal another-patient.')).toBeVisible();
  await expect(page.getByText('No symptoms logged for this patient yet.')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
