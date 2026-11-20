import { Injectable, inject } from '@angular/core';

import type { Ubicacion } from '../models/tarea.model';

import { GEOLOCALIZACION } from './plugins';

export const PERMISO_UBICACION_DENEGADO = 'Permiso de ubicación denegado';

@Injectable({ providedIn: 'root' })
export class GeolocalizacionService {
  private geolocalizacion = inject(GEOLOCALIZACION);

  async obtenerUbicacion(): Promise<Ubicacion> {
    await this.asegurarPermiso();
    const posicion = await this.geolocalizacion.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
    return {
      latitud: posicion.coords.latitude,
      longitud: posicion.coords.longitude,
      precision: posicion.coords.accuracy,
    };
  }

  private async asegurarPermiso(): Promise<void> {
    let estado;
    try {
      estado = await this.geolocalizacion.checkPermissions();
      if (estado.location === 'prompt' || estado.location === 'prompt-with-rationale') {
        estado = await this.geolocalizacion.requestPermissions({ permissions: ['location'] });
      }
    } catch {
      return;
    }
    if (estado.location === 'denied') {
      throw new Error(PERMISO_UBICACION_DENEGADO);
    }
  }
}
