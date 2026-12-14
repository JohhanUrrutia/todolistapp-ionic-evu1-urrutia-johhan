import { $, browser, expect } from '@wdio/globals';

const correo = `appium${Date.now()}@prueba.cl`;

async function contextoWeb() {
  await browser.waitUntil(async () => (await browser.getContexts()).some((c) => String(c).startsWith('WEBVIEW')), {
    timeout: 30000,
  });
  const contextos = await browser.getContexts();
  await browser.switchContext(String(contextos.find((c) => String(c).startsWith('WEBVIEW'))));
}

describe('miApp en emulador Android', () => {
  before(async () => {
    await browser.setGeoLocation({ latitude: -53.1638, longitude: -70.9171, altitude: 30 });
    await contextoWeb();
  });

  it('registra un usuario y abre la lista de tareas', async () => {
    await $('ion-segment-button[value="registrar"]').click();
    await $('ion-input[type="email"] input').setValue(correo);
    await $('ion-input[type="password"] input').setValue('clave1234');
    await $('ion-button*=Crear cuenta').click();
    await expect($('ion-button*=Agregar tarea')).toBeDisplayed();
  });

  it('obtiene la ubicación GPS al crear una tarea', async () => {
    await $('ion-button*=Agregar tarea').click();
    await expect($('p*=Ubicación geográfica: -53.16')).toBeDisplayed({ wait: 30000 });
  });

  it('captura una foto con la cámara y la adjunta a la tarea', async () => {
    await $('ion-input[label="Título"] input').setValue('Tarea Appium');
    await $('ion-button*=Tomar foto').click();
    await browser.switchContext('NATIVE_APP');
    const disparador = $('//*[contains(@resource-id,"shutter_button")]');
    await disparador.waitForDisplayed({ timeout: 30000 });
    await disparador.click();
    const aceptar = $('//*[contains(@resource-id,"done_button")]');
    if (await aceptar.waitForDisplayed({ timeout: 10000 }).catch(() => false)) {
      await aceptar.click();
    }
    await contextoWeb();
    await expect($('img.foto')).toBeDisplayed({ wait: 20000 });
    await $('ion-button*=Guardar').click();
    await expect($('h2=Tarea Appium')).toBeDisplayed();
  });
});
