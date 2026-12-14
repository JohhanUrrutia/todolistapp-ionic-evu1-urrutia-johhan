export const ITERACIONES = 150000;

const codificador = new TextEncoder();
const decodificador = new TextDecoder();

const aBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));

const deBase64 = (texto: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));

export function generarSalt(): string {
  return aBase64(crypto.getRandomValues(new Uint8Array(16)));
}

async function materialClave(clave: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', codificador.encode(clave), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
}

export async function hashClave(clave: string, salt: string): Promise<string> {
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: codificador.encode(salt), iterations: ITERACIONES },
    await materialClave(clave),
    256,
  );
  return aBase64(new Uint8Array(bits));
}

export async function derivarClaveDatos(clave: string, salt: string): Promise<CryptoKey> {
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: codificador.encode(`datos:${salt}`), iterations: ITERACIONES },
    await materialClave(clave),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function cifrar(llave: CryptoKey, valor: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, codificador.encode(JSON.stringify(valor)));
  return `${aBase64(iv)}.${aBase64(new Uint8Array(datos))}`;
}

export async function descifrar<T>(llave: CryptoKey, texto: string): Promise<T> {
  const [iv, datos] = texto.split('.');
  if (!iv || !datos) {
    throw new Error('Datos cifrados inválidos');
  }
  const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(iv) }, llave, deBase64(datos));
  return JSON.parse(decodificador.decode(plano)) as T;
}

export function compararSeguro(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diferencia = 0;
  for (let i = 0; i < a.length; i++) {
    diferencia |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diferencia === 0;
}
