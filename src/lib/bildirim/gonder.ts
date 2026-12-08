import "server-only";
import { after } from "next/server";
import { sendNotification, WebPushError } from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { VAPID_ACIK_ANAHTAR } from "./acik-anahtar";
import type { BildirimIcerigi } from "./icerik";

/*
 * Bildirim gönderimi (web push). Server Action'lar asıl işlem başarıyla bittikten SONRA `sonraBildir` çağırır:
 *  - İş Next'in after() fonksiyonuyla yanıt gönderildikten sonra yapılır; asıl işlemi yavaşlatmaz.
 *  - Her hata günlüğe yazılır ve yutulur; asıl işlemi asla bozmaz.
 *  - `hazirla` alıcıyı ve içeriği kullanıcının KENDİ oturumuyla (RLS altında) okur. Yönetici (secret key)
 *    istemcisi ancak ondan sonra, yalnızca alıcının aboneliklerini okumak/silmek ve olay kaydı için kullanılır.
 *  - Arşivdeki öğrenciye bildirim gitmez.
 *  - VAPID anahtarları yoksa hiçbir şey yapılmaz (hazirla da çağrılmaz).
 * Günlüğe bildirim adresi (endpoint) veya içerik yazılmaz; yalnızca durum kodu.
 */

export type Gonderim = {
  /** Alıcının profil kimliği. */
  alici: string;
  icerik: BildirimIcerigi;
  /** Verilirse aynı olay ikinci kez bildirilmez (public.notification_events). */
  olayAnahtari?: string;
};

/** Bildirim kuyruğunda bekleme süresi: cihaz kapalıysa bir gün içinde açılınca gelir. */
const SAKLAMA_SURESI = 24 * 60 * 60;
/** Bildirim servisinin yanıtı için üst sınır. */
const ZAMAN_ASIMI = 5000;

function vapidAyarlari() {
  const ozel = process.env.VAPID_PRIVATE_KEY?.trim();
  const konu = process.env.VAPID_SUBJECT?.trim();
  if (!VAPID_ACIK_ANAHTAR || !ozel || !konu) return null;
  return { subject: konu, publicKey: VAPID_ACIK_ANAHTAR, privateKey: ozel };
}

/** Bildirimler bu ortamda açık mı (anahtarlar girilmiş mi)? */
export function bildirimlerAcik(): boolean {
  return vapidAyarlari() !== null;
}

/**
 * Yanıt gönderildikten sonra bildirim(ler)i hazırlar ve gönderir. `hazirla` null dönerse bir şey gönderilmez.
 * Yalnızca Server Action / Route Handler içinden çağrılır (after() orada çerezleri okuyabilir).
 */
export function sonraBildir(hazirla: () => Promise<Gonderim | Gonderim[] | null>): void {
  if (!bildirimlerAcik()) return;
  after(async () => {
    try {
      const sonuc = await hazirla();
      if (!sonuc) return;
      const liste = Array.isArray(sonuc) ? sonuc : [sonuc];
      await Promise.all(liste.map(gonder));
    } catch (e) {
      console.error("[bildirim] hazırlanamadı", e instanceof Error ? e.message : e);
    }
  });
}

async function gonder({ alici, icerik, olayAnahtari }: Gonderim): Promise<void> {
  const vapid = vapidAyarlari();
  if (!vapid) return;
  try {
    const admin = createAdminClient();

    // Arşivdeki öğrenciye bildirim gitmez.
    const { data: profil, error: profilHatasi } = await admin
      .from("profiles")
      .select("archived")
      .eq("id", alici)
      .maybeSingle();
    if (profilHatasi) throw profilHatasi;
    if (!profil || profil.archived) return;

    if (olayAnahtari) {
      // Tekil anahtar: kayıt zaten varsa (daha önce bildirildi) satır dönmez.
      const { data: yeni, error } = await admin
        .from("notification_events")
        .upsert({ recipient_id: alici, event_key: olayAnahtari }, { onConflict: "event_key", ignoreDuplicates: true })
        .select("id");
      if (error) throw error;
      if (!yeni?.length) return;
    }

    const { data: abonelikler, error } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", alici);
    if (error) throw error;
    if (!abonelikler?.length) return;

    const govde = JSON.stringify(icerik);
    const sonuclar = await Promise.allSettled(
      abonelikler.map((a) =>
        sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, govde, {
          vapidDetails: vapid,
          TTL: SAKLAMA_SURESI,
          timeout: ZAMAN_ASIMI,
          urgency: "normal",
        }),
      ),
    );

    // 404/410: abonelik artık geçerli değil (uygulama silindi, izin kaldırıldı…) → kayıt silinir.
    const gecersiz: string[] = [];
    sonuclar.forEach((s, i) => {
      if (s.status === "fulfilled") return;
      const kod = s.reason instanceof WebPushError ? s.reason.statusCode : null;
      if (kod === 404 || kod === 410) gecersiz.push(abonelikler[i].id);
      else console.error("[bildirim] gönderilemedi", kod ?? (s.reason instanceof Error ? s.reason.name : "bilinmiyor"));
    });
    if (gecersiz.length) {
      const { error: silmeHatasi } = await admin.from("push_subscriptions").delete().in("id", gecersiz);
      if (silmeHatasi) console.error("[bildirim] geçersiz abonelik silinemedi", silmeHatasi.code);
    }
  } catch (e) {
    const hata = e as { code?: string; message?: string };
    console.error("[bildirim] gönderim başarısız", hata?.code, hata?.message);
  }
}
