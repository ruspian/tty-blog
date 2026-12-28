# tty-blog
1. `cp .env.example .env`; isi `ADMIN_PASSWORD` (minimal 12 karakter)
2. Database: `docker compose up -d`, lalu `DATABASE_URL="postgresql://tty:tty@localhost:5432/ttyblog"` (atau PostgreSQL sendiri)
3. `npm install && npm run db:deploy && npm run db:seed && npm run dev`

## Sudah punya database dari versi lama (`db push`)?
Backup dulu, lalu jalankan sekali:
```bash
npx prisma migrate resolve --applied 0_init
npm run db:deploy
```

## Admin
Lihat [ADMIN.md](ADMIN.md).

## Deploy
Set `DATABASE_URL`, `ADMIN_PASSWORD`, dan `SITE_URL`, lalu `npm ci && npm run db:deploy && npm run build && npm start`.

**Wajib di belakang reverse proxy** (nginx, Caddy, Cloudflare). Batas login, pesan, dan komentar dihitung per IP dari
`x-forwarded-for` (entri terakhir) atau header pada `CLIENT_IP_HEADER`. Tanpa proxy, header itu bisa dipalsukan pengunjung.

## Tes
`npm test` menguji parser perintah dan Tab.

## Teka-teki
Isi `GAME_SECRET` di `.env` (`openssl rand -hex 32`). Mengganti kunci ini mengganti semua kode dan mereset progres pemain.
