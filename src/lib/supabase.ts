import { createClient } from "@supabase/supabase-js";

// L'URL et la clé "publishable" sont publiques par conception :
// les données sont protégées par les règles RLS de la base, pas par le secret de cette clé.
const url = import.meta.env.VITE_SUPABASE_URL ?? "https://jmdjdfbmpmphhbltnpdf.supabase.co";
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_7RPxRCxGmN3mOufgkyCTCg_P2yzcgxo";

export const supabase = createClient(url, key);
