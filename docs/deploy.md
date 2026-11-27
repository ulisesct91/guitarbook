# Publicar GuitarBook (GitHub + Vercel)

GuitarBook es una app estática: Vercel compila el proyecto (`npm run build`)
y sirve la carpeta `dist`. Cada `git push` a la rama `master` publica una
versión nueva; cada rama o pull request recibe su propia URL de prueba.

## 1. Conectar el repositorio

1. Entra en <https://vercel.com> con tu cuenta de GitHub.
2. **Add New… → Project** e importa el repositorio `guitarbook`
   (si no aparece, pulsa **Adjust GitHub App Permissions** y dale acceso).
3. Vercel detecta Vite. No cambies nada: `vercel.json` ya define el build,
   la carpeta de salida y las rutas.

## 2. Variables de entorno

En **Settings → Environment Variables** (o en la pantalla de importación),
para *Production* y *Preview*:

| Nombre                   | Valor                                         |
| ------------------------ | --------------------------------------------- |
| `VITE_SUPABASE_URL`      | Project URL de Supabase                        |
| `VITE_SUPABASE_ANON_KEY` | Clave **anon public** de Supabase              |

Nunca pongas la clave `service_role`. Si las variables cambian, hay que volver
a desplegar (**Deployments → … → Redeploy**), porque Vite las incluye al compilar.

Sin estas variables la app funciona igual, pero solo con datos locales en
cada dispositivo.

## 3. Supabase: permitir la URL publicada

En Supabase, **Authentication → URL Configuration**:

- **Site URL**: `https://<tu-proyecto>.vercel.app`
- **Redirect URLs**: `https://<tu-proyecto>.vercel.app/**` y
  `http://localhost:5173/**`

Sin esto, el enlace del correo de inicio de sesión no vuelve a la app.

## 4. Instalar en el celular y la computadora

- **Android (Chrome)**: abre la URL → menú ⋮ → **Instalar app**.
- **iPhone (Safari)**: abre la URL → Compartir → **Añadir a pantalla de inicio**.
- **Computadora (Chrome/Edge)**: icono de instalar en la barra de direcciones.

Una vez instalada funciona sin conexión. Cuando publiques una versión nueva,
la app muestra un aviso para actualizar.

## Detalles de `vercel.json`

- Todas las rutas (`/songs/…`, `/playlists/…`) sirven `index.html`, para que
  recargar o abrir un enlace directo funcione.
- `sw.js` y el manifiesto no se cachean, para que las actualizaciones lleguen.
- Los archivos de `/assets/` llevan hash en el nombre y se cachean un año.
