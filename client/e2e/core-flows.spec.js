import { expect, test } from '@playwright/test'
import process from 'node:process'


const studentEmail = process.env.E2E_STUDENT_EMAIL
const studentPassword = process.env.E2E_STUDENT_PASSWORD
const adminEmail = process.env.E2E_ADMIN_EMAIL
const adminPassword = process.env.E2E_ADMIN_PASSWORD

test('learner signs in, opens a lesson, takes a quiz, and sees the result', async ({ page }) => {
  test.skip(!studentEmail || !studentPassword, 'Set E2E_STUDENT_EMAIL and E2E_STUDENT_PASSWORD')

  await page.goto('/login')
  await page.getByLabel(/email/i).fill(studentEmail)
  await page.getByLabel(/password/i).fill(studentPassword)
  await page.getByRole('button', { name: /sign in/i }).click()

  await page.getByRole('link', { name: /lessons|modules/i }).first().click()
  await page.getByRole('link', { name: /take quiz/i }).first().click()
  await page.getByRole('radio').first().check()
  await page.getByRole('button', { name: /submit/i }).click()
  await expect(page.getByText(/score|submitted/i)).toBeVisible()
})

test('admin creates and publishes a module', async ({ page }) => {
  test.skip(!adminEmail || !adminPassword, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD')

  await page.goto('/login')
  await page.getByLabel(/email/i).fill(adminEmail)
  await page.getByLabel(/password/i).fill(adminPassword)
  await page.getByRole('button', { name: /sign in/i }).click()

  await page.getByRole('link', { name: /modules|review/i }).first().click()
  await page.getByRole('button', { name: /new module/i }).click()
  await page.getByLabel(/title/i).fill('Flood Evacuation Basics')
  await page.getByRole('button', { name: /save/i }).click()
  await page.getByRole('button', { name: /publish/i }).click()
  await expect(page.getByText(/published/i)).toBeVisible()
})
