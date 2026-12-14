# Auditoría de seguridad 2026-12-12

Resultado: sin fallas

| Estado | Control | Detalle |
| --- | --- | --- |
| OK | Dependencias sin vulnerabilidades altas o críticas | {"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0} |
| OK | Sin APIs que permitan inyección de código (XSS) | Ninguna |
| OK | Sin acceso directo al almacenamiento sin cifrar | Ninguno |
| OK | Sin secretos en el código fuente | Ninguno |
| OK | Todas las URLs usan HTTPS | Ninguna |
| OK | Sin console.log que filtre datos | Ninguno |
| OK | Política de seguridad de contenido (CSP) estricta | default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' data: blob: ws://localhost:* https://*.firebaseio.com wss://*.firebaseio.com https://*.firebasedatabase.app https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://jsonplaceholder.typicode.com https://api.open-meteo.com https://api.bigdatacloud.net; object-src 'none'; base-uri 'self'; form-action 'none' |
| OK | Reglas de Firebase restringidas por usuario verificado | database.rules.json |
| OK | Capacitor bloquea tráfico sin cifrar | capacitor.config.ts |
| OK | Android sin respaldos ni tráfico HTTP | AndroidManifest.xml |
