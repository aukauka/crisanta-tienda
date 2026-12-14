import "server-only";
import { almacenPrueba } from "./prueba";
import { almacenSupabase } from "./supabase";
import { haySupabase } from "@/lib/supabase";

export * from "./tipos";

/** Si están cargadas las claves de Supabase, usa la base real. Si no, el modo de prueba. */
export const almacen = haySupabase ? almacenSupabase : almacenPrueba;

/** Minutos que se guarda el stock de una compra web mientras la persona paga. */
export const MINUTOS_RESERVA = 30;
