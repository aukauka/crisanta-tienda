// ─────────────────────────────────────────────────────────────
//  CATÁLOGO DE PRODUCTOS FIJOS (escritos en el código)
//  Los productos nuevos se cargan desde el panel /admin/productos y
//  se guardan en Supabase. Esta lista queda para los que ya estaban.
//  Para cambiar uno de estos, se edita esta lista.
//  - "slug" es el nombre corto que aparece en la dirección web.
//  - "precio" va en pesos, sin puntos.
//  - "imagenes" son archivos dentro de /public/productos.
//  - "stockInicial" se usa solo en el modo de prueba. El stock real
//    vive en la base de datos y se maneja desde /admin.
// ─────────────────────────────────────────────────────────────

export type Categoria = "Remeras" | "Pantalones";

export type Color = { nombre: string; imagenes: string[] };

export type Producto = {
  slug: string;
  nombre: string;
  categoria: Categoria;
  subcategoria?: string;
  precio: number;
  descripcion: string;
  detalles: string[];
  talles: string[];
  imagenes: string[];
  /** Si viene en varios colores: cada color con sus fotos. El stock se lleva por color y talle. */
  colores?: Color[];
  destacado?: boolean;
  stockInicial: Record<string, number>;
  /** true si se cargó desde el panel (se puede quitar desde ahí). */
  delPanel?: boolean;
};

export const CATEGORIAS: Categoria[] = ["Remeras", "Pantalones"];

/** Subcategorías de cada categoría (se eligen al cargar un producto y sirven de filtro en la tienda). */
export const SUBCATEGORIAS: Record<Categoria, string[]> = {
  Remeras: ["Manga corta", "Manga larga", "Musculosas"],
  Pantalones: ["Jeans", "Shorts", "Sastreros"],
};

export const productos: Producto[] = [
  {
    slug: "wide-leg-jean-celeste",
    nombre: "Wide Leg Jean Elastizado Celeste",
    categoria: "Pantalones",
    subcategoria: "Jeans",
    precio: 49800,
    descripcion:
      "El celeste lavado que no puede faltar en tu placard. Tiro alto que estiliza, pierna amplia que cae recta hasta los pies y un tono claro, fresco y luminoso, ideal para los días de sol. Las costuras en contraste y la etiqueta de cuero Crisanta le suman ese detalle artesanal que lo hace especial. Combinalo con una remera básica y zapatillas blancas, o con una camisa y sandalias para una salida.",
    detalles: [
      "Art. 0329",
      "Denim elastizado, celeste lavado",
      "Tiro alto, pierna wide leg (amplia y recta)",
      "Cinco bolsillos y costuras en contraste",
      "Etiqueta de cuero Crisanta en la cintura",
    ],
    talles: ["24", "26", "28", "30", "32", "34"],
    imagenes: [
      "/productos/wide-leg-jean-celeste-1.jpg",
      "/productos/wide-leg-jean-celeste-2.jpg",
      "/productos/wide-leg-jean-celeste-3.jpg",
    ],
    destacado: true,
    stockInicial: { "24": 2, "26": 3, "28": 3, "30": 3, "32": 2, "34": 2 },
  },
  {
    slug: "wide-leg-jean-azul-intenso",
    nombre: "Wide Leg Jean Elastizado Azul Intenso",
    categoria: "Pantalones",
    subcategoria: "Jeans",
    precio: 45900,
    descripcion:
      "Ese jean que vas a querer usar todos los días. Tiro alto que marca la cintura, pierna amplia que cae recta hasta los pies y un azul profundo que combina con todo. Las costuras en contraste y la etiqueta de cuero Crisanta le dan ese toque artesanal que lo hace único. Llevalo con zapatillas y remera para el día, o con tacos y blazer para la noche.",
    detalles: [
      "Art. 0330",
      "Denim elastizado, azul intenso",
      "Tiro alto, pierna wide leg (amplia y recta)",
      "Cinco bolsillos y costuras en contraste",
      "Etiqueta de cuero Crisanta en la cintura",
    ],
    talles: ["24", "26", "28", "30", "32", "34"],
    imagenes: [
      "/productos/wide-leg-jean-azul-intenso-1.jpg",
      "/productos/wide-leg-jean-azul-intenso-2.jpg",
      "/productos/wide-leg-jean-azul-intenso-3.jpg",
      "/productos/wide-leg-jean-azul-intenso-4.jpg",
    ],
    destacado: true,
    stockInicial: { "24": 2, "26": 3, "28": 3, "30": 3, "32": 2, "34": 2 },
  },
];

/** Código único de cada combinación producto + talle. Es lo que se usa en el stock. */
export function skuDe(slug: string, talle: string) {
  return `${slug}__${talle}`.toLowerCase();
}

/** Combinaciones producto + talle de la lista fija (para el stock inicial del modo de prueba). */
export function skusDelCodigo() {
  return productos.flatMap((p) => variantes(p).map((t) => ({ sku: skuDe(p.slug, t), producto: p, talle: t })));
}

/** Pasa un nombre a un texto apto para la dirección web: "Remera Básica" → "remera-basica". */
export function aSlug(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Nombre de una variante con color, ej. "Negro · S". Es lo que se guarda como "talle" en el carrito y el stock. */
export function variante(color: string | null | undefined, talle: string) {
  return color ? `${color} · ${talle}` : talle;
}

/** Todas las combinaciones que se venden (talles, o color + talle si tiene colores). */
export function variantes(p: Pick<Producto, "talles" | "colores">) {
  return p.colores?.length ? p.colores.flatMap((c) => p.talles.map((t) => variante(c.nombre, t))) : p.talles;
}
