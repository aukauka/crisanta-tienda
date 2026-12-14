import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin";
import { listarProductos } from "@/lib/catalogo";
import { SUBCATEGORIAS, skuDe, variantes } from "@/lib/productos";
import { almacen } from "@/lib/stock";
import { pesos } from "@/lib/util";
import { BotonQuitar, FormProducto } from "./FormProducto";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Productos", robots: { index: false, follow: false } };

export default async function AdminProductos() {
  if (!(await esAdmin())) redirect("/admin");

  const [catalogo, stock] = await Promise.all([listarProductos(), almacen.leerStock()]);
  const delPanel = catalogo.filter((p) => p.delPanel);
  const total = (slug: string, talles: string[]) => talles.reduce((s, t) => s + (stock[skuDe(slug, t)] ?? 0), 0);

  return (
    <div className="contenedor admin">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
        <h1>Productos</h1>
        <Link href="/admin" className="mini borde" style={{ display: "inline-flex", alignItems: "center" }}>
          ← Panel de stock
        </Link>
      </div>

      {almacen.nombre === "prueba" && (
        <div className="admin-aviso">
          <strong>Versión de prueba.</strong> Podés probar la carga, pero lo que cargues se guarda solo en memoria
          y desaparece solo al rato. Cuando esté conectada la base de datos (Supabase), queda guardado para siempre.
        </div>
      )}

      <h2 style={{ marginTop: 32 }}>Cargar un producto nuevo</h2>
      <p style={{ color: "var(--gris)", fontSize: 14, marginTop: -6 }}>
        Completá los datos, subí las fotos y apretá <strong>Publicar</strong>. Aparece en la tienda al instante.
      </p>
      <FormProducto subcategorias={SUBCATEGORIAS} />

      <h2>Cargados desde el panel</h2>
      {delPanel.length === 0 ? (
        <p style={{ color: "var(--gris)" }}>Todavía no cargaste ninguno.</p>
      ) : (
        <div className="lista-productos">
          {delPanel.map((p) => (
            <div key={p.slug} className="fila-producto">
              <img src={p.imagenes[0]} alt="" />
              <div>
                <Link href={`/producto/${p.slug}`} target="_blank" style={{ fontWeight: 500 }}>
                  {p.nombre}
                </Link>
                <div style={{ color: "var(--gris)", fontSize: 13 }}>
                  {p.categoria}{p.subcategoria ? ` · ${p.subcategoria}` : ""} · {pesos(p.precio)} · {p.colores?.length ? `Colores ${p.colores.map((c) => c.nombre).join(", ")} · ` : ""}Talles {p.talles.join(", ")} · Hay {total(p.slug, variantes(p))}
                </div>
              </div>
              <BotonQuitar slug={p.slug} />
            </div>
          ))}
        </div>
      )}

      <p style={{ color: "var(--gris)", fontSize: 13, marginTop: 30 }}>
        Los productos que ya estaban antes ({catalogo.length - delPanel.length}) están escritos en el código de la
        tienda y no se pueden quitar desde acá. El stock de todos se maneja desde el{" "}
        <Link href="/admin" style={{ textDecoration: "underline" }}>panel de stock</Link>.
      </p>
    </div>
  );
}
