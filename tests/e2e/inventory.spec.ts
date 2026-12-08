import { test, expect } from '@playwright/test';
import { API_URL, getAdminToken, getTokenForRole } from '../helpers/auth';
import { createProductData, INVENTORY_SCENARIOS, USERS, INVALID_TEST_DATA } from './fixtures/test-data';

async function createTestProduct(
  request: import('@playwright/test').APIRequestContext,
  token: string,
  initialStock = 10,
) {
  const product = createProductData('Inventory Test', { currentStock: initialStock, minStock: 2, warehouseLocation: 'TEST-INV' });
  product.sku = `INV-${product.sku.slice(3)}`;
  const response = await request.post(`${API_URL}/products`, {
    headers: { Authorization: `Bearer ${token}` }, data: product,
  });
  expect(response.status(), 'Test product should be created successfully').toBe(201);
  return (await response.json()).data;
}

test.describe('Module 5 - Inventory Management', () => {
  test('INV-01: Inventory requires authentication', async ({ request }) => {
    expect((await request.get(`${API_URL}/inventory`)).status()).toBe(401);
  });

  test('INV-02: Admin can retrieve inventory', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/inventory`, { headers: { Authorization: `Bearer ${token}` } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('INV-03: Inventory calculates low-stock status correctly', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = INVENTORY_SCENARIOS.lowStock;
    const product = await createTestProduct(request, token, scenario.currentStock);
    const response = await request.get(`${API_URL}/inventory`, { headers: { Authorization: `Bearer ${token}` } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    const inventoryProduct = body.data.find((item: { id: number }) => item.id === product.id);
    expect(inventoryProduct).toBeTruthy();
    expect(inventoryProduct.currentStock).toBe(scenario.currentStock);
    expect(inventoryProduct.minStock).toBe(scenario.minStock);
    expect(inventoryProduct.lowStock).toBe(true);
  });

  test('INV-04: Admin can retrieve stock movement history', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/inventory/movements`, { headers: { Authorization: `Bearer ${token}` } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('INV-05: Adding stock increases inventory and records a movement', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = INVENTORY_SCENARIOS.addStock;
    const product = await createTestProduct(request, token, scenario.startingStock);
    const response = await request.post(`${API_URL}/inventory/${product.id}/stock`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { quantity: scenario.addQuantity, type: 'IN', reason: 'Playwright inventory test' },
    });
    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.updated.currentStock).toBe(scenario.expectedStock);
    expect(body.data.movement.type).toBe('IN');
    expect(body.data.movement.quantity).toBe(scenario.addQuantity);
    const inventoryResponse = await request.get(`${API_URL}/inventory`, { headers: { Authorization: `Bearer ${token}` } });
    const inventoryBody = await inventoryResponse.json();
    const updatedProduct = inventoryBody.data.find((item: { id: number }) => item.id === product.id);
    expect(updatedProduct.currentStock).toBe(scenario.expectedStock);
  });

  test('INV-06: Removing stock decreases inventory and records a movement', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = INVENTORY_SCENARIOS.removeStock;
    const product = await createTestProduct(request, token, scenario.startingStock);
    const response = await request.post(`${API_URL}/inventory/${product.id}/stock`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { quantity: scenario.removeQuantity, type: 'OUT', reason: 'Playwright inventory test' },
    });
    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.updated.currentStock).toBe(scenario.expectedStock);
    expect(body.data.movement.type).toBe('OUT');
    expect(body.data.movement.quantity).toBe(scenario.removeQuantity);
  });

  test('INV-07: Removing more stock than available is rejected', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = INVENTORY_SCENARIOS.insufficientStock;
    const product = await createTestProduct(request, token, scenario.startingStock);
    const response = await request.post(`${API_URL}/inventory/${product.id}/stock`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { quantity: scenario.requestedQuantity, type: 'OUT', reason: 'Insufficient stock test' },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).success).toBe(false);
    const inventoryResponse = await request.get(`${API_URL}/inventory`, { headers: { Authorization: `Bearer ${token}` } });
    const inventoryBody = await inventoryResponse.json();
    const unchangedProduct = inventoryBody.data.find((item: { id: number }) => item.id === product.id);
    expect(unchangedProduct.currentStock).toBe(scenario.startingStock);
  });

  test('INV-08: Sales cannot adjust stock', async ({ request }) => {
    const adminToken = await getAdminToken(request);
    const product = await createTestProduct(request, adminToken, 10);
    const salesToken = await getTokenForRole(request, USERS.sales.email);
    const response = await request.post(`${API_URL}/inventory/${product.id}/stock`, {
      headers: { Authorization: `Bearer ${salesToken}` },
      data: { quantity: 1, type: 'IN', reason: 'Permission test' },
    });
    expect(response.status()).toBe(403);
  });

  test('INV-09: Adjusting stock for a nonexistent product is rejected', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.post(`${API_URL}/inventory/${INVALID_TEST_DATA.nonexistentId}/stock`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { quantity: 1, type: 'IN', reason: 'Nonexistent product test' },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).success).toBe(false);
  });

  test('INV-10: Inventory page displays stock and movement sections', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(USERS.admin.email);
    await page.getByLabel('Password').fill(USERS.admin.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/(?:dashboard)?(?:\?.*)?$/);
    await page.getByRole('link', { name: /inventory/i }).click();
    await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible();
    await expect(page.locator('.panel-title').getByText('Current Stock', { exact: true })).toBeVisible();
    await expect(page.getByText('Stock Movement History')).toBeVisible();
  });
});
