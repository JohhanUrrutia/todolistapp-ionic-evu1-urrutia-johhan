import { describe, expect, it } from '@jest/globals';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const raiz = join(__dirname, '..', '..');
const leer = (archivo: string) => readFileSync(join(raiz, archivo), 'utf8');

describe('Configuración de seguridad', () => {
  it('index.html define una política de seguridad de contenido estricta', () => {
    const csp = /Content-Security-Policy"\s+content="([^"]+)"/.exec(leer('src/index.html'))?.[1] ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self';");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
  });

  it('las reglas de Firebase solo permiten a cada usuario verificado acceder a sus tareas', () => {
    const reglas = JSON.parse(leer('database.rules.json')).rules;
    expect(reglas['.read']).toBe(false);
    expect(reglas['.write']).toBe(false);
    const tareas = reglas.usuarios.$uid.tareas;
    for (const permiso of [tareas['.read'], tareas['.write']]) {
      expect(permiso).toContain('auth.uid === $uid');
      expect(permiso).toContain('email_verified === true');
    }
    expect(tareas.$id['.validate']).toContain("child('datos').isString()");
  });

  it('Capacitor no permite tráfico sin cifrar', () => {
    const config = leer('capacitor.config.ts');
    expect(config).toContain("androidScheme: 'https'");
    expect(config).toContain('cleartext: false');
    expect(config).toContain('allowMixedContent: false');
  });

  it('el entorno no contiene URLs inseguras ni secretos', () => {
    for (const archivo of ['src/environments/environment.ts', 'src/environments/environment.prod.ts']) {
      const contenido = leer(archivo);
      expect(contenido).not.toMatch(/http:\/\//);
      expect(contenido).not.toMatch(/(secret|password|privateKey)\s*:/i);
    }
  });

  it('Android no permite respaldos de los datos de la app', () => {
    const manifiesto = 'android/app/src/main/AndroidManifest.xml';
    if (!existsSync(join(raiz, manifiesto))) {
      return;
    }
    expect(leer(manifiesto)).toContain('android:allowBackup="false"');
  });
});
