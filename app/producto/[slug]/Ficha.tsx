"use client";

import { useState, type ReactNode } from "react";
import type { Color } from "@/lib/productos";
import { variante } from "@/lib/productos";
import { ElegirTalle } from "./ElegirTalle";

type Props = {
  producto: { slug: string; nombre: string; precio: number; talles: string[]; imagenes: string[]; colores?: Color[] };
  /** Stock por variante ("S", o "Negro · S" si tiene colores). */
  stock: Record<string, number>;
  encabezado: ReactNode;
  pie: ReactNode;
};

/** Fotos + elección de color y talle. Al cambiar de color cambian las fotos. */
export function Ficha({ producto, stock, encabezado, pie }: Props) {
  const colores = producto.colores ?? [];
  const hayStock = (c: string) => producto.talles.some((t) => (stock[variante(c, t)] ?? 0) > 0);
  const [color, setColor] = useState<string | null>(
    colores.length ? (colores.find((c) => hayStock(c.nombre)) ?? colores[0]).nombre : null,
  );
  const elegido = colores.find((c) => c.nombre === color);
  const fotos = elegido?.imagenes ?? producto.imagenes;
  const stockDelColor = Object.fromEntries(producto.talles.map((t) => [t, stock[variante(color, t)] ?? 0]));

  return (
    <>
      <div className="fotos">
        {fotos.map((src, i) => (
          <img key={src} src={src} alt={`${producto.nombre}${color ? ` ${color.toLowerCase()}` : ""}, foto ${i + 1}`} />
        ))}
      </div>
      <div className="info">
        {encabezado}
        {colores.length > 0 && (
          <div style={{ marginBottom: 22 }}>
            <span className="etiqueta">Color: {color}</span>
            <div className="talles colores">
              {colores.map((c) => (
                <button
                  key={c.nombre}
                  className={`talle color ${color === c.nombre ? "elegido" : ""} ${hayStock(c.nombre) ? "" : "sin-stock"}`}
                  onClick={() => setColor(c.nombre)}
                  aria-pressed={color === c.nombre}
                >
                  <img src={c.imagenes[0]} alt="" />
                  {c.nombre}
                </button>
              ))}
            </div>
          </div>
        )}
        <ElegirTalle
          key={color ?? ""}
          producto={{ slug: producto.slug, nombre: producto.nombre, precio: producto.precio, imagen: fotos[0], talles: producto.talles }}
          stock={stockDelColor}
          color={color}
          todoAgotadoGeneral={colores.length ? !colores.some((c) => hayStock(c.nombre)) : undefined}
        />
        {pie}
      </div>
    </>
  );
}
