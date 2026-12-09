import { test, expect } from '@playwright/test';

async function register(page, name, role) {
  await page.goto('/');
  await page.getByRole('button', { name: role, exact: true }).click();
  await page.getByRole('button', { name: 'New to HealthTrack? Create an account' }).click();
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email').fill(`${name.split(' ').at(-1).toLowerCase()}@example.test`);
  await page.getByLabel('Password').fill('fictional-passphrase');
  if (role === 'Doctor') {
    await page.getByLabel('Specialty').fill('Family medicine');
    await page.getByLabel('Clinic or workplace').fill('Meadow Clinic');
    await page.getByLabel('Professional bio').fill('Primary care and preventive health.');
  }
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
}

test('patient shares selected symptoms and history, and doctor replies', async ({ page: patient, browser }) => {
  const doctor = await browser.newPage();
  try {
    await register(doctor, 'Dr. Avery', 'Doctor');
    await expect(doctor.getByRole('heading', { name: 'Patients', exact: true })).toBeVisible();
    await register(patient, 'Morgan Lee', 'Patient');
    await patient.getByLabel('Symptom description').fill('Mild headache at noon');
    await patient.getByRole('radio', { name: '4', exact: true }).check();
    await patient.getByRole('button', { name: 'Save symptom' }).click();
    await expect(patient.getByText('Symptom logged successfully.')).toBeVisible();
    await patient.getByRole('button', { name: 'Health profile' }).click();
    await patient.getByLabel('Medical history').fill('Fictional history');
    await patient.getByRole('button', { name: 'Save medical history' }).click();
    await expect(patient.getByText('Medical history saved.')).toBeVisible();

    await patient.getByRole('button', { name: 'Find a doctor', exact: true }).click();
    await expect(patient.getByText('Meadow Clinic')).toBeVisible();
    await patient.getByRole('button', { name: 'Request connection' }).click();
    await expect(patient.getByText('pending', { exact: true })).toBeVisible();
    await doctor.getByRole('button', { name: 'Refresh' }).click();
    await expect(doctor.getByText('Morgan Lee')).toBeVisible();
    await doctor.getByRole('button', { name: 'Accept', exact: true }).click();
    await expect(doctor.getByText('accepted', { exact: true })).toBeVisible();

    await patient.getByRole('button', { name: 'Care team' }).click();
    await patient.getByRole('button', { name: 'Open conversation' }).click();
    await patient.getByRole('button', { name: 'Share health update' }).click();
    await patient.getByLabel('Update title').fill('Weekly check-in');
    await patient.getByLabel('Health note').fill('It happened after a walk.');
    await patient.getByRole('checkbox', { name: /Mild headache/ }).check();
    await patient.getByLabel('Include saved medical history').check();
    await patient.getByRole('button', { name: 'Send update' }).click();
    await expect(patient.getByRole('heading', { name: 'Weekly check-in' })).toBeVisible();

    await doctor.getByRole('button', { name: 'View patient' }).click();
    await expect(doctor.getByRole('heading', { name: 'Shared severity trend' })).toBeVisible();
    await doctor.getByRole('button', { name: 'Read update' }).click();
    await expect(doctor.getByText('Fictional history')).toBeVisible();
    await expect(doctor.getByRole('cell', { name: 'Mild headache at noon' })).toBeVisible();
    await doctor.getByLabel('Write a reply').fill('Please track how long it lasts.');
    await doctor.getByRole('button', { name: 'Send reply' }).click();
    await expect(doctor.getByText('Please track how long it lasts.')).toBeVisible();
    await patient.getByRole('button', { name: 'Refresh' }).click();
    await expect(patient.getByText('Please track how long it lasts.')).toBeVisible();

    await patient.setViewportSize({ width: 375, height: 812 });
    expect(await patient.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
    await patient.getByRole('button', { name: 'Sign out' }).click();
    await patient.getByLabel('Email').fill('lee@example.test');
    await patient.getByLabel('Password').fill('fictional-passphrase');
    await patient.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(patient.getByRole('cell', { name: 'Mild headache at noon' })).toBeVisible();
  } finally {
    await doctor.close();
  }
});
