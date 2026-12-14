# miApp - Lista de tareas (Parte 3)

Ramo: Desarrollo de aplicaciones móviles\
Sección: 50\
Profesor: Vicente Zapata\
Alumno: Johhan Urrutia L.\
Evaluación: Unidad 3

Aplicación de tareas hecha con Ionic, Angular y Capacitor. Permite adjuntar fotos con la cámara, registrar la ubicación GPS, obtener el lugar y el clima de cada tarea, importar tareas desde una API externa y sincronizarlas en tiempo real con Firebase. Las tareas se guardan en el dispositivo para usarlas sin conexión.

En seguridad, cuenta con autenticación con Firebase Authentication (verificación de correo y bloqueo tras 5 intentos fallidos), contraseñas guardadas como hash, tareas cifradas, validación de datos externos y una política CSP contra código inyectado.

## Instalación y ejecución

```bash
git clone https://github.com/JohhanUrrutia/todolistapp-ionic-evu1-urrutia-johhan.git
cd todolistapp-ionic-evu1-urrutia-johhan
npm install
ionic serve
```

La aplicación se abre en `http://localhost:8100`, donde debemos registrar un usuario y aceptar los permisos de cámara y ubicación.

Sin configuración funciona en modo local. Para usar Firebase debemos completar `apiKey` y `databaseUrl` en `src/environments/environment.ts` y publicar las reglas de `database.rules.json`.

## Pruebas

| Comando | Qué prueba |
| --- | --- |
| `npm run test:unit` | Cámara, ubicación, autenticación, cifrado y sincronización (Vitest) |
| `npm run test:seguridad` | Cifrado, integridad de datos, validaciones y configuración de seguridad (Jest) |
| `npm run test:e2e` | Rutas protegidas, datos sin texto plano, XSS y bloqueo por intentos (Playwright) |
| `npm run test:appium` | Captura de foto y GPS en el emulador de Android (Appium) |
| `npm run auditoria` | Auditoría de seguridad, deja un informe en `auditorias/` |
| `npm run pentest` | Pruebas de penetración contra Firebase |

Antes de las pruebas e2e se debe instalar el navegador una sola vez con `npx playwright install chromium`.

Para Appium debemos tener el emulador encendido, instalar Appium y generar el APK:

```bash
npm install -g appium
appium driver install uiautomator2
cd android && ./gradlew assembleDebug && cd ..
appium
```

Y en otra terminal ejecutar `npm run test:appium`.

El pentest requiere definir `FIREBASE_API_KEY` y `FIREBASE_DB_URL`. Las pruebas y la auditoría también se ejecutan automáticamente todos los lunes con GitHub Actions.
