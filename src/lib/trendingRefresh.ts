import { supabase } from "./supabase";

const STARTED_KEY = "trending-refresh-checked";
const MAX_CALLS = 60; // ~33 appels suffisent pour tout le catalogue TVmaze

// À chaque ouverture de l'appli : le serveur compare la date de la dernière mise à jour avec 7 jours.
// Si les données sont plus anciennes, il en rafraîchit un morceau par appel ; on rappelle jusqu'à "fresh".
// Aucun affichage : la page Trending utilisera simplement les données à jour au prochain chargement.
export async function refreshTrendingIfStale(): Promise<void> {
  try {
    if (sessionStorage.getItem(STARTED_KEY)) return; // une seule vérification par onglet ouvert
    sessionStorage.setItem(STARTED_KEY, "1");
  } catch {
    /* stockage indisponible : on vérifie quand même */
  }
  for (let i = 0; i < MAX_CALLS; i++) {
    const { data, error } = await supabase.functions.invoke("trending-refresh");
    const status = (data as { status?: string } | null)?.status;
    if (error || status !== "running") return; // fresh, busy (quelqu'un d'autre s'en occupe) ou erreur : on s'arrête
  }
}
