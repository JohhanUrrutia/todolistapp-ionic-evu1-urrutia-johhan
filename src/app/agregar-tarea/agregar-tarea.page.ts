import { DecimalPipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonBackButton,
  IonItem,
  IonInput,
  IonButton,
  IonLabel,
  IonNote,
  NavController,
  ToastController,
} from '@ionic/angular';

import type { Ubicacion } from '../models/tarea.model';
import { CamaraService } from '../services/camara.service';
import { GeolocalizacionService } from '../services/geolocalizacion.service';
import { TareasService } from '../services/tareas.service';

@Component({
  selector: 'app-agregar-tarea',
  templateUrl: 'agregar-tarea.page.html',
  styleUrls: ['agregar-tarea.page.scss'],
  imports: [
    FormsModule,
    DecimalPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButtons,
    IonBackButton,
    IonItem,
    IonInput,
    IonButton,
    IonLabel,
    IonNote,
  ],
})
export class AgregarTareaPage implements OnInit {
  tareasService = inject(TareasService);
  camara = inject(CamaraService);
  geolocalizacion = inject(GeolocalizacionService);
  route = inject(ActivatedRoute);
  navCtrl = inject(NavController);
  toastCtrl = inject(ToastController);
  private cdr = inject(ChangeDetectorRef);
  id: string | null = null;
  titulo = '';
  descripcion = '';
  foto?: string;
  ubicacion?: Ubicacion;
  obteniendoUbicacion = false;
  errorUbicacion = '';

  ngOnInit(): void {
    this.id = this.route.snapshot.paramMap.get('id');
    if (this.id !== null) {
      const tarea = this.tareasService.obtener(this.id);
      if (!tarea) {
        this.navCtrl.navigateBack('/home');
        return;
      }
      this.titulo = tarea.titulo;
      this.descripcion = tarea.descripcion;
      this.foto = tarea.foto;
      this.ubicacion = tarea.ubicacion;
    } else {
      void this.obtenerUbicacion();
    }
  }

  async tomarFoto(): Promise<void> {
    try {
      const foto = await this.camara.tomarFoto();
      if (foto) {
        this.foto = foto;
        this.cdr.markForCheck();
      }
    } catch (e) {
      await this.avisar(e instanceof Error ? e.message : 'No se pudo tomar la foto');
    }
  }

  quitarFoto(): void {
    this.foto = undefined;
  }

  async obtenerUbicacion(): Promise<void> {
    this.obteniendoUbicacion = true;
    this.errorUbicacion = '';
    try {
      this.ubicacion = await this.geolocalizacion.obtenerUbicacion();
    } catch (e) {
      this.errorUbicacion = e instanceof Error ? e.message : 'No se pudo obtener la ubicación';
    } finally {
      this.obteniendoUbicacion = false;
      this.cdr.markForCheck();
    }
  }

  async guardar(): Promise<void> {
    if (!this.titulo.trim()) {
      return;
    }
    const datos = { titulo: this.titulo, descripcion: this.descripcion, foto: this.foto, ubicacion: this.ubicacion };
    if (this.id !== null) {
      await this.tareasService.editar(this.id, datos);
    } else {
      await this.tareasService.agregar(datos);
    }
    this.navCtrl.navigateBack('/home');
  }

  private async avisar(mensaje: string) {
    const toast = await this.toastCtrl.create({ message: mensaje, duration: 2000 });
    await toast.present();
  }
}
