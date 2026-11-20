export interface Ubicacion {
  latitud: number;
  longitud: number;
  precision: number;
}

export interface Tarea {
  id: string;
  titulo: string;
  descripcion: string;
  foto?: string;
  ubicacion?: Ubicacion;
  creadaEn: number;
  actualizadaEn: number;
  sincronizada: boolean;
  origen: 'local' | 'api';
}

export type DatosTarea = Pick<Tarea, 'titulo' | 'descripcion' | 'foto' | 'ubicacion'>;
