import { test, expect } from '@playwright/test';
import { API_URL, getAdminToken, getTokenForRole } from '../helpers/auth';
import { createCustomerData, USERS, INVALID_TEST_DATA } from './fixtures/test-data';

test.describe('Module 3: Customer Management', () => {
  test('CUST-01: Customer API requires authentication', async ({ request }) => {
    expect((await request.get(`${API_URL}/customers`)).status()).toBe(401);
  });

  test('CUST-02: Customers can be listed with pagination', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/customers?page=1&limit=5`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeLessThanOrEqual(5);
    expect(body.pagination.page).toBe(1);
    expect(body.pagination.limit).toBe(5);
    expect(body.pagination.total).toBeGreaterThanOrEqual(body.data.length);
  });

  test('CUST-03: Customer search returns matching records', async ({ request }) => {
    const token = await getAdminToken(request);
    const customer = createCustomerData('Search Customer');
    const createResponse = await request.post(`${API_URL}/customers`, {
      headers: { Authorization: `Bearer ${token}` }, data: customer,
    });
    expect(createResponse.status()).toBe(201);
    const searchResponse = await request.get(`${API_URL}/customers?search=${encodeURIComponent(customer.name.split(' ').pop()!)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(searchResponse.status()).toBe(200);
    const body = await searchResponse.json();
    expect(body.data.some((item: { name: string }) => item.name === customer.name)).toBe(true);
  });

  test('CUST-04: Customer can be created and retrieved', async ({ request }) => {
    const token = await getAdminToken(request);
    const customer = createCustomerData('Test Customer');
    const createResponse = await request.post(`${API_URL}/customers`, {
      headers: { Authorization: `Bearer ${token}` }, data: customer,
    });
    expect(createResponse.status()).toBe(201);
    const created = (await createResponse.json()).data;
    expect(created.id).toBeTruthy();
    expect(created.name).toBe(customer.name);
    const getResponse = await request.get(`${API_URL}/customers/${created.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(getResponse.status()).toBe(200);
    const fetched = (await getResponse.json()).data;
    expect(fetched.id).toBe(created.id);
    expect(fetched.email).toBe(customer.email);
    expect(Array.isArray(fetched.followUps)).toBe(true);
  });

  test('CUST-05: Customer details can be updated', async ({ request }) => {
    const token = await getAdminToken(request);
    const customer = createCustomerData('Before Update', { status: 'LEAD', notes: 'Original test note' });
    const createResponse = await request.post(`${API_URL}/customers`, {
      headers: { Authorization: `Bearer ${token}` }, data: customer,
    });
    expect(createResponse.status()).toBe(201);
    const customerId = (await createResponse.json()).data.id;
    const updatedName = `After Update ${customer.name.split(' ').pop()}`;
    const updateResponse = await request.put(`${API_URL}/customers/${customerId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { name: updatedName, notes: 'Updated by Playwright' },
    });
    expect(updateResponse.status()).toBe(200);
    const updated = (await updateResponse.json()).data;
    expect(updated.name).toBe(updatedName);
    expect(updated.notes).toBe('Updated by Playwright');
  });

  test('CUST-06: Missing customer returns 404', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/customers/${INVALID_TEST_DATA.nonexistentId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(404);
  });

  test('CUST-07: Accounts role cannot create customers', async ({ request }) => {
    const token = await getTokenForRole(request, USERS.accounts.email);
    const response = await request.post(`${API_URL}/customers`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { name: 'Unauthorized Customer' },
    });
    expect(response.status()).toBe(403);
  });

  test('CUST-08: Customer page loads in the browser', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(USERS.admin.email);
    await page.getByLabel(/password/i).fill(USERS.admin.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.getByRole('link', { name: /customers/i }).click();
    await expect(page.getByRole('heading', { name: /customers/i }).first()).toBeVisible();
  });
});
