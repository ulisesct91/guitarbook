# Sincronización con Supabase

GuitarBook funciona por completo sin conexión y sin cuenta. La sincronización
con Supabase es opcional: mantiene tus canciones iguales en todos tus
dispositivos.

## 1. Crear el proyecto

1. Entra en <https://supabase.com> y crea un proyecto nuevo (el plan gratuito basta).
2. Elige una contraseña para la base de datos y guárdala; GuitarBook no la necesita.

## 2. Crear las tablas

Opción A, desde el panel (más sencillo):

1. Abre **SQL Editor → New query**.
2. Pega el contenido de `supabase/migrations/20261127000000_initial_schema.sql` y pulsa **Run**.
3. Repite con `supabase/migrations/20261127010000_playlist_sync.sql` y después con
   `supabase/migrations/20261130000000_song_tags.sql` (etiquetas),
   `supabase/migrations/20261203000000_song_hymn_number.sql` (himnario y número) y
   `supabase/migrations/20261204000000_sync_safeguards.sql` (protecciones de la sincronización).
4. Todas deben terminar sin errores. Ejecuta siempre los archivos en orden de nombre.

Opción B, con la [CLI de Supabase](https://supabase.com/docs/guides/cli):

```bash
supabase link --project-ref <id-del-proyecto>
supabase db push
```

La migración crea las tablas, activa Row Level Security (cada usuario solo ve
sus propias filas) y define las funciones `push_song`, `pull_songs`,
`get_songs`, `purge_song`, `push_preferences`, `pull_preferences`, `push_playlist`, `pull_playlists`, `push_tag`, `pull_tags` y `sync_schema_version`.

Los cambios futuros del esquema llegarán como nuevos archivos en
`supabase/migrations/`; nunca se edita una migración ya aplicada.

> **Si ya tenías la app en marcha:** ejecuta en el SQL Editor, en este orden, las
> migraciones que aún no hayas aplicado — `20261130000000_song_tags.sql` (etiquetas),
> `20261203000000_song_hymn_number.sql` (himnario y número) y
> `20261204000000_sync_safeguards.sql` (protecciones) — **antes** de publicar.
> Sin ellas, todo funciona en cada dispositivo pero la sincronización se detiene
> y Ajustes indica que falta aplicar una migración (no se pierde nada: los
> cambios esperan en el dispositivo).

## 3. Configurar el inicio de sesión por email

En **Authentication → URL Configuration**:

- **Site URL**: la dirección donde publiques la app (por ejemplo `https://guitarbook.vercel.app`; ver `docs/deploy.md`).
- **Redirect URLs**: añade también `http://localhost:5173/**` para desarrollo.

El proveedor **Email** viene activado por defecto. El enlace mágico usa la
plantilla de correo estándar; puedes traducirla en
**Authentication → Email Templates**.

> El servicio de correo incluido en Supabase tiene un límite bajo de envíos por
> hora, suficiente para uso personal. Para más volumen, configura tu propio SMTP.

## 4. Conectar la app

En **Project Settings → API** copia la **Project URL** y la clave **anon public**
y créalas en un archivo `.env` en la raíz del proyecto (no se sube a git):

```bash
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Nunca uses la clave **service_role** en la app: salta la seguridad por filas.

Reinicia `npm run dev`. En **Ajustes → Sincronización** aparecerá el campo para
recibir el enlace por email.

## Cómo funciona

- Todo se guarda primero en el dispositivo; la nube nunca bloquea la app.
- Cada canción se sube completa (letra, secciones y acordes) en una sola
  operación, con un número de versión.
- Si una canción cambió en otro dispositivo desde la última sincronización,
  el servidor rechaza la subida y la app te pide elegir: la versión de este
  dispositivo, la de la nube o guardar las dos. Nunca se sobrescribe en
  silencio.
- Sin conexión, los cambios quedan pendientes y se suben al volver.
- Las preferencias de práctica (tono, tamaño, velocidad) se sincronizan con
  la regla «el cambio más reciente gana».
- Las listas también se sincronizan. Si una lista cambió en dos dispositivos,
  los cambios se combinan solos: se conservan las canciones añadidas en
  cualquiera de ellos y se aplican las que quitaste; nunca se pierde una
  canción de una lista por un conflicto.
- «Eliminar definitivamente» en la papelera borra la canción de todos los
  dispositivos.
- Un dispositivo queda asociado a la primera cuenta con la que sincroniza;
  si entras con otra, la sincronización se pausa para no mezclar canciones.

## Entrar desde la app de la pantalla de inicio (iPhone)

En iPhone, una app añadida a la pantalla de inicio tiene su propio almacenamiento,
y los enlaces del correo siempre se abren en el navegador: la sesión quedaría
iniciada en Safari/Chrome y no en la app. Por eso GuitarBook permite entrar con
contraseña, sin depender del correo:

1. Entra con el enlace por correo desde el navegador.
2. En **Ajustes → Sincronización → Contraseña**, guarda una contraseña.
3. En la app de la pantalla de inicio, elige **Con contraseña** y entra con tu
   email y esa contraseña.

No hace falta cambiar nada en Supabase: el proveedor Email ya admite contraseña.
