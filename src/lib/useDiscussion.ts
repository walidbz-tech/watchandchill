import { useCallback, useEffect, useState } from "react";
import type { Kind } from "../api";
import { useAuth } from "./auth";
import { MediaComment, listTitleComments, signPaths } from "./mediaComments";

export interface Discussion {
  kind: Kind;
  externalId: number;
  comments: MediaComment[];
  urls: Record<string, string>; // chemin de fichier -> lien temporaire
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  me: string | null;
}

// Charge d'un coup tous les commentaires d'un titre ; chaque fil (titre, épisode) filtre ce qui le concerne.
export function useDiscussion(kind: Kind, externalId: number): Discussion {
  const { session } = useAuth();
  const me = session?.user.id ?? null;
  const [comments, setComments] = useState<MediaComment[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(!!me);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!me) return;
    try {
      const list = await listTitleComments(kind, externalId);
      setComments(list);
      const wanted = list.flatMap((c) => [c.image_path, c.audio_path]).filter((p): p is string => !!p);
      setUrls((prev) => ({ ...prev }));
      const missing = wanted.filter((p) => !(p in urls));
      if (missing.length > 0) {
        const signed = await signPaths(missing);
        setUrls((prev) => ({ ...prev, ...signed }));
      }
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, kind, externalId]);

  useEffect(() => {
    setComments([]);
    setLoading(!!me);
    void reload();
  }, [reload, me]);

  return { kind, externalId, comments, urls, loading, error, reload, me };
}
