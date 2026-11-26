import { test, expect } from '@playwright/test';
import { API_URL, getAdminToken, getTokenForRole } from '../helpers/auth';
import { createProductData, USERS } from './fixtures/test-data';

test.describe('Module 4: Product Management', () => {
  test('PROD-01: Product API requires authentication', async ({ request }) => {
    expect((await request.get(`${API_URL}/products`)).status()).toBe(401);
  });

  test('PROD-02: Products can be listed with pagination', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/products?page=1&limit=5`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeLessThanOrEqual(5);
    expect(body.pagination.page).toBe(1);
    expect(body.pagination.limit).toBe(5);
  });

  test('PROD-03: Product search returns matching records', async ({ request }) => {
    const token = await getAdminToken(request);
    const product = createProductData('Search Product');
    product.sku = `SEARCH-${product.sku.slice(3)}`;
    const createResponse = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(createResponse.status()).toBe(201);
    const searchTerm = product.sku.slice('SEARCH-'.length);
    const searchResponse = await request.get(`${API_URL}/products?search=${encodeURIComponent(searchTerm)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(searchResponse.status()).toBe(200);
    const body = await searchResponse.json();
    expect(body.data.some((item: { sku: string }) => item.sku === product.sku)).toBe(true);
  });

  test('PROD-04: Product can be created and retrieved', async ({ request }) => {
    const token = await getAdminToken(request);
    const product = createProductData('Test Product', { unitPrice: 499, currentStock: 20, minStock: 5 });
    product.sku = `TEST-${product.sku.slice(3)}`;
    const createResponse = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(createResponse.status()).toBe(201);
    const created = (await createResponse.json()).data;
    expect(created.id).toBeTruthy();
    expect(created.sku).toBe(product.sku);
    const getResponse = await request.get(`${API_URL}/products/${created.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(getResponse.status()).toBe(200);
    const fetched = (await getResponse.json()).data;
    expect(fetched.id).toBe(created.id);
    expect(fetched.name).toBe(product.name);
    expect(Number(fetched.currentStock)).toBe(20);
  });

  test('PROD-05: Product details can be updated', async ({ request }) => {
    const token = await getAdminToken(request);
    const product = createProductData('Before Update', { unitPrice: 100, currentStock: 10 });
    product.sku = `UPDATE-${product.sku.slice(3)}`;
    const createResponse = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(createResponse.status()).toBe(201);
    const productId = (await createResponse.json()).data.id;
    const updatedName = `After Update ${product.name.split(' ').pop()}`;
    const updateResponse = await request.put(`${API_URL}/products/${productId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { name: updatedName, unitPrice: 150 },
    });
    expect(updateResponse.status()).toBe(200);
    const updated = (await updateResponse.json()).data;
    expect(updated.name).toBe(updatedName);
    expect(Number(updated.unitPrice)).toBe(150);
  });

  test('PROD-06: Duplicate SKU is rejected', async ({ request }) => {
    const token = await getAdminToken(request);
    const product = createProductData('Duplicate SKU Test');
    product.sku = `DUP-${product.sku.slice(3)}`;
    const firstResponse = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(firstResponse.status()).toBe(201);
    const duplicateResponse = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(duplicateResponse.status()).toBeGreaterThanOrEqual(400);
    expect(duplicateResponse.status()).toBeLessThan(500);
  });

  test('PROD-07: Sales role cannot create products', async ({ request }) => {
    const token = await getTokenForRole(request, USERS.sales.email);
    const product = createProductData('Unauthorized Product', { currentStock: 0, minStock: 1 });
    product.sku = `UNAUTH-${product.sku.slice(3)}`;
    const response = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(response.status()).toBe(403);
  });

  test('PROD-08: Product update cannot change stock directly', async ({ request }) => {
    const token = await getAdminToken(request);
    const product = createProductData('Stock Protection', { currentStock: 10 });
    product.sku = `STOCK-${product.sku.slice(3)}`;
    const createResponse = await request.post(`${API_URL}/products`, {
      headers: { Authorization: `Bearer ${token}` }, data: product,
    });
    expect(createResponse.status()).toBe(201);
    const productId = (await createResponse.json()).data.id;
    const updateResponse = await request.put(`${API_URL}/products/${productId}`, {
      headers: { Authorization: `Bearer ${token}` }, data: { currentStock: 999 },
    });
    expect(updateResponse.status()).toBe(200);
    const getResponse = await request.get(`${API_URL}/products/${productId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(getResponse.status()).toBe(200);
    expect(Number((await getResponse.json()).data.currentStock)).toBe(10);
  });

  test('PROD-09: Product page loads in the browser', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(USERS.admin.email);
    await page.getByLabel(/password/i).fill(USERS.admin.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.getByRole('link', { name: /products/i }).click();
    await expect(page.getByRole('heading', { name: /products/i }).first()).toBeVisible();
  });
});
