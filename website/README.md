# Conviq Marketing Website & Billing Gateway

Marketing website statis berbasis **Next.js 16** (App Router + static export `output: "export"`) dan **Cloudflare Pages Functions** (`/api/checkout` & `/api/webhook`) untuk checkout Mayar.id serta provisioning lisensi Conviq Enterprise.

## Pengembangan Lokal

Gunakan **pnpm** (`10.34.9`, sesuai `packageManager` di `package.json`):

```bash
cd website
pnpm install --frozen-lockfile
pnpm dev
```

Buka [http://localhost:3000](http://localhost:3000).

Perintah verifikasi sebelum push/deploy:

```bash
pnpm run lint
pnpm run build
```

Hasil static export akan dihasilkan di `website/out/`.

## Konfigurasi Environment Variables

### 1. Cloudflare Pages Functions (Production / Preview Secrets)

Konfigurasikan di **Cloudflare Dashboard → Workers & Pages → `conviq-website` → Settings → Variables and Secrets**:

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `MAYAR_API_KEY` | Ya | API Key Mayar.id (otomatis mendeteksi sandbox jika mengandung `sandbox`/`test`, selain itu production `https://api.mayar.id`). Digunakan oleh `/api/checkout` dan double-check status invoice di `/api/webhook`. |
| `MAYAR_WEBHOOK_TOKEN` | Ya | Token rahasia acak (mis. `openssl rand -hex 32`) untuk memvalidasi request masuk dari Mayar.id ke `/api/webhook` serta mengautentikasi forwarding ke Rails header `X-Conviq-Webhook-Token`. |
| `RAILS_BACKEND_URL` | Ya | Base URL instance Rails Conviq (contoh: `https://app.conviq.id`) untuk endpoint `POST /enterprise/webhooks/mayar`. |

> Pastikan nilai `MAYAR_WEBHOOK_TOKEN` pada Cloudflare Pages sama persis dengan environment variable `MAYAR_WEBHOOK_TOKEN` di backend Rails Conviq.

### 2. Next.js Public Widget (Opsional, Build-Time)

Live Chat widget Conviq pada `src/app/layout.tsx` hanya dirender jika kedua variabel berikut diisi saat `pnpm run build`:

- `NEXT_PUBLIC_CONVIQ_BACKEND_URL` (contoh: `https://app.conviq.id`)
- `NEXT_PUBLIC_CONVIQ_WIDGET_TOKEN` (token inbox website widget Conviq)

## Setup Webhook Mayar.id

Di Dashboard Mayar.id (**Integration → Webhook**), daftarkan URL webhook dengan menyertakan token rahasia pada query string:

```text
https://conviq-website.pages.dev/api/webhook?token=<MAYAR_WEBHOOK_TOKEN>
```

(Atau gunakan `https://conviq.id/api/webhook?token=<MAYAR_WEBHOOK_TOKEN>` setelah custom domain aktif. Endpoint `/api/webhook` juga menerima token melalui header `X-Mayar-Webhook-Token` atau `X-Callback-Token`.)

Alur verifikasi `/api/webhook`:
1. Memvalidasi token secara constant-time (`401` jika tidak cocok, `500` jika `MAYAR_WEBHOOK_TOKEN` / `RAILS_BACKEND_URL` belum dikonfigurasi).
2. Memproses event pembayaran lunas (`payment.received` / `transaction.paid` atau `data.status` bernilai `paid`/`success`/`true`).
3. Memvalidasi allowlist paket (`growth`, `business`, `premium`, `enterprise`).
4. Melakukan verifikasi silang status invoice ke Mayar API (`GET /hl/v1/invoice/{id}`) jika `MAYAR_API_KEY` dan ID invoice tersedia.
5. Meneruskan payload provisioning ke `${RAILS_BACKEND_URL}/enterprise/webhooks/mayar` dengan header `X-Conviq-Webhook-Token`.

## Auto-Deploy GitHub Actions & Custom Domain (`conviq.id`)

Workflow [`.github/workflows/deploy-website.yml`](../.github/workflows/deploy-website.yml) menjalankan `pnpm install --frozen-lockfile`, `pnpm run lint`, dan `pnpm run build` pada setiap perubahan di `website/**`.

Agar deployment otomatis ke project Cloudflare Pages `conviq-website` berjalan saat push ke `develop` atau `main`:

1. Tambahkan GitHub Repository Secrets di **Settings → Secrets and variables → Actions**:
   - `CLOUDFLARE_API_TOKEN` (API Token dengan permission *Cloudflare Pages: Edit*)
   - `CLOUDFLARE_ACCOUNT_ID`
2. Untuk mengaktifkan domain kustom `conviq.id`:
   - Daftarkan dan aktifkan zone DNS `conviq.id` di Cloudflare (update nameserver di registrar).
   - Pada project Pages `conviq-website` → **Custom domains**, tambahkan `conviq.id` dan `www.conviq.id`.
   - Deploy aplikasi utama Rails pada `app.conviq.id` dan dokumentasi pada `developers.conviq.id` sesuai DNS zone tersebut.
