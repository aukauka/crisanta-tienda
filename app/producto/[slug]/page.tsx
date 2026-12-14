import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { skuDe, variantes } from "@/lib/productos";
import { productoPorSlug } from "@/lib/catalogo";
import { almacen } from "@/lib/stock";
import { pesos } from "@/lib/util";
import { Ficha } from "./Ficha";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await productoPorSlug((await params).slug);
  return { title: p?.nombre ?? "Producto" };
}

export default async function PaginaProducto({ params }: Props) {
  const p = await productoPorSlug((await params).slug);
  if (!p) notFound();
  const stock = await almacen.leerStock();
  const porVariante = Object.fromEntries(variantes(p).map((v) => [v, stock[skuDe(p.slug, v)] ?? 0]));

  return (
    <div className="contenedor">
      <div className="ficha">
        <Ficha
          producto={{ slug: p.slug, nombre: p.nombre, precio: p.precio, talles: p.talles, imagenes: p.imagenes, colores: p.colores }}
          stock={porVariante}
          encabezado={
            <>
              <span className="etiqueta">{p.subcategoria ? `${p.categoria} · ${p.subcategoria}` : p.categoria}</span>
              <h1>{p.nombre}</h1>
              <div className="precio">{pesos(p.precio)}</div>
              <p className="descripcion">{p.descripcion}</p>
            </>
          }
          pie={
            <div style={{ marginTop: 32 }}>
              <span className="etiqueta">Detalles</span>
              <ul>
                {p.detalles.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          }
        />
      </div>
    </div>
  );
}
