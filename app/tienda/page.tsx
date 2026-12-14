import Link from "next/link";
import type { Metadata } from "next";
import { TarjetaProducto } from "@/components/TarjetaProducto";
import { CATEGORIAS, SUBCATEGORIAS, skuDe, variantes, type Categoria } from "@/lib/productos";
import { listarProductos } from "@/lib/catalogo";
import { almacen } from "@/lib/stock";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tienda" };

export default async function Tienda({ searchParams }: { searchParams: Promise<{ categoria?: string; tipo?: string }> }) {
  const { categoria, tipo } = await searchParams;
  const [stock, productos] = await Promise.all([almacen.leerStock(), listarProductos()]);
  const subcategorias = SUBCATEGORIAS[categoria as Categoria] ?? [];
  const lista = productos.filter(
    (p) => (!categoria || p.categoria === categoria) && (!tipo || p.subcategoria === tipo),
  );

  return (
    <div className="contenedor">
      <div className="cabeza-pagina">
        <span className="etiqueta">{lista.length} {lista.length === 1 ? "producto" : "productos"}</span>
        <h1 style={{ marginTop: 8 }}>{tipo ?? categoria ?? "Tienda"}</h1>
      </div>
      <div className="filtros">
        <Link href="/tienda" className={!categoria ? "activo" : ""}>Todo</Link>
        {CATEGORIAS.map((c) => (
          <Link key={c} href={`/tienda?categoria=${c}`} className={categoria === c ? "activo" : ""}>{c}</Link>
        ))}
      </div>
      {subcategorias.length > 0 && (
        <div className="filtros sub">
          <Link href={`/tienda?categoria=${categoria}`} className={!tipo ? "activo" : ""}>Todos</Link>
          {subcategorias.map((t) => (
            <Link
              key={t}
              href={`/tienda?categoria=${categoria}&tipo=${encodeURIComponent(t)}`}
              className={tipo === t ? "activo" : ""}
            >
              {t}
            </Link>
          ))}
        </div>
      )}
      {lista.length === 0 && <p className="vacio">Pronto vas a encontrar productos acá.</p>}
      <div className="grilla" style={{ marginBottom: 90 }}>
        {lista.map((p) => (
          <TarjetaProducto
            key={p.slug}
            p={p}
            disponible={variantes(p).reduce((s, t) => s + (stock[skuDe(p.slug, t)] ?? 0), 0)}
          />
        ))}
      </div>
    </div>
  );
}
