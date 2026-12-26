import { test, expect, type APIRequestContext } from '@playwright/test';
import { API_URL } from '../helpers/auth';
import { INVALID_TEST_DATA, USERS } from './fixtures/test-data';

async function loginViaApi(
  request: APIRequestContext,
  email: string = USERS.admin.email,
  password: string = USERS.admin.password
) {
  return request.post(`${API_URL}/auth/login`, { data: { email, password } });
}

async function getLoginToken(request: APIRequestContext) {
  const response = await loginViaApi(request);
  expect(response.status(), `Login failed with HTTP ${response.status()}`).toBe(200);
  const body = await response.json();
  expect(body.token).toBeTruthy();
  return body.token as string;
}

test.describe('Module 1: Authentication and Authorization', () => {
  test('AUTH-01: Login with valid credentials', async ({ request, page }) => {
    const apiResponse = await loginViaApi(request);
    expect(apiResponse.status()).toBe(200);
    const apiBody = await apiResponse.json();
    expect(apiBody.token).toBeTruthy();
    expect(apiBody.user).toBeTruthy();
    expect(apiBody.user.email).toBe(USERS.admin.email);

    await page.goto('/login');
    await page.getByLabel(/email/i).fill(USERS.admin.email);
    await page.getByLabel(/password/i).fill(USERS.admin.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('AUTH-02: Login with an incorrect password is rejected', async ({ request, page }) => {
    const response = await loginViaApi(request, USERS.admin.email, INVALID_TEST_DATA.password);
    expect(response.status()).toBeGreaterThanOrEqual(400);
    expect(response.status()).toBeLessThan(500);

    await page.goto('/login');
    await page.getByLabel(/email/i).fill(USERS.admin.email);
    await page.getByLabel(/password/i).fill(INVALID_TEST_DATA.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
  });

  test('AUTH-03: Missing and invalid login inputs are rejected', async ({ request, page }) => {
    const cases = [
      { email: '', password: USERS.admin.password },
      { email: USERS.admin.email, password: '' },
      { email: INVALID_TEST_DATA.email, password: USERS.admin.password },
      { email: '', password: '' },
    ];

    for (const credentials of cases) {
      const response = await request.post(`${API_URL}/auth/login`, { data: credentials });
      expect(response.status(), `Unexpected status for email="${credentials.email}"`).toBeGreaterThanOrEqual(400);
      expect(response.status()).toBeLessThan(500);
    }

    await page.goto('/login');
    await page.getByLabel(/email/i).fill('');
    await page.getByLabel(/password/i).fill('');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
    await expect(page.locator('.alert.error')).toBeVisible();
  });

  test('AUTH-04: Authenticated user can retrieve their profile', async ({ request }) => {
    const token = await getLoginToken(request);
    const response = await request.get(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    const user = body.user ?? body;
    expect(user.email).toBe(USERS.admin.email);
    expect(user.role).toBeTruthy();
  });

  test('AUTH-05: Protected profile endpoint rejects a missing or invalid token', async ({ request }) => {
    const missingTokenResponse = await request.get(`${API_URL}/auth/me`);
    expect(missingTokenResponse.status()).toBe(401);
    const invalidTokenResponse = await request.get(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${INVALID_TEST_DATA.token}` },
    });
    expect(invalidTokenResponse.status()).toBe(401);
  });

  test('AUTH-06: Accounts role cannot create customers', async ({ request }) => {
    const loginResponse = await loginViaApi(request, USERS.accounts.email, USERS.accounts.password);
    expect(loginResponse.status()).toBe(200);
    const loginBody = await loginResponse.json();
    expect(loginBody.token).toBeTruthy();

    const response = await request.post(`${API_URL}/customers`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
      data: {},
    });
    expect(response.status()).toBe(403);
    const body = await response.json();
    expect(body.message).toBe('You do not have permission');
  });

  test('AUTH-07: Logout clears the authenticated session', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(USERS.admin.email);
    await page.getByLabel(/password/i).fill(USERS.admin.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).not.toHaveURL(/\/login(?:[/?#]|$)/);
    await page.getByRole('button', { name: /logout|sign out/i }).click();
    await expect(page).toHaveURL(/\/login(?:[/?#]|$)/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });
});
