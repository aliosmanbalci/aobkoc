# YKS Koçluk Takip Platformu

YKS'ye hazırlanan öğrenciler için haftalık plan ve günlük görev takip platformu.
Proje tanımı: [docs/YKS_Kocluk_Platformu_Proje_Dokumani.pdf](docs/YKS_Kocluk_Platformu_Proje_Dokumani.pdf)

## Çalıştırma

```bash
npm install
cp .env.example .env.local   # Supabase adresini ve anahtarını girin
npm run dev                  # http://localhost:3000
```

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Üretim derlemesi |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript tip kontrolü |
