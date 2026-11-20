import { expect, test } from '@playwright/test';

test('redirige al inicio de sesión cuando no hay un usuario autenticado', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('ion-segment-button[value="ingresar"]')).toBeVisible();
});
