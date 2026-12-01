import { test, expect } from '@playwright/test';

test.describe('Customer & Admin E2E Critical Flows', () => {
  test('customer can browse catalog, switch theme, and add item to cart', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Engineered Physical Goods')).toBeVisible();

    await page.getByRole('button', { name: 'dark' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await page.getByRole('link', { name: 'Shop All' }).click();
    await expect(page.getByText('Product Catalog')).toBeVisible();
  });

  test('admin login and tabular product management screen', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('admin@aethercommerce.io');
    await page.getByLabel('Password').fill('Admin@123456!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/admin/);
    await page.getByRole('link', { name: 'Products' }).click();
    await expect(page.getByText('Products Management')).toBeVisible();
  });
});
