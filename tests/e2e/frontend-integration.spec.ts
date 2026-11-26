import { test, expect, type Page } from '@playwright/test';
import { USERS } from './fixtures/test-data';

async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/(?:dashboard)?(?:\?.*)?$/);
  await expect(page.getByRole('heading', { name: /dashboard/i })).toBeVisible();
}

test.describe('Module 8 - Frontend Integration', () => {
  test('UI-01: Logged-out users cannot access the dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/login/);
  });

  test('UI-02: Admin can log in and view the dashboard', async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('UI-03: Admin can navigate to Customers', async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    await page.getByRole('link', { name: /customers/i }).click();
    await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
  });

  test('UI-04: Admin can navigate to Products', async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    await page.getByRole('link', { name: /products/i }).click();
    await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();
  });

  test('UI-05: Admin can navigate to Inventory', async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    await page.getByRole('link', { name: /inventory/i }).click();
    await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible();
    await expect(page.locator('.panel-title').getByText('Current Stock', { exact: true })).toBeVisible();
  });

  test('UI-06: Admin can navigate to Sales Challans', async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    await page.getByRole('link', { name: /challans/i }).click();
    await expect(page.getByRole('heading', { name: 'Sales Challans' })).toBeVisible();
  });

  test('UI-07: Refreshing a protected page preserves the authenticated session', async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    await page.getByRole('link', { name: 'Inventory', exact: true }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
  });

  test('UI-08: Logging out clears the authenticated session', async ({ page }) => {
    await login(page, USERS.admin.email, USERS.admin.password);
    await page.getByRole('button', { name: 'Logout' }).click();
    await expect(page).toHaveURL(/login/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/login/);
  });

  test('UI-09: Sales cannot see stock adjustment controls', async ({ page }) => {
    await login(page, USERS.sales.email, USERS.sales.password);
    await page.goto('/inventory');
    await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Adjust', exact: true })).toHaveCount(0);
  });

  test('UI-10: Accounts cannot see challan creation controls', async ({ page }) => {
    await login(page, USERS.accounts.email, USERS.accounts.password);
    await page.goto('/challans');
    await expect(page.getByRole('heading', { name: 'Sales Challans', exact: true })).toBeVisible();
    await expect(page.getByText('Create Sales Challan')).toHaveCount(0);
  });
});
