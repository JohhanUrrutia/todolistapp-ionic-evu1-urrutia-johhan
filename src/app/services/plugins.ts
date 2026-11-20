import { InjectionToken } from '@angular/core';
import { Camera, type CameraPlugin } from '@capacitor/camera';
import { Geolocation, type GeolocationPlugin } from '@capacitor/geolocation';
import { Network, type NetworkPlugin } from '@capacitor/network';
import { Preferences, type PreferencesPlugin } from '@capacitor/preferences';

const envolver = <T extends object>(plugin: T): T =>
  new Proxy(plugin, {
    get: (objetivo, propiedad) => (propiedad === 'ngOnDestroy' ? undefined : objetivo[propiedad as keyof T]),
  });

export const CAMARA = new InjectionToken<CameraPlugin>('CAMARA', {
  providedIn: 'root',
  factory: () => envolver(Camera),
});

export const GEOLOCALIZACION = new InjectionToken<GeolocationPlugin>('GEOLOCALIZACION', {
  providedIn: 'root',
  factory: () => envolver(Geolocation),
});

export const PREFERENCIAS = new InjectionToken<PreferencesPlugin>('PREFERENCIAS', {
  providedIn: 'root',
  factory: () => envolver(Preferences),
});

export const RED = new InjectionToken<NetworkPlugin>('RED', { providedIn: 'root', factory: () => envolver(Network) });
