import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import type { DatosExtra, Tarea, Ubicacion } from '../models/tarea.model';
import { cifrar, descifrar } from '../seguridad/cripto';
import { limpiarTexto } from '../seguridad/validaciones';

import { AuthService } from './auth.service';

interface TodoExterno {
  id: number;
  title: string;
  completed: boolean;
}

interface RegistroRemoto {
  id: string;
  actualizadaEn: number;
  datos: string;
}

interface Clima {
  current?: { temperature_2m?: number; wind_speed_10m?: number };
}

interface Lugar {
  city?: string;
  locality?: string;
  countryName?: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private base = environment.firebase.databaseUrl.replace(/\/+$/, '');

  get remotoHabilitado(): boolean {
    return this.base.length > 0 && this.auth.conectadoFirebase;
  }

  async importarTareas(cantidad: number): Promise<{ titulo: string; descripcion: string }[]> {
    const todos = await firstValueFrom(
      this.http.get<TodoExterno[]>(environment.importUrl, { params: { _limit: cantidad } }),
    );
    return todos.map((t) => ({
      titulo: t.title,
      descripcion: `${t.completed ? 'Completada' : 'Pendiente'} · importada (#${t.id})`,
    }));
  }

  async obtenerDatosExtra(ubicacion: Ubicacion): Promise<DatosExtra> {
    const coordenadas = { latitude: ubicacion.latitud, longitude: ubicacion.longitud };
    const [clima, lugar] = await Promise.allSettled([
      firstValueFrom(
        this.http.get<Clima>(environment.climaUrl, {
          params: { ...coordenadas, current: 'temperature_2m,wind_speed_10m' },
        }),
      ),
      firstValueFrom(
        this.http.get<Lugar>(environment.lugarUrl, { params: { ...coordenadas, localityLanguage: 'es' } }),
      ),
    ]);
    const extra: DatosExtra = {};
    if (clima.status === 'fulfilled') {
      const { temperature_2m, wind_speed_10m } = clima.value.current ?? {};
      if (typeof temperature_2m === 'number') {
        extra.temperatura = temperature_2m;
      }
      if (typeof wind_speed_10m === 'number') {
        extra.viento = wind_speed_10m;
      }
    }
    if (lugar.status === 'fulfilled') {
      const nombre = [lugar.value.city || lugar.value.locality, lugar.value.countryName].filter(Boolean).join(', ');
      if (nombre) {
        extra.lugar = limpiarTexto(nombre, 100);
      }
    }
    return extra;
  }

  async obtenerRemotas(uid: string): Promise<Tarea[]> {
    const datos = await firstValueFrom(this.http.get<Record<string, RegistroRemoto> | null>(await this.url(uid)));
    const llave = this.llave();
    const tareas = await Promise.all(
      Object.entries(datos ?? {}).map(([id, r]) =>
        descifrar<Tarea>(llave, r.datos)
          .then((t) => (t.id === id ? t : null))
          .catch(() => null),
      ),
    );
    return tareas.filter((t): t is Tarea => t !== null);
  }

  async guardarRemota(uid: string, tarea: Tarea): Promise<void> {
    const registro: RegistroRemoto = {
      id: tarea.id,
      actualizadaEn: tarea.actualizadaEn,
      datos: await cifrar(this.llave(), { ...tarea, sincronizada: true }),
    };
    await firstValueFrom(this.http.put(await this.url(uid, tarea.id), registro));
  }

  async eliminarRemota(uid: string, id: string): Promise<void> {
    await firstValueFrom(this.http.delete(await this.url(uid, id)));
  }

  escucharCambios(uid: string): Observable<void> {
    return new Observable<void>((observador) => {
      let fuente: EventSource | undefined;
      let activo = true;
      const conectar = async () => {
        const url = await this.url(uid).catch(() => null);
        if (!activo || !url) {
          return;
        }
        fuente = new EventSource(url);
        fuente.addEventListener('put', () => observador.next());
        fuente.addEventListener('patch', () => observador.next());
        fuente.addEventListener('auth_revoked', () => {
          fuente?.close();
          void conectar();
        });
      };
      void conectar();
      return () => {
        activo = false;
        fuente?.close();
      };
    });
  }

  private llave(): CryptoKey {
    const llave = this.auth.claveDatos;
    if (!llave) {
      throw new Error('Sesión no iniciada');
    }
    return llave;
  }

  private async url(uid: string, id?: string): Promise<string> {
    const token = await this.auth.token();
    if (!token) {
      throw new Error('Sesión de Firebase expirada');
    }
    return `${this.base}/usuarios/${uid}/tareas${id ? `/${id}` : ''}.json?auth=${encodeURIComponent(token)}`;
  }
}
