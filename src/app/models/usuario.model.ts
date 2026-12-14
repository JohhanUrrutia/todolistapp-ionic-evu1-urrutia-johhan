export interface Usuario {
  uid: string;
  correo: string;
  verificado: boolean;
}

export interface Sesion {
  idToken: string;
  refreshToken: string;
  expiraEn: number;
}
