import "server-only";
import { randomBytes } from "node:crypto";
import { productos as productosFijos, skuDe, type Producto } from "@/lib/productos";
import { borrarArchivos, haySupabase, pedir, rutaDeFoto, subirArchivo } from "@/lib/supabase";

// ─────────────────────────────────────────────────────────────
//  Catálogo completo = productos fijos del código + los cargados
//  desde el panel /admin/productos.
//  Con Supabase, los del panel se guardan en la tabla "productos" y las
//  fotos en el depósito "fotos". Sin Supabase (modo de prueba), quedan
//  en la memoria del servidor y se borran solos cada tanto.
// ─────────────────────────────────────────────────────────────

type FilaProducto = {
  slug: string;
  nombre: string;
  categoria: Producto["categoria"];
  subcategoria: string | null;
  precio: number;
  descripcion: string;
  detalles: string[];
  talles: string[];
  imagenes: string[];
  destacado: boolean;
};

const aProducto = (f: FilaProducto): Producto => ({ ...f, subcategoria: f.subcategoria ?? undefined, stockInicial: {}, delPanel: true });

const g = globalThis as unknown as { __crisantaCatalogo?: Producto[] };
const memoria = () => (g.__crisantaCatalogo ??= []);

/** Productos cargados desde el panel, del más nuevo al más viejo. */
async function delPanel(): Promise<Producto[]> {
  if (!haySupabase) return [...memoria()];
  const filas: FilaProducto[] = await pedir("productos?select=*&order=creado.desc");
  return filas.map(aProducto);
}

export async function listarProductos(): Promise<Producto[]> {
  return [...(await delPanel()), ...productosFijos];
}

export async function productoPorSlug(slug: string) {
  return (await listarProductos()).find((p) => p.slug === slug);
}

export async function todosLosSkus(lista?: Producto[]) {
  return (lista ?? (await listarProductos())).flatMap((p) =>
    p.talles.map((t) => ({ sku: skuDe(p.slug, t), producto: p, talle: t })),
  );
}

export async function buscarSku(sku: string, lista?: Producto[]) {
  return (await todosLosSkus(lista)).find((s) => s.sku === sku);
}

/** Guarda una foto y devuelve la dirección para mostrarla. */
export async function guardarFoto(slug: string, n: number, datos: ArrayBuffer, tipo: string) {
  if (!haySupabase) return `data:${tipo};base64,${Buffer.from(datos).toString("base64")}`;
  const ext = tipo === "image/png" ? "png" : tipo === "image/webp" ? "webp" : "jpg";
  return subirArchivo(`${slug}/${n}-${randomBytes(4).toString("hex")}.${ext}`, datos, tipo);
}

export async function borrarFotos(urls: string[]) {
  if (!haySupabase) return;
  await borrarArchivos(urls.map(rutaDeFoto).filter((r): r is string => !!r));
}

export async function crearProducto(p: Producto) {
  const fila: FilaProducto = {
    slug: p.slug,
    nombre: p.nombre,
    categoria: p.categoria,
    subcategoria: p.subcategoria ?? null,
    precio: p.precio,
    descripcion: p.descripcion,
    detalles: p.detalles,
    talles: p.talles,
    imagenes: p.imagenes,
    destacado: Boolean(p.destacado),
  };
  if (!haySupabase) {
    memoria().unshift(aProducto(fila));
    return;
  }
  await pedir("productos", { method: "POST", body: JSON.stringify(fila), headers: { Prefer: "return=minimal" } });
}

/** Quita de la tienda un producto cargado desde el panel (los del código no se pueden quitar desde acá). */
export async function borrarProducto(slug: string) {
  const p = (await delPanel()).find((x) => x.slug === slug);
  if (!p) return null;
  if (!haySupabase) {
    g.__crisantaCatalogo = memoria().filter((x) => x.slug !== slug);
  } else {
    await pedir(`productos?slug=eq.${encodeURIComponent(slug)}`, { method: "DELETE" });
    await borrarFotos(p.imagenes);
  }
  return p;
}
