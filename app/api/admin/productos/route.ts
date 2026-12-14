import { NextResponse } from "next/server";
import { esAdmin } from "@/lib/admin";
import { borrarFotos, borrarProducto, crearProducto, guardarFoto, listarProductos } from "@/lib/catalogo";
import { aSlug, CATEGORIAS, SUBCATEGORIAS, skuDe, type Categoria, type Producto } from "@/lib/productos";
import { almacen } from "@/lib/stock";

// Alta y baja de productos desde el panel /admin/productos.
// Solo funciona con la sesión del panel abierta.

const MAX_FOTOS = 8;
const MAX_BYTES_FOTO = 5 * 1024 * 1024;
const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];

const error = (mensaje: string, status = 400) => NextResponse.json({ error: mensaje }, { status });
const texto = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  if (!(await esAdmin())) return error("Tu sesión venció, volvé a entrar al panel", 401);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return error("No llegaron bien los datos, probá de nuevo");
  }

  const nombre = texto(form.get("nombre"), 100);
  const articulo = texto(form.get("articulo"), 20);
  const categoria = texto(form.get("categoria"), 30) as Categoria;
  const subcategoria = texto(form.get("subcategoria"), 40);
  const precio = Math.round(Number(texto(form.get("precio"), 12).replace(/[.\s$]/g, "").replace(",", ".")));
  const descripcion = texto(form.get("descripcion"), 2000);
  const extras = texto(form.get("detalles"), 1500)
    .split("\n")
    .map((l) => l.trim().replace(/^[-•*]\s*/, ""))
    .filter(Boolean)
    .slice(0, 12);
  const destacado = form.get("destacado") === "si";

  if (!nombre) return error("Falta el nombre");
  if (!CATEGORIAS.includes(categoria)) return error("Elegí una categoría");
  if (!SUBCATEGORIAS[categoria].includes(subcategoria)) return error("Elegí el tipo de prenda");
  if (!(precio > 0) || precio > 10_000_000) return error("Revisá el precio (solo números, sin puntos)");

  let talles: { talle: string; cantidad: number }[];
  try {
    const crudo = JSON.parse(texto(form.get("talles"), 4000) || "[]") as { talle: unknown; cantidad: unknown }[];
    talles = crudo.map((t) => ({
      talle: String(t.talle ?? "").trim().slice(0, 12),
      cantidad: Math.max(0, Math.min(9999, Math.trunc(Number(t.cantidad) || 0))),
    }));
  } catch {
    return error("Revisá los talles");
  }
  talles = talles.filter((t) => t.talle);
  if (!talles.length) return error("Agregá al menos un talle");
  if (talles.length > 20) return error("Son demasiados talles (máximo 20)");
  const vistos = new Set<string>();
  for (const t of talles) {
    const k = t.talle.toLowerCase();
    if (vistos.has(k)) return error(`El talle ${t.talle} está repetido`);
    vistos.add(k);
  }

  const fotos = form.getAll("fotos").filter((f): f is File => typeof f !== "string" && f.size > 0);
  if (!fotos.length) return error("Agregá al menos una foto");
  if (fotos.length > MAX_FOTOS) return error(`Máximo ${MAX_FOTOS} fotos`);
  for (const f of fotos) {
    if (!TIPOS_FOTO.includes(f.type)) return error("Las fotos tienen que ser JPG, PNG o WEBP");
    if (f.size > MAX_BYTES_FOTO) return error("Hay una foto demasiado pesada (máximo 5 MB)");
  }

  // Dirección web única a partir del nombre.
  const catalogo = await listarProductos();
  const base = aSlug(nombre) || "producto";
  let slug = base;
  for (let n = 2; catalogo.some((p) => p.slug === slug); n++) slug = `${base}-${n}`;

  const imagenes: string[] = [];
  try {
    for (const [i, f] of fotos.entries()) imagenes.push(await guardarFoto(slug, i + 1, await f.arrayBuffer(), f.type));
  } catch (e) {
    await borrarFotos(imagenes);
    return error(`No se pudieron guardar las fotos. ${(e as Error).message}`, 500);
  }

  const producto: Producto = {
    slug,
    nombre,
    categoria,
    subcategoria,
    precio,
    descripcion,
    detalles: [...(articulo ? [`Art. ${articulo.replace(/^art\.?\s*/i, "")}`] : []), ...extras],
    talles: talles.map((t) => t.talle),
    imagenes,
    destacado,
    stockInicial: {},
  };

  try {
    await crearProducto(producto);
  } catch (e) {
    await borrarFotos(imagenes);
    return error(`No se pudo guardar el producto. ${(e as Error).message}`, 500);
  }

  // Stock inicial: queda anotado en el historial como "Alta de producto".
  const fallos: string[] = [];
  for (const t of talles) {
    if (t.cantidad <= 0) continue;
    const r = await almacen.ajustar(skuDe(slug, t.talle), t.cantidad, "ajuste", "Alta de producto");
    if (!r.ok) fallos.push(t.talle);
  }

  return NextResponse.json({
    ok: true,
    slug,
    aviso: fallos.length ? `El producto se publicó, pero no se pudo cargar el stock de: ${fallos.join(", ")}. Cargalo desde el panel de stock.` : null,
  });
}

export async function DELETE(req: Request) {
  if (!(await esAdmin())) return error("Tu sesión venció, volvé a entrar al panel", 401);
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  try {
    const p = await borrarProducto(slug);
    if (!p) return error("Ese producto no existe o no se cargó desde el panel", 404);
    // El stock que quedaba se pone en 0 (y queda en el historial), así si algún día
    // se carga otro producto con el mismo nombre arranca de cero.
    const stock = await almacen.leerStock();
    for (const t of p.talles) {
      const sku = skuDe(p.slug, t);
      if ((stock[sku] ?? 0) > 0) await almacen.ajustar(sku, -stock[sku], "ajuste", "Producto quitado de la tienda");
    }
  } catch (e) {
    return error(`No se pudo quitar. ${(e as Error).message}`, 500);
  }
  return NextResponse.json({ ok: true });
}
