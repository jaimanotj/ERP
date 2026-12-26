import { expect, type APIRequestContext } from '@playwright/test';
import { USERS } from '../e2e/fixtures/test-data';

export const API_URL = process.env.ERP_API_URL ?? process.env.VITE_API_URL ?? 'http://localhost:5000/api';

const adminEmail = process.env.ERP_TEST_EMAIL ?? USERS.admin.email;
const adminPassword = process.env.ERP_TEST_PASSWORD ?? USERS.admin.password;

export async function getAdminToken(request: APIRequestContext): Promise<string> {
  const response = await request.post(`${API_URL}/auth/login`, {
    data: { email: adminEmail, password: adminPassword },
  });

  expect(response.status(), 'Admin login should succeed').toBe(200);
  const body = await response.json();
  expect(body.token, 'Login response should include a token').toBeTruthy();
  return body.token as string;
}

export async function getTokenForRole(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  const knownUser = Object.values(USERS).find((user) => user.email === email);
  const password = knownUser?.password ?? process.env.ERP_TEST_PASSWORD ?? USERS.admin.password;
  const response = await request.post(`${API_URL}/auth/login`, {
    data: { email, password },
  });

  expect(response.status(), `Login should succeed for ${email}`).toBe(200);
  const body = await response.json();
  expect(body.token, `Login response should include a token for ${email}`).toBeTruthy();
  return body.token as string;
}
