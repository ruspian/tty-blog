# tty-blog
1. `cp .env.example .env`; isi `ADMIN_PASSWORD`
2. Database: `docker compose up -d`, lalu `DATABASE_URL="postgresql://tty:tty@localhost:5432/ttyblog"` (atau PostgreSQL sendiri)
3. `npm install && npm run db:push && npm run db:seed && npm run dev`

## Admin (di terminal blog)
`login` → `nano judul.md` (artikel) / `nano nama-proyek` → `rm <slug>` → `logout`

## Deploy
Set `DATABASE_URL` dan `ADMIN_PASSWORD`, jalankan `npm run db:push` sekali, lalu `npm run build && npm start`.
Pembatas login disimpan di memori per proses. Pesan masuk dibaca lewat `npx prisma studio`.
