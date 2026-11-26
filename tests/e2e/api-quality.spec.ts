import { test, expect } from '@playwright/test';
import { API_URL, getAdminToken, getTokenForRole } from '../helpers/auth';
import { createProductData, USERS, INVALID_TEST_DATA } from './fixtures/test-data';

test.describe('Module 7 - API Quality', () => {
  test('API-01: Protected product endpoint rejects missing authentication', async ({ request }) => {
    expect((await request.get(`${API_URL}/products`)).status()).toBe(401);
  });

  test('API-02: Protected product endpoint rejects an invalid token', async ({ request }) => {
    const response = await request.get(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${INVALID_TEST_DATA.token}` },
    });
    expect(response.status()).toBe(401);
  });

  test('API-03: A nonexistent customer returns 404', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/customers/${INVALID_TEST_DATA.nonexistentId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(404);
  });

  test('API-04: A nonexistent product returns 404', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/products/${INVALID_TEST_DATA.nonexistentId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(404);
  });

  test('API-05: Invalid product ID is rejected', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/products/not-a-number`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBeGreaterThanOrEqual(400);
    expect(response.status()).toBeLessThan(500);
  });

  test('API-06: Invalid customer ID is rejected', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/customers/not-a-number`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBeGreaterThanOrEqual(400);
    expect(response.status()).toBeLessThan(500);
  });

  test('API-07: Duplicate SKU returns 409 Conflict', async ({ request }) => {
    const token = await getAdminToken(request);
    const product = createProductData('API Quality Product');
    product.sku = `API-${product.sku.slice(3)}`;
    const firstResponse = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(firstResponse.status()).toBe(201);
    const duplicateResponse = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(duplicateResponse.status()).toBe(409);
    const body = await duplicateResponse.json();
    expect(body.success).toBe(false);
    expect(body.message).toMatch(/SKU already exists/i);
  });

  test('API-08: Successful product responses follow the API envelope', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('data');
    expect(Array.isArray(body.data)).toBe(true);
    expect(body).toHaveProperty('pagination');
    expect(body.pagination).toHaveProperty('page');
    expect(body.pagination).toHaveProperty('limit');
    expect(body.pagination).toHaveProperty('total');
  });

  test('API-09: Sales cannot create products', async ({ request }) => {
    const token = await getTokenForRole(request, USERS.sales.email);
    const product = createProductData('Unauthorized Product', { currentStock: 0, minStock: 0 });
    product.sku = `NOAUTH-${product.sku.slice(3)}`;
    const response = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(response.status()).toBe(403);
  });

  test('API-10: Product pagination respects requested page and limit', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/products?page=1&limit=5`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.pagination.page).toBe(1);
    expect(body.pagination.limit).toBe(5);
    expect(body.data.length).toBeLessThanOrEqual(5);
  });
});
