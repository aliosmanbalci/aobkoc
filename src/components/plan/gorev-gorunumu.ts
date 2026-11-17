/**
 * Görev türü simgeleri ve durum renkleri. Koç ve öğrenci ekranları aynı görünümü kullanır.
 * Renk tek başına anlam taşımaz: her durumun bir simgesi ve (tr.secenekler.gorevDurumu'nda) bir adı vardır.
 */
import {
  BookOpen,
  Circle,
  CircleCheck,
  CircleDashed,
  CircleX,
  ClipboardList,
  FileText,
  PencilLine,
  PlayCircle,
  Repeat,
  RotateCcw,
  Shapes,
  ThumbsUp,
  type LucideIcon,
} from "lucide-react";
import type { Enums } from "@/lib/supabase/database.types";

export const TUR_SIMGESI: Record<Enums<"task_type">, LucideIcon> = {
  konu_calisma: BookOpen,
  soru_cozumu: PencilLine,
  tekrar: Repeat,
  video_ders: PlayCircle,
  deneme: ClipboardList,
  paragraf_okuma: FileText,
  diger: Shapes,
};

type Gorunum = {
  simge: LucideIcon;
  /** Açık zemin (rozet). */
  rozet: string;
  /** Dolu zemin (seçili düğme). */
  dolu: string;
  /** Yalnızca yazı/simge rengi. */
  yazi: string;
};

/** Yeşil tamamlandı, sarı kısmen, kırmızı yapılamadı, gri bekliyor. */
export const DURUM_GORUNUMU: Record<Enums<"task_status">, Gorunum> = {
  tamamlandi: {
    simge: CircleCheck,
    rozet: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
    dolu: "border-green-700 bg-green-600 text-white hover:bg-green-700 dark:border-green-500 dark:bg-green-700",
    yazi: "text-green-700 dark:text-green-400",
  },
  kismen: {
    simge: CircleDashed,
    rozet: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
    dolu: "border-yellow-500 bg-yellow-400 text-yellow-950 hover:bg-yellow-500 dark:border-yellow-400 dark:bg-yellow-500",
    yazi: "text-yellow-700 dark:text-yellow-400",
  },
  yapilamadi: {
    simge: CircleX,
    rozet: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
    dolu: "border-red-700 bg-red-600 text-white hover:bg-red-700 dark:border-red-500 dark:bg-red-700",
    yazi: "text-red-700 dark:text-red-400",
  },
  bekliyor: {
    simge: Circle,
    rozet: "bg-muted text-muted-foreground",
    dolu: "bg-muted text-foreground",
    yazi: "text-muted-foreground",
  },
};

/** Koçun inceleme sonucu: Onaylandı / Tekrar et. */
export const INCELEME_SIMGESI: Record<Enums<"review_status">, LucideIcon> = {
  onaylandi: ThumbsUp,
  tekrar_et: RotateCcw,
};
