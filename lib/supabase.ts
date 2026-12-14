import "server-only";

// Conexión con Supabase (base de datos y fotos), con la clave secreta del servidor.
export const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const CLAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const haySupabase = Boolean(SUPABASE_URL && CLAVE);

// Las claves nuevas de Supabase ("sb_secret_...") van solo en "apikey".
// Las viejas (service_role, que empiezan con "eyJ") van también como Bearer.
const encabezados = (): Record<string, string> =>
  CLAVE?.startsWith("eyJ") ? { apikey: CLAVE, Authorization: `Bearer ${CLAVE}` } : { apikey: CLAVE ?? "" };

/** Pide algo a la base de datos (API REST de Supabase). */
export async function pedir(ruta: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    ...init,
    cache: "no-store",
    headers: { ...encabezados(), "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const texto = await res.text();
  const datos = texto ? JSON.parse(texto) : null;
  if (!res.ok) {
    const mensaje: string = datos?.message ?? `Error ${res.status}`;
    throw new Error(mensaje);
  }
  return datos;
}

export const BUCKET_FOTOS = "fotos";

/** Sube un archivo al depósito público de fotos y devuelve su dirección web. */
export async function subirArchivo(ruta: string, datos: ArrayBuffer, tipo: string) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET_FOTOS}/${ruta}`, {
    method: "POST",
    headers: { ...encabezados(), "Content-Type": tipo, "x-upsert": "true", "cache-control": "max-age=31536000" },
    body: datos,
  });
  if (!res.ok) throw new Error(`No se pudo subir la foto (${res.status}): ${await res.text()}`);
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_FOTOS}/${ruta}`;
}

/** Borra archivos del depósito de fotos. Si algo falla, no corta nada. */
export async function borrarArchivos(rutas: string[]) {
  if (!rutas.length) return;
  await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET_FOTOS}`, {
    method: "DELETE",
    headers: { ...encabezados(), "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: rutas }),
  }).catch(() => undefined);
}

/** De una dirección pública de foto, saca la ruta dentro del depósito (o null si no es nuestra). */
export function rutaDeFoto(url: string) {
  const prefijo = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_FOTOS}/`;
  return url.startsWith(prefijo) ? url.slice(prefijo.length) : null;
}
