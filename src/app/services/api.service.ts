import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import type { Tarea } from '../models/tarea.model';

interface TodoExterno {
  id: number;
  title: string;
  completed: boolean;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = environment.firebaseUrl.replace(/\/+$/, '');

  get remotoHabilitado(): boolean {
    return this.base.length > 0;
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

  async obtenerRemotas(usuario: string): Promise<Tarea[]> {
    const datos = await firstValueFrom(this.http.get<Record<string, Tarea> | null>(this.url(usuario)));
    return datos ? Object.values(datos) : [];
  }

  async guardarRemota(usuario: string, tarea: Tarea): Promise<void> {
    await firstValueFrom(this.http.put(this.url(usuario, tarea.id), { ...tarea, sincronizada: true }));
  }

  async eliminarRemota(usuario: string, id: string): Promise<void> {
    await firstValueFrom(this.http.delete(this.url(usuario, id)));
  }

  escucharCambios(usuario: string): Observable<void> {
    return new Observable<void>((observador) => {
      const fuente = new EventSource(this.url(usuario));
      const notificar = () => observador.next();
      fuente.addEventListener('put', notificar);
      fuente.addEventListener('patch', notificar);
      return () => fuente.close();
    });
  }

  private url(usuario: string, id?: string): string {
    return `${this.base}/usuarios/${usuario}/tareas${id ? `/${id}` : ''}.json`;
  }
}
