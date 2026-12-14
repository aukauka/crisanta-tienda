"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Foto = { id: number; archivo: Blob; url: string };
type Talle = { talle: string; cantidad: string };
type ColorCarga = { id: number; nombre: string; fotos: Foto[]; cantidades: Record<string, string> };

const MAX_FOTOS = 8;
const LADO_MAXIMO = 1600;

const PRESETS: { texto: string; talles: string[] }[] = [
  { texto: "S a XL", talles: ["S", "M", "L", "XL"] },
  { texto: "XS a XXL", talles: ["XS", "S", "M", "L", "XL", "XXL"] },
  { texto: "Jean 24 a 34", talles: ["24", "26", "28", "30", "32", "34"] },
  { texto: "36 a 46", talles: ["36", "38", "40", "42", "44", "46"] },
  { texto: "Único", talles: ["Único"] },
];

/** Achica la foto en el celular antes de subirla (más rápido y ocupa menos lugar). */
async function achicar(archivo: File): Promise<Blob> {
  try {
    const img = await createImageBitmap(archivo);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * escala);
    canvas.height = Math.round(img.height * escala);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // por si la foto tiene partes transparentes
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.86));
    if (blob) return blob;
  } catch {
    // Si el navegador no puede leerla, se manda tal cual y el servidor decide.
  }
  return archivo;
}

let siguienteId = 1;

export function FormProducto({ subcategorias }: { subcategorias: Record<string, string[]> }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [conColores, setConColores] = useState(false);
  const [colores, setColores] = useState<ColorCarga[]>([]);
  const [talles, setTalles] = useState<Talle[]>([]);
  const [nuevoTalle, setNuevoTalle] = useState("");
  const [categoria, setCategoria] = useState("");
  const [preparando, setPreparando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState<{ slug: string; aviso: string | null } | null>(null);

  // Liberar las vistas previas al salir.
  const fotosRef = useRef(fotos);
  fotosRef.current = [...fotos, ...colores.flatMap((c) => c.fotos)];
  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  function sumarColor() {
    setColores((cs) => [...cs, { id: siguienteId++, nombre: "", fotos: [], cantidades: {} }]);
  }
  function cambiarColor(id: number, cambio: Partial<ColorCarga> | ((c: ColorCarga) => Partial<ColorCarga>)) {
    setColores((cs) => cs.map((c) => (c.id === id ? { ...c, ...(typeof cambio === "function" ? cambio(c) : cambio) } : c)));
  }
  function quitarColor(id: number) {
    setColores((cs) => {
      cs.find((c) => c.id === id)?.fotos.forEach((f) => URL.revokeObjectURL(f.url));
      return cs.filter((c) => c.id !== id);
    });
  }

  function usarPreset(lista: string[]) {
    setTalles((ts) => lista.map((t) => ({ talle: t, cantidad: ts.find((x) => x.talle === t)?.cantidad ?? "" })));
  }

  function sumarTalle() {
    const t = nuevoTalle.trim();
    if (!t) return;
    if (!talles.some((x) => x.talle.toLowerCase() === t.toLowerCase())) setTalles((ts) => [...ts, { talle: t, cantidad: "" }]);
    setNuevoTalle("");
  }

  async function publicar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setListo(null);
    if (!talles.length) return setError("Agregá al menos un talle.");
    if (conColores) {
      if (!colores.length) return setError("Agregá al menos un color.");
      const sinNombre = colores.find((c) => !c.nombre.trim());
      if (sinNombre) return setError("Hay un color sin nombre.");
      const sinFotos = colores.find((c) => !c.fotos.length);
      if (sinFotos) return setError(`Agregá al menos una foto del color ${sinFotos.nombre}.`);
    } else if (!fotos.length) return setError("Agregá al menos una foto.");

    const datos = new FormData(e.currentTarget);
    datos.set("talles", JSON.stringify(talles.map((t) => ({ talle: t.talle, cantidad: Number(t.cantidad) || 0 }))));
    if (conColores) {
      datos.set(
        "colores",
        JSON.stringify(
          colores.map((c) => ({
            nombre: c.nombre.trim(),
            cantidades: Object.fromEntries(talles.map((t) => [t.talle, Number(c.cantidades[t.talle]) || 0])),
          })),
        ),
      );
      colores.forEach((c, i) => c.fotos.forEach((f, j) => datos.append(`fotos_${i}`, f.archivo, `color-${i + 1}-foto-${j + 1}.jpg`)));
    } else {
      fotos.forEach((f, i) => datos.append("fotos", f.archivo, `foto-${i + 1}.jpg`));
    }

    setEnviando(true);
    try {
      const res = await fetch("/api/admin/productos", { method: "POST", body: datos });
      const r = await res.json().catch(() => ({ error: `Error ${res.status}` }));
      if (!res.ok) throw new Error(r.error ?? "Algo salió mal");
      setListo({ slug: r.slug, aviso: r.aviso });
      formRef.current?.reset();
      fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url));
      setFotos([]);
      setColores([]);
      setConColores(false);
      setTalles([]);
      setCategoria("");
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={publicar} className="tarjeta-mayorista form-producto">
      {listo && (
        <div className="admin-ok">
          <strong>¡Publicado!</strong> Ya está en la tienda.{" "}
          <Link href={`/producto/${listo.slug}`} target="_blank">Verlo →</Link>
          {listo.aviso && <p className="error" style={{ margin: "8px 0 0" }}>{listo.aviso}</p>}
        </div>
      )}

      <div className="campo">
        <label htmlFor="nombre">Nombre</label>
        <input id="nombre" name="nombre" required maxLength={100} placeholder="Ej: Wide Leg Jean Elastizado Negro" />
      </div>

      <div className="dos-columnas">
        <div className="campo">
          <label htmlFor="categoria">Categoría</label>
          <select id="categoria" name="categoria" required value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="" disabled>Elegí…</option>
            {Object.keys(subcategorias).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="subcategoria">Tipo</label>
          <select id="subcategoria" name="subcategoria" required defaultValue="" key={categoria} disabled={!categoria}>
            <option value="" disabled>{categoria ? "Elegí…" : "Primero la categoría"}</option>
            {(subcategorias[categoria] ?? []).map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="dos-columnas">
        <div className="campo">
          <label htmlFor="articulo">Artículo (opcional)</label>
          <input id="articulo" name="articulo" maxLength={20} placeholder="Ej: 0331" />
        </div>
        <div className="campo">
          <label htmlFor="precio">Precio en pesos</label>
          <input id="precio" name="precio" required inputMode="numeric" placeholder="Ej: 45900" />
        </div>
      </div>

      <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14 }}>
        <input
          type="checkbox"
          checked={conColores}
          onChange={(e) => {
            setConColores(e.target.checked);
            if (e.target.checked && !colores.length) sumarColor();
          }}
        />{" "}
        Viene en varios colores (cada color con sus fotos y su stock)
      </label>

      {!conColores && (
        <div className="campo">
          <label>Fotos (la primera es la de portada)</label>
          <EditorFotos fotos={fotos} setFotos={setFotos} setError={setError} setPreparando={setPreparando} preparando={preparando} />
        </div>
      )}

      <div className="campo">
        <label>{conColores ? "Talles" : "Talles y stock de cada uno"}</label>
        <div className="presets">
          {PRESETS.map((p) => (
            <button key={p.texto} type="button" className="mini borde" onClick={() => usarPreset(p.talles)}>
              {p.texto}
            </button>
          ))}
        </div>
        {talles.length > 0 && (
          <div className="talles-carga">
            {talles.map((t, i) => (
              <div key={t.talle} className="talle-carga">
                <span>{t.talle}</span>
                {!conColores && <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  aria-label={`Stock talle ${t.talle}`}
                  value={t.cantidad}
                  onChange={(e) => setTalles((ts) => ts.map((x, j) => (j === i ? { ...x, cantidad: e.target.value } : x)))}
                />}
                <button type="button" onClick={() => setTalles((ts) => ts.filter((_, j) => j !== i))} aria-label={`Quitar talle ${t.talle}`}>✕</button>
              </div>
            ))}
          </div>
        )}
        <div className="form-linea">
          <input
            value={nuevoTalle}
            onChange={(e) => setNuevoTalle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                sumarTalle();
              }
            }}
            placeholder="Otro talle"
            maxLength={12}
            style={{ width: 120 }}
          />
          <button type="button" className="mini borde" onClick={sumarTalle}>Sumar talle</button>
        </div>
      </div>

      {conColores && (
        <div className="campo">
          <label>Colores</label>
          {colores.map((c, i) => (
            <div key={c.id} className="color-carga">
              <div className="form-linea">
                <input
                  value={c.nombre}
                  onChange={(e) => cambiarColor(c.id, { nombre: e.target.value })}
                  placeholder={`Color ${i + 1} (ej: Negro)`}
                  maxLength={30}
                  aria-label={`Nombre del color ${i + 1}`}
                  style={{ flex: 1 }}
                />
                <button type="button" className="mini borde" onClick={() => quitarColor(c.id)}>Quitar color</button>
              </div>
              <EditorFotos
                fotos={c.fotos}
                setFotos={(f) => cambiarColor(c.id, (x) => ({ fotos: typeof f === "function" ? f(x.fotos) : f }))}
                setError={setError}
                setPreparando={setPreparando}
                preparando={preparando}
              />
              {talles.length > 0 ? (
                <div className="talles-carga">
                  {talles.map((t) => (
                    <div key={t.talle} className="talle-carga">
                      <span>{t.talle}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        placeholder="0"
                        aria-label={`Stock ${c.nombre || `color ${i + 1}`} talle ${t.talle}`}
                        value={c.cantidades[t.talle] ?? ""}
                        onChange={(e) => cambiarColor(c.id, (x) => ({ cantidades: { ...x.cantidades, [t.talle]: e.target.value } }))}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ color: "var(--gris)", fontSize: 13, margin: 0 }}>Elegí los talles arriba para cargar el stock de este color.</p>
              )}
            </div>
          ))}
          <div>
            <button type="button" className="mini borde" onClick={sumarColor}>+ Sumar otro color</button>
          </div>
        </div>
      )}

      <div className="campo">
        <label htmlFor="descripcion">Descripción</label>
        <textarea id="descripcion" name="descripcion" maxLength={2000} style={{ height: 120 }} placeholder="Cómo es la prenda, cómo combinarla…" />
      </div>

      <div className="campo">
        <label htmlFor="detalles">Detalles (opcional, uno por renglón)</label>
        <textarea id="detalles" name="detalles" maxLength={1500} placeholder={"Denim elastizado\nTiro alto\nCinco bolsillos"} />
      </div>

      <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14 }}>
        <input type="checkbox" name="destacado" value="si" defaultChecked /> Mostrarlo también en la portada
      </label>

      {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
      <button className="boton" disabled={enviando || preparando}>{enviando ? "Publicando…" : "Publicar"}</button>
    </form>
  );
}

export function BotonQuitar({ slug }: { slug: string }) {
  const router = useRouter();
  const [seguro, setSeguro] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState("");

  async function quitar() {
    setTrabajando(true);
    setError("");
    const res = await fetch(`/api/admin/productos?slug=${encodeURIComponent(slug)}`, { method: "DELETE" });
    const r = await res.json().catch(() => ({}));
    setTrabajando(false);
    if (!res.ok) return setError(r.error ?? "No se pudo quitar");
    router.refresh();
  }

  return (
    <div style={{ textAlign: "right" }}>
      {seguro ? (
        <div className="form-linea" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="mini" onClick={quitar} disabled={trabajando}>
            {trabajando ? "Quitando…" : "Sí, quitar"}
          </button>
          <button type="button" className="mini borde" onClick={() => setSeguro(false)} disabled={trabajando}>No</button>
        </div>
      ) : (
        <button type="button" className="mini borde" onClick={() => setSeguro(true)}>Quitar de la tienda</button>
      )}
      {error && <p className="error" style={{ margin: "6px 0 0", fontSize: 13 }}>{error}</p>}
    </div>
  );
}

type SetFotos = (f: Foto[] | ((prev: Foto[]) => Foto[])) => void;

/** Fotos de un producto (o de un color): agregar, ordenar y quitar. */
function EditorFotos({
  fotos,
  setFotos,
  setError,
  preparando,
  setPreparando,
}: {
  fotos: Foto[];
  setFotos: SetFotos;
  setError: (e: string) => void;
  preparando: boolean;
  setPreparando: (v: boolean) => void;
}) {
  async function agregarFotos(e: React.ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!archivos.length) return;
    setError("");
    const lugar = MAX_FOTOS - fotos.length;
    if (archivos.length > lugar) setError(`Máximo ${MAX_FOTOS} fotos: se agregaron solo las primeras.`);
    setPreparando(true);
    const nuevas: Foto[] = [];
    for (const a of archivos.slice(0, Math.max(0, lugar))) {
      const archivo = await achicar(a);
      nuevas.push({ id: siguienteId++, archivo, url: URL.createObjectURL(archivo) });
    }
    setFotos((fs) => [...fs, ...nuevas]);
    setPreparando(false);
  }

  function moverFoto(i: number, paso: number) {
    setFotos((fs) => {
      const j = i + paso;
      if (j < 0 || j >= fs.length) return fs;
      const copia = [...fs];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
  }

  function quitarFoto(id: number) {
    setFotos((fs) => {
      const f = fs.find((x) => x.id === id);
      if (f) URL.revokeObjectURL(f.url);
      return fs.filter((x) => x.id !== id);
    });
  }

  return (
    <div className="fotos-carga">
      {fotos.map((f, i) => (
        <div key={f.id} className="foto-carga">
          <img src={f.url} alt={`Foto ${i + 1}`} />
          {i === 0 && <span className="portada-tag">Portada</span>}
          <div className="foto-botones">
            <button type="button" onClick={() => moverFoto(i, -1)} disabled={i === 0} aria-label="Mover a la izquierda">◀</button>
            <button type="button" onClick={() => quitarFoto(f.id)} aria-label="Quitar foto">✕</button>
            <button type="button" onClick={() => moverFoto(i, 1)} disabled={i === fotos.length - 1} aria-label="Mover a la derecha">▶</button>
          </div>
        </div>
      ))}
      {fotos.length < MAX_FOTOS && (
        <label className="foto-agregar">
          <input type="file" accept="image/*" multiple onChange={agregarFotos} hidden />
          {preparando ? "Preparando…" : "+ Agregar fotos"}
        </label>
      )}
    </div>
  );
}
