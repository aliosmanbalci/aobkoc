import "server-only";
/**
 * Koç ekranlarının veri okuması. Hepsi koçun kendi oturumuyla (RLS altında) çalışır: koç yalnızca kendisine
 * bağlı öğrencilerin kayıtlarını görür. Admin anahtarı kullanılmaz.
 * Koçun özel notu (week_coach_notes) yalnızca gorusmeNotlari'nda okunur; inceleme, yorum ve panel sorgularında yoktur.
 */
import type { KuyrukFiltresi } from "@/lib/koc/kuyruk";
import { gorevGeride, ilerleme, sonGunlerOzeti, type GorevDurumu } from "@/lib/plan/durum";
import type { Gorev } from "@/lib/plan/gorev";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import type { OgrenciTeslimi } from "@/lib/teslim/kurallar";
import { bugun as bugunAl, gunEkle, haftaBasi, haftaGunuGecerli, type HaftaGunu, type Tarih } from "@/lib/tarih/hafta";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type HaftaDurumu = Enums<"week_status">;

/** API tek sorguda en fazla 1000 satır döndürür (supabase/config.toml max_rows); fazlası sayfa sayfa okunur. */
const SAYFA = 1000;

async function sayfaSayfa<T>(
  sorgu: (ilk: number, son: number) => PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>,
): Promise<T[]> {
  const hepsi: T[] = [];
  for (let ilk = 0; ; ilk += SAYFA) {
    const { data, error } = await sorgu(ilk, ilk + SAYFA - 1);
    if (error) throw new Error(`Okunamadı: ${error.code} ${error.message}`);
    hepsi.push(...(data ?? []));
    if (!data || data.length < SAYFA) return hepsi;
  }
}

const gunGecerli = (d: unknown): HaftaGunu => (haftaGunuGecerli(d) ? d : 1);

/** Teslim satırından ekrandaki özet. */
function teslimOzeti(
  s: Pick<Tables<"submissions">, "solved" | "correct" | "wrong" | "blank" | "minutes" | "note" | "net"> & {
    submission_photos: { count: number }[];
  },
): OgrenciTeslimi {
  return {
    solved: s.solved,
    correct: s.correct,
    wrong: s.wrong,
    blank: s.blank,
    minutes: s.minutes,
    note: s.note,
    net: s.net,
    fotografSayisi: s.submission_photos[0]?.count ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Hafta kaydı
// ---------------------------------------------------------------------------

/**
 * `tarih`'i içeren haftanın ilk günü: kayıtlı bir hafta o günü kapsıyorsa onun başlangıcı (başlangıç günü
 * sonradan değişmiş olabilir), yoksa öğrencinin şimdiki başlangıç gününe göre hesaplanan gün.
 */
export async function haftaBasiBul(supabase: Supabase, ogrenciId: string, tarih: Tarih, gun: HaftaGunu): Promise<Tarih> {
  const { data } = await supabase
    .from("weeks")
    .select("start_date")
    .eq("student_id", ogrenciId)
    .gte("start_date", gunEkle(tarih, -6))
    .lte("start_date", tarih)
    .maybeSingle();
  return data?.start_date ?? haftaBasi(tarih, gun);
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

export type PanelOgrencisi = {
  id: string;
  ad: string;
  sinif: string | null;
  alan: Enums<"student_field"> | null;
  /** KVKK onayı verip hesabını kullanmaya başladı mı? */
  aktif: boolean;
  arsiv: boolean;
  /** YKS tarihi (profiles.exam_date) */
  sinavTarihi: Tarih | null;
  sonGiris: string | null;
  sonIslem: string | null;
  /** Bu haftanın planı: yok / taslak / yayında */
  haftaDurumu: HaftaDurumu | null;
  bugun: ReturnType<typeof ilerleme>;
  hafta: ReturnType<typeof ilerleme>;
  gerideGorev: number;
  sonGunler: ReturnType<typeof sonGunlerOzeti>;
  bekleyenInceleme: number;
  okunmamisYorum: number;
};

/**
 * Koç paneli: tüm öğrenciler (arşivdekiler dahil; ayırmak ekranın işi) ve her birinin bu haftası.
 * Sorgu sayısı öğrenci sayısından bağımsızdır: öğrenciler, sayaçlar (coach_student_stats), bugünü içeren haftalar
 * ve bugün ± 6 gündeki yayınlanmış görevler (gerekirse 1000'erli sayfalar hâlinde).
 * Yüzdeler, "geride" ve "Geride kalanlar" yalnızca öğrencinin gördüğü (yayınlanmış) görevleri sayar.
 */
export async function panelVerisi(kocId: string, bugunT: Tarih = bugunAl()): Promise<PanelOgrencisi[]> {
  const supabase = await createClient();
  const ilk = gunEkle(bugunT, -6);
  const son = gunEkle(bugunT, 6);

  const [{ data: ogrenciler, error }, { data: sayaclar }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, grade, field, week_start_day, archived, exam_date, last_seen_at, consents(id)")
      .eq("coach_id", kocId)
      .eq("role", "student")
      .order("full_name"),
    supabase.rpc("coach_student_stats"),
  ]);
  if (error) throw new Error(`Öğrenciler okunamadı: ${error.code} ${error.message}`);
  if (!ogrenciler.length) return [];
  const idler = ogrenciler.map((o) => o.id);

  const [haftalar, gorevler] = await Promise.all([
    sayfaSayfa((a, b) =>
      supabase
        .from("weeks")
        .select("student_id, start_date, status")
        .in("student_id", idler)
        .gte("start_date", ilk)
        .lte("start_date", bugunT)
        .order("id")
        .range(a, b),
    ),
    sayfaSayfa((a, b) =>
      supabase
        .from("tasks")
        .select("student_id, date, status, weeks!inner(status)")
        .in("student_id", idler)
        .eq("weeks.status", "published")
        .gte("date", ilk)
        .lte("date", son)
        .order("id")
        .range(a, b),
    ),
  ]);

  const sayac = new Map((sayaclar ?? []).map((s) => [s.student_id, s]));
  const buHafta = new Map(haftalar.map((h) => [h.student_id, h]));
  const gorevleri = new Map<string, { date: Tarih; status: GorevDurumu }[]>();
  for (const g of gorevler) {
    const liste = gorevleri.get(g.student_id) ?? [];
    liste.push({ date: g.date, status: g.status });
    gorevleri.set(g.student_id, liste);
  }

  return ogrenciler.map((o) => {
    const kayit = buHafta.get(o.id);
    const basi = kayit?.start_date ?? haftaBasi(bugunT, gunGecerli(o.week_start_day));
    const hepsi = gorevleri.get(o.id) ?? [];
    const haftanin = hepsi.filter((g) => g.date >= basi && g.date <= gunEkle(basi, 6));
    const s = sayac.get(o.id);
    return {
      id: o.id,
      ad: o.full_name,
      sinif: o.grade,
      alan: o.field,
      aktif: o.consents.length > 0,
      arsiv: o.archived,
      sinavTarihi: o.exam_date,
      sonGiris: o.last_seen_at,
      sonIslem: s?.last_activity_at ?? null,
      haftaDurumu: kayit?.status ?? null,
      bugun: ilerleme(hepsi.filter((g) => g.date === bugunT)),
      hafta: ilerleme(haftanin),
      gerideGorev: haftanin.filter((g) => gorevGeride(g.status, g.date, bugunT)).length,
      sonGunler: sonGunlerOzeti(hepsi, bugunT),
      bekleyenInceleme: s?.pending_reviews ?? 0,
      okunmamisYorum: s?.unread_comments ?? 0,
    };
  });
}

/** Üst menüdeki toplamlar: arşivdeki öğrenciler sayılmaz. */
export async function kocSayaclari(): Promise<{ inceleme: number; yorum: number }> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("coach_student_stats");
  const aktif = (data ?? []).filter((s) => !s.archived);
  return {
    inceleme: aktif.reduce((t, s) => t + s.pending_reviews, 0),
    yorum: aktif.reduce((t, s) => t + s.unread_comments, 0),
  };
}

// ---------------------------------------------------------------------------
// İnceleme kuyruğu
// ---------------------------------------------------------------------------


export type KuyrukOgesi = Pick<
  Tables<"tasks">,
  "id" | "date" | "exam" | "subject" | "topic" | "type" | "description" | "status" | "student_id" | "student_activity_at"
> & {
  ogrenci: string;
  teslim: OgrenciTeslimi | null;
  neden: string | null;
  okunmamisYorum: number;
};

/**
 * Öğrencinin işaretlediği, koçun henüz incelemediği görevler (arşivdeki öğrencilerinki hariç).
 * Varsayılan sıra: öğrencinin son işlemine göre eskiden yeniye (hiçbir teslim unutulmasın).
 */
export async function incelemeKuyrugu(kocId: string, filtre: KuyrukFiltresi): Promise<KuyrukOgesi[]> {
  const supabase = await createClient();
  const yeni = filtre.sira === "yeni";
  // supabase-js sorgu nesnesini yerinde değiştirir: her sayfa için yeniden kurulur.
  const data = await sayfaSayfa((a, b) => {
    let sorgu = supabase
      .from("tasks")
      .select(
        "id, date, exam, subject, topic, type, description, status, student_id, student_activity_at, ogrenci:profiles!tasks_student_id_fkey!inner(full_name, archived, coach_id), submissions(solved, correct, wrong, blank, minutes, note, net, reason_if_failed, submission_photos(count)), okunmamis:comments(count)",
      )
      .neq("status", "bekliyor")
      .is("review_status", null)
      .eq("ogrenci.archived", false)
      .eq("ogrenci.coach_id", kocId)
      .is("okunmamis.read_at", null)
      .neq("okunmamis.author_id", kocId);
    if (filtre.ogrenci) sorgu = sorgu.eq("student_id", filtre.ogrenci);
    if (filtre.gun) sorgu = sorgu.eq("date", filtre.gun);
    return sorgu
      .order("student_activity_at", { ascending: !yeni, nullsFirst: !yeni })
      .order("date", { ascending: !yeni })
      .order("id")
      .range(a, b);
  });

  return data.map(({ ogrenci, submissions: s, okunmamis, ...g }) => ({
    ...g,
    ogrenci: ogrenci.full_name,
    teslim: s ? teslimOzeti(s) : null,
    neden: s?.reason_if_failed ?? null,
    okunmamisYorum: okunmamis[0]?.count ?? 0,
  }));
}

// ---------------------------------------------------------------------------
// İnceleme ekranı
// ---------------------------------------------------------------------------

export type IncelemeGorevi = Omit<Gorev, "teslimVar"> & {
  student_id: string;
  student_activity_at: string | null;
  ogrenci: { id: string; ad: string; arsiv: boolean };
  hafta: { basi: Tarih; durum: HaftaDurumu };
  teslim: OgrenciTeslimi | null;
  neden: string | null;
  /** Bu görev bir "Tekrar et" kopyasıysa ilk görevin tarihi */
  ilkTarih: Tarih | null;
  /** Bu görevin kopyası varsa tarihi ve haftasının durumu */
  tekrar: { tarih: Tarih; durum: HaftaDurumu } | null;
};

/** Tek görev (koçun öğrencisinin değilse null). */
export async function incelemeGorevi(kocId: string, gorevId: string): Promise<IncelemeGorevi | null> {
  const supabase = await createClient();
  const { data: g } = await supabase
    .from("tasks")
    .select(
      "id, date, exam, subject, topic, type, target_questions, target_minutes, resource, description, photo_required, sort_order, status, review_status, repeated_from, student_id, student_activity_at, ogrenci:profiles!tasks_student_id_fkey!inner(id, full_name, archived, coach_id), weeks!inner(start_date, status), submissions(solved, correct, wrong, blank, minutes, note, net, reason_if_failed, submission_photos(count))",
    )
    .eq("id", gorevId)
    .eq("ogrenci.coach_id", kocId)
    .maybeSingle();
  if (!g) return null;

  const [{ data: ilk }, { data: kopya }] = await Promise.all([
    g.repeated_from
      ? supabase.from("tasks").select("date").eq("id", g.repeated_from).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("tasks").select("date, weeks!inner(status)").eq("repeated_from", g.id).maybeSingle(),
  ]);

  const { ogrenci, weeks, submissions: s, ...gorev } = g;
  return {
    ...gorev,
    ogrenci: { id: ogrenci.id, ad: ogrenci.full_name, arsiv: ogrenci.archived },
    hafta: { basi: weeks.start_date, durum: weeks.status },
    teslim: s ? teslimOzeti(s) : null,
    neden: s?.reason_if_failed ?? null,
    ilkTarih: ilk?.date ?? null,
    tekrar: kopya ? { tarih: kopya.date, durum: kopya.weeks.status } : null,
  };
}

/**
 * "Tekrar et" penceresi için: bugünden itibaren `gunSayisi` günün her biri hangi haftada?
 * yayinda / taslak / yok (taslak hafta açılacak).
 */
export async function kopyaGunleri(
  ogrenciId: string,
  bugunT: Tarih,
  gunSayisi = 14,
): Promise<{ tarih: Tarih; hafta: HaftaDurumu | null }[]> {
  const supabase = await createClient();
  const son = gunEkle(bugunT, gunSayisi - 1);
  const { data } = await supabase
    .from("weeks")
    .select("start_date, status")
    .eq("student_id", ogrenciId)
    .gte("start_date", gunEkle(bugunT, -6))
    .lte("start_date", son);
  const haftalar = data ?? [];
  return Array.from({ length: gunSayisi }, (_, i) => {
    const tarih = gunEkle(bugunT, i);
    const h = haftalar.find((w) => w.start_date <= tarih && gunEkle(w.start_date, 6) >= tarih);
    return { tarih, hafta: h?.status ?? null };
  });
}

// ---------------------------------------------------------------------------
// Öğrenci sayfası
// ---------------------------------------------------------------------------

export type OgrenciProfili = Pick<
  Tables<"profiles">,
  "id" | "full_name" | "phone" | "grade" | "field" | "target" | "exam_date" | "archived" | "last_seen_at"
> & { week_start_day: HaftaGunu; aktif: boolean };

export async function ogrenciProfili(kocId: string, ogrenciId: string): Promise<OgrenciProfili | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, phone, grade, field, target, exam_date, archived, last_seen_at, week_start_day, consents(id)")
    .eq("id", ogrenciId)
    .eq("coach_id", kocId)
    .eq("role", "student")
    .maybeSingle();
  if (!data) return null;
  const { consents, week_start_day, ...p } = data;
  return { ...p, week_start_day: gunGecerli(week_start_day), aktif: consents.length > 0 };
}

export type KocGorevSatiri = Pick<
  Gorev,
  "id" | "date" | "exam" | "subject" | "topic" | "type" | "description" | "status" | "review_status" | "sort_order"
> & {
  repeated_from: string | null;
  yayinda: boolean;
  teslim: OgrenciTeslimi | null;
  neden: string | null;
  okunmamisYorum: number;
};

/** Bir haftanın görevleri (taslak dahil) ve hedefleri. */
export async function haftaGorevleri(
  kocId: string,
  ogrenciId: string,
  basi: Tarih,
): Promise<{ gorevler: KocGorevSatiri[]; durum: HaftaDurumu | null; hedefler: string | null }> {
  const supabase = await createClient();
  const [{ data: gorevler, error }, { data: hafta }] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, date, exam, subject, topic, type, description, status, review_status, sort_order, repeated_from, weeks!inner(status), submissions(solved, correct, wrong, blank, minutes, note, net, reason_if_failed, submission_photos(count)), okunmamis:comments(count)",
      )
      .eq("student_id", ogrenciId)
      .gte("date", basi)
      .lte("date", gunEkle(basi, 6))
      .is("okunmamis.read_at", null)
      .neq("okunmamis.author_id", kocId),
    supabase.from("weeks").select("status, goals").eq("student_id", ogrenciId).eq("start_date", basi).maybeSingle(),
  ]);
  if (error) throw new Error(`Görevler okunamadı: ${error.code} ${error.message}`);

  return {
    durum: hafta?.status ?? null,
    hedefler: hafta?.goals ?? null,
    gorevler: gorevler.map(({ weeks, submissions: s, okunmamis, ...g }) => ({
      ...g,
      yayinda: weeks.status === "published",
      teslim: s ? teslimOzeti(s) : null,
      neden: s?.reason_if_failed ?? null,
      okunmamisYorum: okunmamis[0]?.count ?? 0,
    })),
  };
}

/** Öğrencinin tüm haftaları (yeniden eskiye), görev durumlarıyla. */
export async function haftaListesi(
  ogrenciId: string,
): Promise<{ basi: Tarih; durum: HaftaDurumu; durumlar: GorevDurumu[] }[]> {
  const supabase = await createClient();
  const data = await sayfaSayfa((a, b) =>
    supabase
      .from("weeks")
      .select("start_date, status, tasks(status)")
      .eq("student_id", ogrenciId)
      .order("start_date", { ascending: false })
      .range(a, b),
  );
  return data.map((h) => ({ basi: h.start_date, durum: h.status, durumlar: h.tasks.map((t) => t.status) }));
}

/** Görüşme notları: her haftanın hedefleri ve koçun özel notu (yeniden eskiye). Yalnızca koç ekranında kullanılır. */
export async function gorusmeNotlari(
  ogrenciId: string,
): Promise<{ basi: Tarih; durum: HaftaDurumu; hedefler: string; ozelNot: string }[]> {
  const supabase = await createClient();
  const data = await sayfaSayfa((a, b) =>
    supabase
      .from("weeks")
      .select("start_date, status, goals, week_coach_notes(body)")
      .eq("student_id", ogrenciId)
      .order("start_date", { ascending: false })
      .range(a, b),
  );
  return data.map((h) => ({
    basi: h.start_date,
    durum: h.status,
    hedefler: h.goals ?? "",
    ozelNot: h.week_coach_notes?.body ?? "",
  }));
}

/** Son haftanın bitişi (yoksa null): hafta başlangıç günü yalnızca bu, bugünden önceyse değiştirilebilir. */
export async function sonHaftaBitisi(ogrenciId: string): Promise<Tarih | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("weeks")
    .select("start_date")
    .eq("student_id", ogrenciId)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? gunEkle(data.start_date, 6) : null;
}

// ---------------------------------------------------------------------------
// Okunmamış yorumlar
// ---------------------------------------------------------------------------

export type OkunmamisYorum = {
  gorevId: string;
  tarih: Tarih;
  ders: Pick<Gorev, "exam" | "subject">;
  aciklama: string;
  ogrenci: string;
  sayi: number;
  son: string;
};

/** Öğrencilerin yazdığı, koçun okumadığı yorumlar, görev başına (arşivdeki öğrencilerinki hariç). */
export async function kocunOkunmamisYorumlari(kocId: string): Promise<OkunmamisYorum[]> {
  const supabase = await createClient();
  const data = await sayfaSayfa((a, b) =>
    supabase
      .from("comments")
      .select(
        "created_at, tasks!inner(id, date, exam, subject, description, ogrenci:profiles!tasks_student_id_fkey!inner(full_name, archived, coach_id))",
      )
      .is("read_at", null)
      .neq("author_id", kocId)
      .eq("tasks.ogrenci.archived", false)
      .eq("tasks.ogrenci.coach_id", kocId)
      .order("created_at", { ascending: false })
      .range(a, b),
  );

  const gorevler = new Map<string, OkunmamisYorum>();
  for (const y of data) {
    const t = y.tasks;
    const var_ = gorevler.get(t.id);
    if (var_) var_.sayi += 1;
    else
      gorevler.set(t.id, {
        gorevId: t.id,
        tarih: t.date,
        ders: { exam: t.exam, subject: t.subject },
        aciklama: t.description,
        ogrenci: t.ogrenci.full_name,
        sayi: 1,
        son: y.created_at,
      });
  }
  return [...gorevler.values()];
}
