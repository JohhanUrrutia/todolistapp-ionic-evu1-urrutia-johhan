import { expect, test, type Page } from '@playwright/test';

const clave = 'clave1234';

test.use({ geolocation: { latitude: -53.1638, longitude: -70.9171 }, permissions: ['geolocation'] });

async function enviar(page: Page, modo: 'registrar' | 'ingresar', correo: string, contrasena = clave) {
  await page.goto('/login');
  await page.locator(`ion-segment-button[value="${modo}"]`).click();
  await page.locator('ion-input[type="email"] input').fill(correo);
  await page.locator('ion-input[type="password"] input').fill(contrasena);
  await page.locator('ion-button', { hasText: modo === 'registrar' ? 'Crear cuenta' : 'Ingresar' }).click();
}

async function crearTarea(page: Page, titulo: string, descripcion: string) {
  await page.locator('ion-button', { hasText: 'Agregar tarea' }).click();
  await page.locator('ion-input[label="Título"] input').fill(titulo);
  await page.locator('ion-input[label="Descripción"] input').fill(descripcion);
  await expect(page.getByText('Ubicación geográfica: -53.16380')).toBeVisible();
  await page.locator('ion-button', { hasText: 'Guardar' }).click();
}

test('protege las rutas privadas cuando no hay sesión', async ({ page }) => {
  for (const ruta of ['/home', '/agregar-tarea', '/editar-tarea/123']) {
    await page.goto(ruta);
    await expect(page).toHaveURL(/\/login$/);
  }
});

test('no guarda contraseñas ni tareas en texto plano y no ejecuta código inyectado', async ({ page }) => {
  const ataque = '<img src=x onerror="window.atacado=1">';
  await enviar(page, 'registrar', 'seguridad@prueba.cl');
  await expect(page).toHaveURL(/\/home$/);
  await crearTarea(page, ataque, 'Dato confidencial');
  await expect(page.getByText(ataque)).toBeVisible();
  expect(await page.evaluate(() => (window as { atacado?: number }).atacado)).toBeUndefined();
  const almacenado = await page.evaluate(() => JSON.stringify(localStorage));
  expect(almacenado).toContain('tareas_');
  expect(almacenado).not.toContain(clave);
  expect(almacenado).not.toContain('Dato confidencial');
  expect(almacenado).not.toContain('-53.16');
});

test('cierra la sesión al recargar y solo el dueño puede ver sus tareas', async ({ page }) => {
  await enviar(page, 'registrar', 'ana@prueba.cl');
  await crearTarea(page, 'Tarea de Ana', 'privada');
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  await enviar(page, 'registrar', 'luis@prueba.cl');
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByText('Tarea de Ana')).toHaveCount(0);
  await page.locator('ion-button', { hasText: 'Salir' }).click();
  await enviar(page, 'ingresar', 'ana@prueba.cl');
  await expect(page.getByText('Tarea de Ana')).toBeVisible();
});

test('rechaza credenciales incorrectas y bloquea tras varios intentos', async ({ page }) => {
  await enviar(page, 'registrar', 'bloqueo@prueba.cl');
  await page.locator('ion-button', { hasText: 'Salir' }).click();
  for (let i = 0; i < 5; i++) {
    await enviar(page, 'ingresar', 'bloqueo@prueba.cl', 'incorrecta1');
    await expect(page.getByText('Correo o contraseña incorrectos')).toBeVisible();
  }
  await enviar(page, 'ingresar', 'bloqueo@prueba.cl');
  await expect(page.getByText('Demasiados intentos fallidos')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('la política de seguridad de contenido bloquea scripts en línea', async ({ page }) => {
  await page.goto('/login');
  const ejecutado = await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.inyectado = 1';
    document.body.appendChild(script);
    return (window as { inyectado?: number }).inyectado;
  });
  expect(ejecutado).toBeUndefined();
});
