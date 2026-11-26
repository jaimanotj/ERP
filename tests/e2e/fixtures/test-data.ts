import { randomInt, randomUUID } from 'node:crypto';

export const USERS = {
  admin: { email: 'admin@example.com', password: 'Password123!' },
  sales: { email: 'sales@example.com', password: 'Password123!' },
  warehouse: { email: 'warehouse@example.com', password: 'Password123!' },
  accounts: { email: 'accounts@example.com', password: 'Password123!' },
} as const;

export type UserRole = keyof typeof USERS;

/** Use stable invalid inputs for deterministic validation tests. */
export const INVALID_TEST_DATA = {
  password: 'Incorrect-Password-For-Test!',
  token: 'invalid.test.token',
  email: 'not-an-email',
  nonexistentId: 999999999,
};

/** Generate unique values so repeated runs do not collide with old records. */
export function uniqueSuffix(): string {
  return randomUUID().replace(/-/g, '').slice(0, 16);
}

export type ProductTestData = {
  name: string;
  sku: string;
  category: string;
  unitPrice: number;
  currentStock: number;
  minStock: number;
  warehouseLocation: string;
};

export function createProductData(
  label = 'Playwright Product',
  overrides: Partial<ProductTestData> = {},
): ProductTestData {
  const id = uniqueSuffix();
  return {
    name: `${label} ${id}`,
    sku: `PW-${id}`,
    category: 'Testing',
    unitPrice: 100,
    currentStock: 10,
    minStock: 2,
    warehouseLocation: 'PW-TEST',
    ...overrides,
  };
}

export type CustomerTestData = {
  name: string;
  mobile: string;
  email: string;
  businessName: string;
  type: 'WHOLESALE' | 'RETAIL';
  status: 'ACTIVE' | 'LEAD' | 'INACTIVE';
  address: string;
  notes: string;
};

export function createCustomerData(
  label = 'Playwright Customer',
  overrides: Partial<CustomerTestData> = {},
): CustomerTestData {
  const id = uniqueSuffix();
  // A numeric, ten-digit mobile value generated independently for each record.
  const mobile = `9${randomInt(100_000_000, 1_000_000_000)}`;
  return {
    name: `${label} ${id}`,
    mobile,
    email: `pw-${id}@example.com`,
    businessName: `${label} Business ${id}`,
    type: 'WHOLESALE',
    status: 'ACTIVE',
    address: 'Bengaluru',
    notes: 'Created by Playwright automated tests',
    ...overrides,
  };
}

/** Known numeric values used by stock/challan scenarios. */
export const INVENTORY_SCENARIOS = {
  lowStock: { currentStock: 2, minStock: 2 },
  addStock: { startingStock: 10, addQuantity: 5, expectedStock: 15 },
  removeStock: { startingStock: 10, removeQuantity: 3, expectedStock: 7 },
  insufficientStock: { startingStock: 3, requestedQuantity: 4 },
};

export const CHALLAN_SCENARIOS = {
  normal: { startingStock: 20, quantity: 3, unitPrice: 100 },
  confirm: { startingStock: 20, quantity: 5, expectedStock: 15 },
  insufficientStock: { startingStock: 3, quantity: 5 },
  cancel: { startingStock: 10, quantity: 2 },
  confirmOnce: { startingStock: 10, quantity: 2, expectedStock: 8 },
};
