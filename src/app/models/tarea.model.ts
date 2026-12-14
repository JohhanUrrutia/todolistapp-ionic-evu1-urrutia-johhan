export interface Ubicacion {
  latitud: number;
  longitud: number;
  precision: number;
}

export interface DatosExtra {
  lugar?: string;
  temperatura?: number;
  viento?: number;
}

export interface Tarea {
  id: string;
  titulo: string;
  descripcion: string;
  foto?: string;
  ubicacion?: Ubicacion;
  extra?: DatosExtra;
  creadaEn: number;
  actualizadaEn: number;
  sincronizada: boolean;
  origen: 'local' | 'api';
}

export type DatosTarea = Pick<Tarea, 'titulo' | 'descripcion' | 'foto' | 'ubicacion'>;
