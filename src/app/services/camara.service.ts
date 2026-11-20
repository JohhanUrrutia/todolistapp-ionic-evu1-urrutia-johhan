import { Injectable, inject } from '@angular/core';

import { CAMARA } from './plugins';

export const PERMISO_CAMARA_DENEGADO = 'Permiso de cámara denegado';

@Injectable({ providedIn: 'root' })
export class CamaraService {
  private camara = inject(CAMARA);

  async tomarFoto(): Promise<string | null> {
    await this.asegurarPermiso();
    try {
      const resultado = await this.camara.takePhoto({ quality: 60, targetWidth: 1024, correctOrientation: true });
      const ruta = resultado.webPath ?? resultado.uri;
      if (!ruta) {
        throw new Error('No se pudo obtener la imagen');
      }
      return await this.aDataUrl(ruta);
    } catch (error) {
      if (this.fueCancelado(error)) {
        return null;
      }
      throw error;
    }
  }

  private async asegurarPermiso(): Promise<void> {
    let estado;
    try {
      estado = await this.camara.checkPermissions();
      if (estado.camera === 'prompt' || estado.camera === 'prompt-with-rationale') {
        estado = await this.camara.requestPermissions({ permissions: ['camera'] });
      }
    } catch {
      return;
    }
    if (estado.camera === 'denied') {
      throw new Error(PERMISO_CAMARA_DENEGADO);
    }
  }

  private async aDataUrl(ruta: string): Promise<string> {
    if (ruta.startsWith('data:')) {
      return ruta;
    }
    const blob = await (await fetch(ruta)).blob();
    return new Promise((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(lector.result as string);
      lector.onerror = () => reject(lector.error);
      lector.readAsDataURL(blob);
    });
  }

  private fueCancelado(error: unknown): boolean {
    const mensaje = error instanceof Error ? error.message : String(error);
    return /cancel/i.test(mensaje);
  }
}
