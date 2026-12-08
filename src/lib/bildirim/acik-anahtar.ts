/**
 * VAPID açık anahtarı (tarayıcı aboneliği bununla açar). Gizli değildir; derlemede koda gömülür.
 * Boşsa veya biçimi bozuksa (ör. kopyalarken fazladan karakter girdiyse) bildirimler kapalı sayılır: Ayarlar
 * menüsünde seçenek görünmez, sunucu hiçbir şey göndermez. Doğru biçim: 87 karakter base64url (65 bayt P-256 anahtarı).
 * Değeri değişince yeni derleme (Vercel'de yeniden yayın) gerekir.
 */
const ham = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";

export const VAPID_ACIK_ANAHTAR = /^B[A-Za-z0-9_-]{86}$/.test(ham) ? ham : "";
