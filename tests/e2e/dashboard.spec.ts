import { test, expect } from '@playwright/test';
import { API_URL, getAdminToken } from '../helpers/auth';
import { USERS } from './fixtures/test-data';

const numericDashboardFields = [
  'customers', 'activeCustomers', 'leadCustomers', 'inactiveCustomers',
  'products', 'lowStock', 'challans', 'draftChallans', 'confirmedChallans',
  'cancelledChallans', 'totalSalesAmount', 'todaySalesAmount',
  'todayFollowUps', 'upcomingFollowUps', 'overdueFollowUps',
] as const;

test.describe('Module 2: Dashboard', () => {
  test('DASH-01: Dashboard API requires authentication', async ({ request }) => {
    expect((await request.get(`${API_URL}/dashboard`)).status()).toBe(401);
  });

  test('DASH-02: Dashboard returns the expected metrics', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeTruthy();
    for (const field of numericDashboardFields) {
      expect(typeof body.data[field], `${field} should be numeric`).toBe('number');
      expect(body.data[field]).toBeGreaterThanOrEqual(0);
    }
    expect(Array.isArray(body.data.recentChallans)).toBe(true);
    expect(Array.isArray(body.data.lowStockProducts)).toBe(true);
    expect(Array.isArray(body.data.recentCustomers)).toBe(true);
  });

  test('DASH-03: Customer status metrics are consistent', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const { data } = await response.json();
    expect(data.activeCustomers).toBeLessThanOrEqual(data.customers);
    expect(data.leadCustomers).toBeLessThanOrEqual(data.customers);
    expect(data.inactiveCustomers).toBeLessThanOrEqual(data.customers);
    expect(data.activeCustomers + data.leadCustomers + data.inactiveCustomers).toBe(data.customers);
  });

  test('DASH-04: Dashboard displays its main sections', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(USERS.admin.email);
    await page.getByLabel(/password/i).fill(USERS.admin.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('Total Customers')).toBeVisible();
    await expect(page.getByText('Total Products')).toBeVisible();
    await expect(page.getByText('Low Stock')).toBeVisible();
    await expect(page.getByText('Total Challans')).toBeVisible();
    await expect(page.getByText('Recent Challans')).toBeVisible();
  });
});
