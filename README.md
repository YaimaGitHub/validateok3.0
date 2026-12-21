# validateok3.0

Aplicación Next.js para generar y validar licencias UPLINK POS.

## Requisitos

- Visual Studio Code (VS Code) y una terminal integrada. Visual Studio completo también puede abrir la carpeta, pero este proyecto se ejecuta mediante los comandos de Node.js.
- Node.js 20.9 o posterior.
- pnpm 10.34.3, fijado en `package.json` para mantener instalaciones reproducibles.

## Instalar pnpm en Windows

El error `CommandNotFoundException` significa que PowerShell no encuentra `pnpm`: todavía no está instalado globalmente o su carpeta no está en `PATH`. Con conexión a Internet, abre la terminal PowerShell de VS Code y ejecuta:

```powershell
npm install --global pnpm@10.34.3
```

Cierra y vuelve a abrir la terminal, y comprueba que quedó disponible:

```powershell
pnpm --version
```

Debe mostrar `10.34.3`. Si `pnpm` sigue sin reconocerse, comprueba `npm config get prefix`, añade la carpeta global de npm que devuelve a la variable de usuario `PATH` de Windows y vuelve a abrir VS Code. Instala Node.js 20.9 o posterior (incluyendo npm) si tampoco se reconoce `npm`.

## Preparación inicial (con Internet)

Desde PowerShell en la carpeta del repositorio:

```powershell
pnpm install --frozen-lockfile
```

La instalación inicial descarga paquetes y necesita conexión. Para preparar un equipo que después trabajará sin Internet, precarga el almacén de pnpm mientras tengas conexión:

```bash
pnpm fetch --frozen-lockfile
pnpm store path
```

Conserva el directorio de almacén que muestra el segundo comando (o configúralo en una ruta compartida) junto con el repositorio y `pnpm-lock.yaml`. En el equipo sin conexión, restaura ese almacén en la misma ruta antes de instalar. La copia del almacén debe corresponder a la plataforma y arquitectura de destino. Luego instala en modo estrictamente offline:

```bash
pnpm install --offline --frozen-lockfile
```

Si falta algún paquete en el almacén, pnpm lo informará; será necesario precargarlo desde un equipo conectado. No borres `pnpm-lock.yaml`: fija las versiones requeridas.

## Configuración local

Crea `.env.local` en la raíz del repositorio (no la subas a Git) con valores propios:

```dotenv
UPLINK_ACCESS_PASSWORD=elige-una-clave-local
LICENSE_ADMIN_SECRET=elige-un-secreto-largo-y-aleatorio
```

`UPLINK_ACCESS_PASSWORD` habilita el acceso a la interfaz; `LICENSE_ADMIN_SECRET` se usa para autorizar el endpoint administrativo de generación de licencias. No se proporcionan secretos de ejemplo en el código y no deben reutilizarse credenciales de producción. Si solo necesitas validar/generar hashes y el endpoint administrativo no forma parte de tu uso, el secreto administrativo puede omitirse.

## Ejecutar y comprobar

```bash
pnpm dev
```

Abre `http://localhost:3000`. Para detener el servidor, usa `Ctrl+C` en la terminal.

Comprobación opcional de TypeScript:

```bash
pnpm typecheck
```

## Alcance sin conexión

La aplicación ya no descarga fuentes de Google ni envía telemetría de Vercel; utiliza fuentes monoespaciadas disponibles en el sistema. Después de preparar dependencias y configurar los secretos locales, el frontend y las rutas de licencia se ejecutan localmente sin servicios remotos de aplicación. La descarga inicial del repositorio, Node.js/pnpm, paquetes faltantes y cualquier servicio externo que se integre en el futuro sí requieren conexión. La funcionalidad offline no incluye publicar ni sincronizar con GitHub/Vercel.
