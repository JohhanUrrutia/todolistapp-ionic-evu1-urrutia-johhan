import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonNote,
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
    IonNote,
  ],
})
export class LoginPage {
  private auth = inject(AuthService);
  private navCtrl = inject(NavController);
  private cdr = inject(ChangeDetectorRef);
  modo: 'ingresar' | 'registrar' = 'ingresar';
  correo = '';
  clave = '';
  error = '';
  mensaje = '';
  cargando = false;

  async enviar(): Promise<void> {
    this.error = '';
    this.mensaje = '';
    this.cargando = true;
    try {
      if (this.modo === 'registrar') {
        this.mensaje = await this.auth.registrar(this.correo, this.clave);
      } else {
        await this.auth.ingresar(this.correo, this.clave);
      }
      this.clave = '';
      if (this.mensaje) {
        this.modo = 'ingresar';
        return;
      }
      this.correo = '';
      await this.navCtrl.navigateRoot('/home');
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Error inesperado';
    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }
}
