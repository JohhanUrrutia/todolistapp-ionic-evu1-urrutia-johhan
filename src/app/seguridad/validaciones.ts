export const MAX_TITULO = 100;
export const MAX_DESCRIPCION = 500;
export const MAX_FOTO = 2_000_000;

export function validarCorreo(correo: string): string | null {
  return /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(correo) && correo.length <= 100 ? null : 'Correo inválido';
}

export function validarClave(clave: string): string | null {
  if (clave.length < 8 || clave.length > 64) {
    return 'La contraseña debe tener entre 8 y 64 caracteres';
  }
  if (!/[a-zA-Z]/.test(clave) || !/\d/.test(clave)) {
    return 'La contraseña debe incluir letras y números';
  }
  return null;
}

export function limpiarTexto(texto: unknown, maximo: number): string {
  return Array.from(String(texto ?? ''), (c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c))
    .join('')
    .trim()
    .slice(0, maximo);
}

export function fotoValida(foto: unknown): foto is string {
  return (
    typeof foto === 'string' &&
    /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(foto) &&
    foto.length <= MAX_FOTO
  );
}

export function ubicacionValida(ubicacion: unknown): boolean {
  if (typeof ubicacion !== 'object' || ubicacion === null) {
    return false;
  }
  const { latitud, longitud, precision } = ubicacion as Record<string, unknown>;
  return (
    typeof latitud === 'number' &&
    typeof longitud === 'number' &&
    typeof precision === 'number' &&
    Math.abs(latitud) <= 90 &&
    Math.abs(longitud) <= 180
  );
}

interface DatosLimpiables {
  titulo: string;
  descripcion: string;
  foto?: string;
  ubicacion?: { latitud: number; longitud: number; precision: number };
}

export function limpiarDatosTarea<T extends DatosLimpiables>(datos: T): T {
  return {
    ...datos,
    titulo: limpiarTexto(datos.titulo, MAX_TITULO),
    descripcion: limpiarTexto(datos.descripcion, MAX_DESCRIPCION),
    foto: fotoValida(datos.foto) ? datos.foto : undefined,
    ubicacion: ubicacionValida(datos.ubicacion) ? datos.ubicacion : undefined,
  };
}
