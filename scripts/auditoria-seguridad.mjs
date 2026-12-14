import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const resultados = [];
const registrar = (estado, control, detalle) => resultados.push({ estado, control, detalle });
const leer = (archivo) => (existsSync(archivo) ? readFileSync(archivo, 'utf8') : '');

const archivos = (carpeta) =>
  readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    return statSync(ruta).isDirectory()
      ? archivos(ruta)
      : /\.(ts|html)$/.test(nombre) && !nombre.endsWith('.spec.ts')
        ? [ruta]
        : [];
  });

try {
  const salida = execSync('npm audit --omit=dev --json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const { vulnerabilities = {} } = JSON.parse(salida).metadata ?? {};
  const graves = (vulnerabilities.high ?? 0) + (vulnerabilities.critical ?? 0);
  registrar(
    graves ? 'FALLA' : 'OK',
    'Dependencias sin vulnerabilidades altas o críticas',
    JSON.stringify(vulnerabilities),
  );
} catch (e) {
  const datos = e.stdout ? (JSON.parse(e.stdout).metadata?.vulnerabilities ?? {}) : null;
  if (datos) {
    const graves = (datos.high ?? 0) + (datos.critical ?? 0);
    registrar(graves ? 'FALLA' : 'OK', 'Dependencias sin vulnerabilidades altas o críticas', JSON.stringify(datos));
  } else {
    registrar('AVISO', 'Dependencias sin vulnerabilidades altas o críticas', 'No se pudo ejecutar npm audit');
  }
}

const codigo = archivos('src').map((ruta) => ({ ruta, texto: readFileSync(ruta, 'utf8') }));
const buscar = (patron) => codigo.filter((a) => patron.test(a.texto)).map((a) => a.ruta);

const peligrosos = buscar(/innerHTML|bypassSecurityTrust|\beval\(|new Function\(|document\.write/);
registrar(
  peligrosos.length ? 'FALLA' : 'OK',
  'Sin APIs que permitan inyección de código (XSS)',
  peligrosos.join(', ') || 'Ninguna',
);

const almacenamiento = buscar(/localStorage|sessionStorage|indexedDB/);
registrar(
  almacenamiento.length ? 'FALLA' : 'OK',
  'Sin acceso directo al almacenamiento sin cifrar',
  almacenamiento.join(', ') || 'Ninguno',
);

const secretos = buscar(
  /-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|sk_live_|\b(password|secret|apiSecret)\s*[:=]\s*['"][^'"]+['"]/,
);
registrar(secretos.length ? 'FALLA' : 'OK', 'Sin secretos en el código fuente', secretos.join(', ') || 'Ninguno');

const inseguras = buscar(/http:\/\/(?!localhost)/);
registrar(inseguras.length ? 'FALLA' : 'OK', 'Todas las URLs usan HTTPS', inseguras.join(', ') || 'Ninguna');

const registros = buscar(/console\.(log|debug)/);
registrar(registros.length ? 'AVISO' : 'OK', 'Sin console.log que filtre datos', registros.join(', ') || 'Ninguno');

const csp = /Content-Security-Policy"\s+content="([^"]+)"/.exec(leer('src/index.html'))?.[1] ?? '';
const cspOk = csp.includes("script-src 'self';") && !csp.includes('unsafe-eval') && csp.includes("object-src 'none'");
registrar(cspOk ? 'OK' : 'FALLA', 'Política de seguridad de contenido (CSP) estricta', csp || 'No definida');

try {
  const reglas = JSON.parse(leer('database.rules.json')).rules;
  const tareas = reglas.usuarios?.$uid?.tareas ?? {};
  const ok =
    reglas['.read'] === false &&
    reglas['.write'] === false &&
    [tareas['.read'], tareas['.write']].every(
      (r) => String(r).includes('auth.uid === $uid') && String(r).includes('email_verified'),
    );
  registrar(ok ? 'OK' : 'FALLA', 'Reglas de Firebase restringidas por usuario verificado', 'database.rules.json');
} catch {
  registrar(
    'FALLA',
    'Reglas de Firebase restringidas por usuario verificado',
    'database.rules.json inválido o ausente',
  );
}

const capacitor = leer('capacitor.config.ts');
registrar(
  capacitor.includes('cleartext: false') && capacitor.includes('allowMixedContent: false') ? 'OK' : 'FALLA',
  'Capacitor bloquea tráfico sin cifrar',
  'capacitor.config.ts',
);

const manifiesto = leer('android/app/src/main/AndroidManifest.xml');
if (manifiesto) {
  const ok =
    manifiesto.includes('android:allowBackup="false"') && manifiesto.includes('android:usesCleartextTraffic="false"');
  registrar(ok ? 'OK' : 'FALLA', 'Android sin respaldos ni tráfico HTTP', 'AndroidManifest.xml');
}

const fecha = new Date().toISOString().slice(0, 10);
const fallas = resultados.filter((r) => r.estado === 'FALLA').length;
const informe = [
  `# Auditoría de seguridad ${fecha}`,
  '',
  `Resultado: ${fallas ? `${fallas} falla(s) encontradas` : 'sin fallas'}`,
  '',
  '| Estado | Control | Detalle |',
  '| --- | --- | --- |',
  ...resultados.map((r) => `| ${r.estado} | ${r.control} | ${r.detalle.replace(/\|/g, '/')} |`),
  '',
].join('\n');

mkdirSync('auditorias', { recursive: true });
writeFileSync(join('auditorias', `auditoria-${fecha}.md`), informe);
console.table(resultados.map(({ estado, control }) => ({ estado, control })));
console.log(`Informe guardado en auditorias/auditoria-${fecha}.md`);
process.exit(fallas ? 1 : 0);
