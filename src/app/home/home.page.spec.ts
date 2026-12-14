import { provideHttpClient } from '@angular/common/http';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';

import type { Tarea } from '../models/tarea.model';
import { TareasService } from '../services/tareas.service';

import { HomePage } from './home.page';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient()],
    });
    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra como texto el contenido malicioso de una tarea', () => {
    const ataque = '<img src=x onerror="window.atacado=true">';
    const tarea: Tarea = {
      id: 'x',
      titulo: ataque,
      descripcion: '<script>alert(1)</script>',
      creadaEn: 0,
      actualizadaEn: 0,
      sincronizada: true,
      origen: 'api',
    };
    TestBed.inject(TareasService).tareas.set([tarea]);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('ion-label img')).toBeNull();
    expect(html.querySelector('ion-label script')).toBeNull();
    expect(html.textContent).toContain(ataque);
  });
});
