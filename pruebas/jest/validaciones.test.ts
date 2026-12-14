import { describe, expect, it } from '@jest/globals';

import {
  MAX_DESCRIPCION,
  MAX_TITULO,
  fotoValida,
  limpiarDatosTarea,
  limpiarTexto,
  ubicacionValida,
  validarClave,
  validarCorreo,
} from '../../src/app/seguridad/validaciones';

describe('Validación de credenciales', () => {
  it('exige contraseñas robustas', () => {
    expect(validarClave('1234')).not.toBeNull();
    expect(validarClave('abcdefgh')).not.toBeNull();
    expect(validarClave('12345678')).not.toBeNull();
    expect(validarClave('x'.repeat(70) + '1')).not.toBeNull();
    expect(validarClave('clave1234')).toBeNull();
  });

  it('valida el formato del correo', () => {
    expect(validarCorreo('ana@correo.cl')).toBeNull();
    expect(validarCorreo('ana@correo')).not.toBeNull();
    expect(validarCorreo('<script>@x.cl')).not.toBeNull();
    expect(validarCorreo('a b@correo.cl')).not.toBeNull();
  });
});

describe('Saneamiento de datos de tareas', () => {
  it('limita el largo y quita caracteres de control', () => {
    expect(limpiarTexto(' hola\u0000\u001b mundo ', 50)).toBe('hola   mundo');
    expect(limpiarTexto('x'.repeat(200), MAX_TITULO)).toHaveLength(MAX_TITULO);
    expect(limpiarTexto(undefined, 10)).toBe('');
  });

  it('solo acepta fotos como imágenes en base64', () => {
    expect(fotoValida('data:image/jpeg;base64,/9j/AAAA')).toBe(true);
    expect(fotoValida('data:image/png;base64,iVBORw0K')).toBe(true);
    expect(fotoValida('javascript:alert(1)')).toBe(false);
    expect(fotoValida('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(fotoValida('data:text/html;base64,PGgxPg==')).toBe(false);
    expect(fotoValida('https://sitio-malicioso.com/x.jpg')).toBe(false);
  });

  it('solo acepta coordenadas válidas', () => {
    expect(ubicacionValida({ latitud: -53.1, longitud: -70.9, precision: 5 })).toBe(true);
    expect(ubicacionValida({ latitud: 91, longitud: 0, precision: 5 })).toBe(false);
    expect(ubicacionValida({ latitud: '1', longitud: 0, precision: 5 })).toBe(false);
    expect(ubicacionValida(null)).toBe(false);
  });

  it('limpia una tarea completa recibida desde una API', () => {
    const limpia = limpiarDatosTarea({
      titulo: 'Título',
      descripcion: 'd'.repeat(900),
      foto: 'javascript:alert(1)',
      ubicacion: { latitud: 0, longitud: 500, precision: 1 },
    });
    expect(limpia.descripcion).toHaveLength(MAX_DESCRIPCION);
    expect(limpia.foto).toBeUndefined();
    expect(limpia.ubicacion).toBeUndefined();
  });
});
