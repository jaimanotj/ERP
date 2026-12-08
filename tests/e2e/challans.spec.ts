import { test, expect } from '@playwright/test';
import { API_URL, getAdminToken, getTokenForRole } from '../helpers/auth';
import { CHALLAN_SCENARIOS, createCustomerData, createProductData, USERS, INVALID_TEST_DATA } from './fixtures/test-data';

async function createCustomer(request: import('@playwright/test').APIRequestContext, token: string) {
  const response = await request.post(`${API_URL}/customers`, {
    headers: { Authorization: `Bearer ${token}` }, data: createCustomerData('Challan Customer'),
  });
  expect(response.status(), 'Challan test customer should be created').toBe(201);
  return (await response.json()).data;
}

async function createProduct(
  request: import('@playwright/test').APIRequestContext,
  token: string,
  stock = 20,
  unitPrice = 100,
) {
  const product = createProductData('Challan Product', { currentStock: stock, unitPrice, minStock: 1, warehouseLocation: 'TEST-CH' });
  product.sku = `CH-${product.sku.slice(3)}`;
  const response = await request.post(`${API_URL}/products`, {
    headers: { Authorization: `Bearer ${token}` }, data: product,
  });
  expect(response.status(), 'Challan test product should be created').toBe(201);
  return (await response.json()).data;
}

async function createDraftChallan(
  request: import('@playwright/test').APIRequestContext,
  token: string,
  customerId: number,
  productId: number,
  quantity: number,
) {
  const response = await request.post(`${API_URL}/challans`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { customerId, items: [{ productId, quantity }] },
  });
  expect(response.status(), 'Draft challan should be created').toBe(201);
  return (await response.json()).data;
}

async function getProduct(request: import('@playwright/test').APIRequestContext, token: string, productId: number) {
  const response = await request.get(`${API_URL}/products/${productId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.status()).toBe(200);
  return (await response.json()).data;
}

test.describe('Module 6 - Sales Challans', () => {
  test('CH-01: Challan list requires authentication', async ({ request }) => {
    expect((await request.get(`${API_URL}/challans`)).status()).toBe(401);
  });

  test('CH-02: Admin can retrieve challan list', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/challans`, { headers: { Authorization: `Bearer ${token}` } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('CH-03: Admin can retrieve an existing challan', async ({ request }) => {
    const token = await getAdminToken(request);
    const customer = await createCustomer(request, token);
    const product = await createProduct(request, token);
    const challan = await createDraftChallan(request, token, customer.id, product.id, 2);
    const response = await request.get(`${API_URL}/challans/${challan.id}`, { headers: { Authorization: `Bearer ${token}` } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.id).toBe(challan.id);
    expect(body.data.status).toBe('DRAFT');
  });

  test('CH-04: A nonexistent challan returns 404', async ({ request }) => {
    const token = await getAdminToken(request);
    const response = await request.get(`${API_URL}/challans/${INVALID_TEST_DATA.nonexistentId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(404);
  });

  test('CH-05: Creating a challan creates a draft', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = CHALLAN_SCENARIOS.normal;
    const customer = await createCustomer(request, token);
    const product = await createProduct(request, token, scenario.startingStock, scenario.unitPrice);
    const challan = await createDraftChallan(request, token, customer.id, product.id, scenario.quantity);
    expect(challan.status).toBe('DRAFT');
    expect(challan.customerId).toBe(customer.id);
    expect(challan.totalQuantity).toBe(scenario.quantity);
    expect(Number(challan.totalAmount)).toBe(scenario.quantity * scenario.unitPrice);
    expect(challan.items).toHaveLength(1);
  });

  test('CH-06: Creating a draft does not deduct stock', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = CHALLAN_SCENARIOS.confirm;
    const customer = await createCustomer(request, token);
    const product = await createProduct(request, token, scenario.startingStock);
    await createDraftChallan(request, token, customer.id, product.id, scenario.quantity);
    expect(Number((await getProduct(request, token, product.id)).currentStock)).toBe(scenario.startingStock);
  });

  test('CH-07: Confirming a draft deducts stock', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = CHALLAN_SCENARIOS.confirm;
    const customer = await createCustomer(request, token);
    const product = await createProduct(request, token, scenario.startingStock);
    const challan = await createDraftChallan(request, token, customer.id, product.id, scenario.quantity);
    const response = await request.post(`${API_URL}/challans/${challan.id}/confirm`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('CONFIRMED');
    expect(Number((await getProduct(request, token, product.id)).currentStock)).toBe(scenario.expectedStock);
  });

  test('CH-08: Insufficient stock prevents confirmation and preserves stock', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = CHALLAN_SCENARIOS.insufficientStock;
    const customer = await createCustomer(request, token);
    const product = await createProduct(request, token, scenario.startingStock);
    const challan = await createDraftChallan(request, token, customer.id, product.id, scenario.quantity);
    const response = await request.post(`${API_URL}/challans/${challan.id}/confirm`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.message).toMatch(/insufficient stock/i);
    expect(Number((await getProduct(request, token, product.id)).currentStock)).toBe(scenario.startingStock);
    const challanResponse = await request.get(`${API_URL}/challans/${challan.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect((await challanResponse.json()).data.status).toBe('DRAFT');
  });

  test('CH-09: A draft challan can be cancelled', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = CHALLAN_SCENARIOS.cancel;
    const customer = await createCustomer(request, token);
    const product = await createProduct(request, token, scenario.startingStock);
    const challan = await createDraftChallan(request, token, customer.id, product.id, scenario.quantity);
    const response = await request.post(`${API_URL}/challans/${challan.id}/cancel`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('CANCELLED');
  });

  test('CH-10: A confirmed challan cannot be confirmed again', async ({ request }) => {
    const token = await getAdminToken(request);
    const scenario = CHALLAN_SCENARIOS.confirmOnce;
    const customer = await createCustomer(request, token);
    const product = await createProduct(request, token, scenario.startingStock);
    const challan = await createDraftChallan(request, token, customer.id, product.id, scenario.quantity);
    const firstResponse = await request.post(`${API_URL}/challans/${challan.id}/confirm`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(firstResponse.status()).toBe(200);
    const secondResponse = await request.post(`${API_URL}/challans/${challan.id}/confirm`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(secondResponse.status()).toBe(400);
    expect(Number((await getProduct(request, token, product.id)).currentStock)).toBe(scenario.expectedStock);
  });

  test('CH-11: Creating a challan for a nonexistent customer is rejected', async ({ request }) => {
    const token = await getAdminToken(request);
    const product = await createProduct(request, token);
    const response = await request.post(`${API_URL}/challans`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { customerId: INVALID_TEST_DATA.nonexistentId, items: [{ productId: product.id, quantity: 1 }] },
    });
    expect(response.status()).toBe(404);
    expect((await response.json()).success).toBe(false);
  });

  test('CH-12: Accounts cannot create challans', async ({ request }) => {
    const token = await getTokenForRole(request, USERS.accounts.email);
    const response = await request.post(`${API_URL}/challans`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { customerId: INVALID_TEST_DATA.nonexistentId, items: [{ productId: INVALID_TEST_DATA.nonexistentId, quantity: 1 }] },
    });
    expect(response.status()).toBe(403);
  });

  test('CH-13: Sales Challans page displays the main sections', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(USERS.admin.email);
    await page.getByLabel('Password').fill(USERS.admin.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/(?:dashboard)?(?:\?.*)?$/);
    await page.getByRole('link', { name: /challans/i }).click();
    await expect(page.getByRole('heading', { name: 'Sales Challans' })).toBeVisible();
    await expect(page.getByText('Create Sales Challan')).toBeVisible();
  });
});
