import { describe, expect, it } from '@jest/globals';

import {
  ITERACIONES,
  cifrar,
  compararSeguro,
  derivarClaveDatos,
  descifrar,
  generarSalt,
  hashClave,
} from '../../src/app/seguridad/cripto';

describe('Hash de contraseñas', () => {
  it('usa PBKDF2 con una cantidad de iteraciones segura', () => {
    expect(ITERACIONES).toBeGreaterThanOrEqual(100000);
  });

  it('genera salts aleatorios distintos', () => {
    expect(generarSalt()).not.toBe(generarSalt());
  });

  it('no guarda la contraseña y depende del salt', async () => {
    const a = await hashClave('clave1234', 'salt-a');
    expect(a).not.toContain('clave1234');
    expect(await hashClave('clave1234', 'salt-a')).toBe(a);
    expect(await hashClave('clave1234', 'salt-b')).not.toBe(a);
    expect(await hashClave('clave1235', 'salt-a')).not.toBe(a);
  });

  it('compara hashes sin atajos', () => {
    expect(compararSeguro('abc', 'abc')).toBe(true);
    expect(compararSeguro('abc', 'abd')).toBe(false);
    expect(compararSeguro('abc', 'abcd')).toBe(false);
  });
});

describe('Cifrado AES-GCM de los datos', () => {
  const tarea = { titulo: 'Inspección', ubicacion: { latitud: -53.16, longitud: -70.91 } };

  it('cifra y descifra una tarea', async () => {
    const llave = await derivarClaveDatos('clave1234', 'uid-1');
    const texto = await cifrar(llave, tarea);
    expect(texto).not.toContain('Inspección');
    expect(texto).not.toContain('-53.16');
    await expect(descifrar(llave, texto)).resolves.toEqual(tarea);
  });

  it('usa un vector de inicialización distinto en cada cifrado', async () => {
    const llave = await derivarClaveDatos('clave1234', 'uid-1');
    expect(await cifrar(llave, tarea)).not.toBe(await cifrar(llave, tarea));
  });

  it('no descifra con otra contraseña ni con otro usuario', async () => {
    const texto = await cifrar(await derivarClaveDatos('clave1234', 'uid-1'), tarea);
    await expect(descifrar(await derivarClaveDatos('clave9999', 'uid-1'), texto)).rejects.toThrow();
    await expect(descifrar(await derivarClaveDatos('clave1234', 'uid-2'), texto)).rejects.toThrow();
  });

  it('detecta datos alterados', async () => {
    const llave = await derivarClaveDatos('clave1234', 'uid-1');
    const [iv, datos] = (await cifrar(llave, tarea)).split('.');
    const alterado = `${iv}.${datos.slice(0, 10)}${datos[10] === 'A' ? 'B' : 'A'}${datos.slice(11)}`;
    await expect(descifrar(llave, alterado)).rejects.toThrow();
    await expect(descifrar(llave, 'sin-formato')).rejects.toThrow('Datos cifrados inválidos');
  });

  it('crea llaves que no se pueden exportar', async () => {
    const llave = await derivarClaveDatos('clave1234', 'uid-1');
    expect(llave.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', llave)).rejects.toThrow();
  });
});
