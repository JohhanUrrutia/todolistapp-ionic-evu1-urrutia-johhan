import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSpinner,
  IonThumbnail,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cloudDownloadOutline, logOutOutline, syncOutline } from 'ionicons/icons';

import { AuthService } from '../services/auth.service';
import { TareasService } from '../services/tareas.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [
    RouterLink,
    DatePipe,
    DecimalPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonButton,
    IonIcon,
    IonNote,
    IonThumbnail,
    IonSpinner,
  ],
})
export class HomePage {
  tareasService = inject(TareasService);
  auth = inject(AuthService);
  private navCtrl = inject(NavController);
  private toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);
  importando = false;

  constructor() {
    addIcons({ syncOutline, cloudDownloadOutline, logOutOutline });
  }

  async sincronizar(): Promise<void> {
    if (!this.tareasService.remotoHabilitado) {
      return this.avisar('Configura Firebase en environment e ingresa con conexión para sincronizar');
    }
    if (!this.tareasService.enLinea()) {
      return this.avisar('Sin conexión, las tareas quedan guardadas en el dispositivo');
    }
    const ok = await this.tareasService.sincronizar();
    await this.avisar(ok ? 'Tareas sincronizadas' : 'No se pudo sincronizar');
  }

  async importar(): Promise<void> {
    this.importando = true;
    try {
      const cantidad = await this.tareasService.importar(3);
      await this.avisar(cantidad ? `${cantidad} tareas importadas` : 'No hay tareas nuevas para importar');
    } catch {
      await this.avisar('No se pudieron importar las tareas');
    } finally {
      this.importando = false;
      this.cdr.markForCheck();
    }
  }

  async eliminar(id: string): Promise<void> {
    await this.tareasService.eliminar(id);
  }

  async salir(): Promise<void> {
    await this.tareasService.detener();
    this.auth.salir();
    await this.navCtrl.navigateRoot('/login');
  }

  private async avisar(mensaje: string) {
    const toast = await this.toastCtrl.create({ message: mensaje, duration: 2000 });
    await toast.present();
  }
}
