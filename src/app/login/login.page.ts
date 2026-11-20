import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonText,
  IonTitle,
  IonToolbar,
  NavController,
} from '@ionic/angular';

import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: 'login.page.html',
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonItem,
    IonInput,
    IonButton,
    IonText,
  ],
})
export class LoginPage {
  private auth = inject(AuthService);
  private navCtrl = inject(NavController);
  modo: 'ingresar' | 'registrar' = 'ingresar';
  usuario = '';
  clave = '';
  error = '';
  cargando = false;

  async enviar(): Promise<void> {
    this.error = '';
    this.cargando = true;
    try {
      if (this.modo === 'registrar') {
        await this.auth.registrar(this.usuario, this.clave);
      } else {
        await this.auth.ingresar(this.usuario, this.clave);
      }
      this.usuario = '';
      this.clave = '';
      await this.navCtrl.navigateRoot('/home');
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Error inesperado';
    } finally {
      this.cargando = false;
    }
  }
}
