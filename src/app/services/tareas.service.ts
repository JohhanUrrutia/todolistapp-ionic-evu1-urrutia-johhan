import { Injectable, NgZone, inject, signal } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { Subscription } from 'rxjs';

import type { DatosTarea, Tarea, Ubicacion } from '../models/tarea.model';
import { limpiarDatosTarea } from '../seguridad/validaciones';

import { ApiService } from './api.service';
import { RED } from './plugins';
import { StorageService } from './storage.service';

export type { Tarea } from '../models/tarea.model';

@Injectable({ providedIn: 'root' })
export class TareasService {
  private storage = inject(StorageService);
  private api = inject(ApiService);
  private red = inject(RED);
  private zona = inject(NgZone);

  readonly tareas = signal<Tarea[]>([]);
  readonly enLinea = signal(true);
  readonly sincronizando = signal(false);
  readonly ultimaSincronizacion = signal<number | null>(null);

  private usuario: string | null = null;
  private llave: CryptoKey | null = null;
  private eliminadasPendientes: string[] = [];
  private cambiosRemotos?: Subscription;
  private escuchaRed?: PluginListenerHandle;
  private repetirSincronizacion = false;

  get remotoHabilitado(): boolean {
    return this.api.remotoHabilitado;
  }

  async iniciar(usuario: string, llave: CryptoKey): Promise<void> {
    if (this.usuario === usuario && this.llave === llave) {
      return;
    }
    await this.detener();
    this.usuario = usuario;
    this.llave = llave;
    const guardadas = await this.storage.obtenerCifrado<Tarea[]>(this.clave(), [], llave);
    this.tareas.set(guardadas.map((t) => limpiarDatosTarea(t)));
    this.eliminadasPendientes = await this.storage.obtener<string[]>(this.claveEliminadas(), []);

    try {
      this.enLinea.set((await this.red.getStatus()).connected);
      this.escuchaRed = await this.red.addListener('networkStatusChange', (estado) =>
        this.zona.run(() => {
          this.enLinea.set(estado.connected);
          if (estado.connected) {
            void this.sincronizar();
          }
        }),
      );
    } catch {
      this.enLinea.set(navigator.onLine);
    }

    if (this.api.remotoHabilitado) {
      this.cambiosRemotos = this.api
        .escucharCambios(usuario)
        .subscribe(() => this.zona.run(() => void this.sincronizar()));
      void this.sincronizar();
    }
  }

  async detener(): Promise<void> {
    this.cambiosRemotos?.unsubscribe();
    await this.escuchaRed?.remove();
    this.cambiosRemotos = undefined;
    this.escuchaRed = undefined;
    this.usuario = null;
    this.llave = null;
    this.tareas.set([]);
    this.ultimaSincronizacion.set(null);
  }

  obtener(id: string): Tarea | undefined {
    return this.tareas().find((t) => t.id === id);
  }

  async agregar(datos: DatosTarea, origen: Tarea['origen'] = 'local'): Promise<Tarea> {
    const ahora = Date.now();
    const tarea: Tarea = {
      ...limpiarDatosTarea(datos),
      id: crypto.randomUUID(),
      creadaEn: ahora,
      actualizadaEn: ahora,
      sincronizada: false,
      origen,
    };
    await this.guardarLocal([tarea, ...this.tareas()]);
    void this.subir(tarea);
    if (tarea.ubicacion) {
      void this.enriquecer(tarea.id, tarea.ubicacion);
    }
    return tarea;
  }

  async editar(id: string, cambios: DatosTarea): Promise<void> {
    const actual = this.obtener(id);
    if (!actual) {
      return;
    }
    const tarea: Tarea = { ...actual, ...limpiarDatosTarea(cambios), actualizadaEn: Date.now(), sincronizada: false };
    await this.guardarLocal(this.tareas().map((t) => (t.id === id ? tarea : t)));
    void this.subir(tarea);
    if (tarea.ubicacion && tarea.ubicacion !== actual.ubicacion) {
      void this.enriquecer(id, tarea.ubicacion);
    }
  }

  async eliminar(id: string): Promise<void> {
    await this.guardarLocal(this.tareas().filter((t) => t.id !== id));
    if (this.api.remotoHabilitado) {
      this.eliminadasPendientes.push(id);
      await this.storage.guardar(this.claveEliminadas(), this.eliminadasPendientes);
      void this.procesarEliminaciones().catch(() => undefined);
    }
  }

  async importar(cantidad = 3): Promise<number> {
    const externas = await this.api.importarTareas(cantidad);
    const existentes = new Set(this.tareas().map((t) => t.titulo));
    const ahora = Date.now();
    const nuevas: Tarea[] = externas
      .filter((t) => !existentes.has(t.titulo))
      .map((t, i) => ({
        ...limpiarDatosTarea(t),
        id: crypto.randomUUID(),
        creadaEn: ahora - i,
        actualizadaEn: ahora,
        sincronizada: false,
        origen: 'api',
      }));
    if (nuevas.length) {
      await this.guardarLocal([...nuevas, ...this.tareas()]);
      void this.sincronizar();
    }
    return nuevas.length;
  }

  async sincronizar(): Promise<boolean> {
    if (!this.api.remotoHabilitado || !this.usuario || !this.enLinea()) {
      return false;
    }
    if (this.sincronizando()) {
      this.repetirSincronizacion = true;
      return false;
    }
    const usuario = this.usuario;
    this.sincronizando.set(true);
    try {
      await this.procesarEliminaciones();
      const remotas = new Map((await this.api.obtenerRemotas(usuario)).map((t) => [t.id, limpiarDatosTarea(t)]));
      const resultado: Tarea[] = [];
      const porSubir: Tarea[] = [];

      for (const local of this.tareas()) {
        const remota = remotas.get(local.id);
        remotas.delete(local.id);
        if (!remota) {
          if (!local.sincronizada) {
            porSubir.push(local);
            resultado.push(local);
          }
        } else if (!local.sincronizada && local.actualizadaEn >= remota.actualizadaEn) {
          porSubir.push(local);
          resultado.push(local);
        } else {
          resultado.push({ ...remota, sincronizada: true });
        }
      }
      for (const remota of remotas.values()) {
        if (!this.eliminadasPendientes.includes(remota.id)) {
          resultado.push({ ...remota, sincronizada: true });
        }
      }

      await Promise.all(porSubir.map((t) => this.api.guardarRemota(usuario, t)));
      const subidas = new Set(porSubir.map((t) => t.id));

      if (usuario === this.usuario) {
        await this.guardarLocal(
          resultado
            .map((t) => (subidas.has(t.id) ? { ...t, sincronizada: true } : t))
            .sort((a, b) => b.creadaEn - a.creadaEn),
        );
        this.ultimaSincronizacion.set(Date.now());
      }
      return true;
    } catch {
      return false;
    } finally {
      this.sincronizando.set(false);
      if (this.repetirSincronizacion) {
        this.repetirSincronizacion = false;
        void this.sincronizar();
      }
    }
  }

  private async subir(tarea: Tarea): Promise<void> {
    if (!this.api.remotoHabilitado || !this.usuario || !this.enLinea()) {
      return;
    }
    const usuario = this.usuario;
    try {
      await this.api.guardarRemota(usuario, tarea);
      if (usuario === this.usuario) {
        await this.guardarLocal(
          this.tareas().map((t) =>
            t.id === tarea.id && t.actualizadaEn === tarea.actualizadaEn ? { ...t, sincronizada: true } : t,
          ),
        );
      }
    } catch {
      return;
    }
  }

  private async enriquecer(id: string, ubicacion: Ubicacion): Promise<void> {
    if (!this.enLinea()) {
      return;
    }
    try {
      const extra = await this.api.obtenerDatosExtra(ubicacion);
      const actual = this.obtener(id);
      if (!actual || actual.ubicacion !== ubicacion || !Object.keys(extra).length) {
        return;
      }
      const tarea: Tarea = { ...actual, extra, actualizadaEn: Date.now(), sincronizada: false };
      await this.guardarLocal(this.tareas().map((t) => (t.id === id ? tarea : t)));
      void this.subir(tarea);
    } catch {
      return;
    }
  }

  private async procesarEliminaciones(): Promise<void> {
    if (!this.usuario || !this.enLinea() || !this.eliminadasPendientes.length) {
      return;
    }
    const usuario = this.usuario;
    for (const id of [...this.eliminadasPendientes]) {
      await this.api.eliminarRemota(usuario, id);
      this.eliminadasPendientes = this.eliminadasPendientes.filter((e) => e !== id);
      await this.storage.guardar(this.claveEliminadas(), this.eliminadasPendientes);
    }
  }

  private async guardarLocal(tareas: Tarea[]): Promise<void> {
    this.tareas.set(tareas);
    if (this.llave) {
      await this.storage.guardarCifrado(this.clave(), tareas, this.llave);
    }
  }

  private clave(): string {
    return `tareas_${this.usuario}`;
  }

  private claveEliminadas(): string {
    return `tareas_eliminadas_${this.usuario}`;
  }
}
