# miApp - Lista de tareas (Parte 2)

Ramo: Desarrollo de aplicaciones móviles\
Sección: 50\
Profesor: Vicente Zapata\
Alumno: Johhan Urrutia L.\
Evaluación: Unidad 2

## Instalación

Al clonar el repositorio, debemos ingresar a la carpeta del proyecto e instalar las dependencias:

```bash
git clone https://github.com/JohhanUrrutia/todolistapp-ionic-evu1-urrutia-johhan.git
cd todolistapp-ionic-evu1-urrutia-johhan
npm install
```

Con ello, se instalarán todas las librerías que utiliza el proyecto, incluyendo los plugins de Capacitor para la cámara, la geolocalización y el almacenamiento local.

## Ejecución

Para ejecutar la aplicación en el navegador:

```bash
ionic serve
```

La aplicación se abrirá en `http://localhost:8100`. Al ingresar por primera vez, debemos registrar un usuario y luego el navegador nos pedirá permiso para usar la cámara y la ubicación, los cuales debemos aceptar para que estas funciones operen correctamente.

## Pruebas

Para ejecutar las pruebas automatizadas de la captura de imágenes y la obtención de ubicación:

```bash
npm run test:unit
```