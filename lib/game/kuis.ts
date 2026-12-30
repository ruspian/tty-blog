/**
 * Kuis per artikel. Penulis bisa menambah atau mengganti soal dari dalam artikel:
 *   <!-- kuis: Pertanyaan? | jawaban | jawaban lain -->
 * Beberapa baris = soal berantai, dikerjakan sesuai urutan.
 * Baris itu tidak pernah dikirim ke pembaca.
 */
export type Quiz = { question: string; answers: string[] };

// Longgar dengan sengaja: di tengah kalimat, diapit backtick, atau "--" yang diubah keyboard jadi "—" tetap dikenali.
const DASH = "(?:--|—|–)";
const COMMENT = `\`*<!${DASH}\\s*kuis\\s*:([\\s\\S]*?)${DASH}>\`*`;
const MARK = new RegExp(COMMENT, "gi");
/** Baris yang isinya hanya soal (boleh diawali tanda daftar) dibuang seluruhnya. */
const LINE = new RegExp(`^[ \\t]*(?:(?:[-*+>]|\\d+\\.)[ \\t]*)?(?:${COMMENT}[ \\t]*)+(?:\\r?\\n|$)`, "gim");
/** Soal yang lupa ditutup tidak jadi soal, tapi jawabannya tetap tidak boleh tampil. */
const UNCLOSED = new RegExp(`\`*<!${DASH}\\s*kuis\\s*:.*`, "gi");

export const stripQuiz = (content: string) => content.replace(LINE, "").replace(MARK, "").replace(UNCLOSED, "");

export const normalize = (answer: string) => answer.trim().toLowerCase().replace(/\s+/g, " ").replace(/^sudo /, "").replace(/(?<=.)\s*;+$/, "");

export function quizzesOf(slug: string, content: string): Quiz[] {
  const own = [...content.matchAll(MARK)].flatMap(([, body = ""]) => {
    const [question = "", ...answers] = body.split("|").map((s) => s.trim());
    return question && answers.some(Boolean) ? [{ question, answers: answers.filter(Boolean) }] : [];
  });
  return own.length ? own : (BUILTIN[slug] ?? []).map(([question, ...answers]) => ({ question, answers }));
}

const BUILTIN: Record<string, [string, ...string[]][]> = {
  "Linux/01-pengenalan.md": [
    ["Di prompt, simbol apa yang menandakan kamu sedang jadi root?", "#"],
    ["Perintah untuk melihat folder tempat kamu berada sekarang?", "pwd"],
    ["Semua folder di Linux berawal dari mana?", "/"],
    ["Tombol apa yang melengkapi nama berkas otomatis?", "tab"],
    ["Kombinasi tombol untuk membatalkan perintah yang sedang jalan?", "ctrl+c", "ctrl + c"],
  ],
  "Linux/02-navigasi-dan-kelola-file.md": [
    ["Perintah cd apa untuk kembali ke folder sebelumnya?", "cd -"],
    ["Perintah membuat folder bertingkat foto/saya sekaligus?", "mkdir -p foto/saya"],
    ["Perintah apa yang dipakai untuk memindahkan sekaligus mengganti nama berkas?", "mv"],
    ["Simbol apa yang menambahkan hasil ke akhir berkas tanpa menimpa?", ">>"],
    ["Perintah untuk mengikuti isi app.log secara langsung (realtime)?", "tail -f app.log"],
  ],
  "Linux/03-user-permission-proses.md": [
    ["Angka chmod untuk rwxr-xr-x?", "755"],
    ["Perintah untuk mengganti pemilik berkas?", "chown"],
    ["Nilai angka untuk izin baca (r)?", "4"],
    ["Perintah untuk menghentikan paksa proses dengan PID 1234?", "kill -9 1234"],
    ["Perintah systemctl agar nginx otomatis jalan saat boot? (tanpa sudo)", "systemctl enable nginx"],
  ],
  "Linux/04-jaringan-ssh-remote-server.md": [
    ["Perintah untuk mengirim public key ke server? (nama perintahnya saja)", "ssh-copy-id"],
    ["Port default SSH?", "22"],
    ["Opsi ssh untuk memakai port selain 22? (hurufnya saja, dengan strip)", "-p"],
    ["Perintah untuk menyalin berkas lewat SSH?", "scp"],
    ["Perintah sinkronisasi yang hanya mengirim berkas yang berubah?", "rsync"],
  ],
  "Linux/05-otomatisasi-bash-container.md": [
    ["Jadwal cron untuk setiap hari jam 02:00?", "0 2 * * *"],
    ["Baris pertama script bash (shebang)?", "#!/bin/bash"],
    ["Perintah untuk membuka editor jadwal cron?", "crontab -e"],
    ["Perintah untuk membuat backup.sh bisa dijalankan?", "chmod +x backup.sh"],
    ["Perintah apa untuk melihat log service systemd?", "journalctl"],
  ],
  "Linux/06-disk-partisi-backup.md": [
    ["Perintah untuk melihat disk dan partisi dalam bentuk pohon?", "lsblk"],
    ["Perintah untuk melihat sisa ruang tiap partisi? (dengan opsi -h)", "df -h"],
    ["Berkas yang mengatur mount otomatis saat boot?", "/etc/fstab"],
    ["Perintah untuk melepas mount?", "umount"],
    ["Opsi tar apa yang dipakai untuk melihat isi arsip tanpa mengekstrak? (satu huruf)", "t", "-t"],
  ],
  "Linux/07-text-editor.md": [
    ["Di Vim, ketik apa untuk keluar tanpa menyimpan?", ":q!"],
    ["Di Vim, tombol untuk masuk mode Insert?", "i"],
    ["Di Vim, perintah untuk menghapus satu baris?", "dd"],
    ["Di nano, kombinasi tombol untuk menyimpan?", "ctrl+o", "ctrl + o"],
    ["Di nano, kombinasi tombol untuk keluar?", "ctrl+x", "ctrl + x"],
  ],
  "Linux/08-manajemen-paket-aplikasi.md": [
    ["Perintah apt apa yang menghapus paket beserta berkas konfigurasinya? (satu kata setelah apt)", "purge", "apt purge"],
    ["Package manager untuk keluarga Arch?", "pacman"],
    ["Package manager untuk Fedora dan Rocky?", "dnf"],
    ["Perintah apt untuk membuang paket yang sudah tidak dibutuhkan?", "apt autoremove", "autoremove"],
    ["Format aplikasi portable yang cukup diberi izin eksekusi lalu dijalankan?", "appimage"],
  ],
  "Linux/09-keamanan-server-hardening.md": [
    ["Layanan apa yang memblokir IP yang berkali-kali gagal login?", "fail2ban"],
    ["Setelan sshd_config untuk melarang login root? (nama dan nilainya)", "PermitRootLogin no"],
    ["Setelan sshd_config untuk mematikan login pakai password?", "PasswordAuthentication no"],
    ["Paket untuk update keamanan otomatis di Ubuntu?", "unattended-upgrades"],
  ],
  "Linux/10-reverse-proxy-ssl-deploy-web.md": [
    ["Perintah untuk mengecek sintaks konfigurasi Nginx? (tanpa sudo)", "nginx -t"],
    ["Alat yang memasang sertifikat SSL gratis Let's Encrypt?", "certbot"],
    ["Port default HTTPS?", "443"],
    ["Web server alternatif yang HTTPS-nya otomatis?", "caddy"],
    ["Direktif Nginx untuk meneruskan permintaan ke aplikasi?", "proxy_pass"],
  ],
  "Linux/11-terminal-multiplexer.md": [
    ["Di tmux, setelah Ctrl+b, tombol apa untuk detach?", "d"],
    ["Perintah untuk membuat sesi tmux bernama backup?", "tmux new -s backup"],
    ["Perintah untuk melihat daftar sesi tmux?", "tmux ls"],
    ["Setelah Ctrl+b, tombol apa untuk membelah layar kiri dan kanan?", "%"],
    ["Perintah untuk masuk lagi ke sesi backup?", "tmux attach -t backup"],
  ],
  "Linux/12-troubleshooting.md": [
    ["Perintah dan opsi untuk menemukan berkas yang sudah dihapus tapi masih dibuka program? (tanpa sudo)", "lsof +L1"],
    ["Perintah untuk melihat penggunaan RAM dan swap? (dengan -h)", "free -h"],
    ["Perintah untuk melihat load average dan lama server menyala?", "uptime"],
    ["Sebutan mekanisme kernel yang mematikan proses saat memori habis?", "oom killer", "oom"],
    ["Perintah untuk mengganti password user?", "passwd"],
  ],
  "Git/01-pengenalan-setup.md": [
    ["Folder tersembunyi apa yang menyimpan seluruh riwayat repo?", ".git", ".git/"],
    ["Perintah untuk menjadikan folder sebagai repository?", "git init"],
    ["Perintah untuk mengecek versi git?", "git --version"],
    ["Sebutan untuk snapshot perubahan yang disimpan?", "commit"],
  ],
  "Git/02-alur-kerja-dasar.md": [
    ["File apa untuk mendaftar berkas yang tidak boleh ikut di-commit?", ".gitignore"],
    ["Perintah untuk memasukkan semua perubahan ke staging?", "git add ."],
    ["Area di antara Working Directory dan Repository disebut apa?", "staging area", "staging"],
    ["Perintah untuk melihat riwayat commit satu baris per commit?", "git log --oneline"],
    ["Perintah untuk melihat baris apa saja yang berubah?", "git diff"],
  ],
  "Git/03-branch-merge.md": [
    ["Perintah git switch untuk membuat branch fitur-baru sekaligus pindah ke sana?", "git switch -c fitur-baru"],
    ["Perintah untuk menggabungkan fitur-baru ke branch yang sedang aktif?", "git merge fitur-baru"],
    ["Opsi git branch untuk menghapus paksa branch yang belum di-merge?", "-D"],
    ["Saat dua branch mengubah baris yang sama, terjadi apa?", "merge conflict", "conflict", "konflik"],
  ],
  "Git/04-remote-kolaborasi.md": [
    ["Perintah git yang hanya mengecek perubahan di remote tanpa menggabungkannya?", "git fetch", "fetch"],
    ["Perintah untuk mengunduh repo beserta seluruh riwayatnya?", "git clone", "clone"],
    ["Perintah untuk mengambil sekaligus menggabungkan perubahan remote?", "git pull", "pull"],
    ["Tipe kunci SSH yang dipakai di artikel?", "ed25519"],
    ["Permintaan untuk menggabungkan branch di GitHub disebut apa?", "pull request", "pr"],
  ],
  "Git/05-undo-stash-tips.md": [
    ["Perintah untuk mengambil kembali pekerjaan yang di-stash?", "git stash pop"],
    ["Perintah untuk membuang perubahan catatan.txt yang belum di-commit?", "git restore catatan.txt"],
    ["Opsi git commit untuk memperbaiki commit terakhir?", "--amend"],
    ["Perintah git yang aman untuk membatalkan commit yang sudah di-push? (dua kata)", "git revert"],
    ["Opsi git reset yang membatalkan commit tapi perubahannya tetap ada?", "--soft"],
  ],
  "Docker/01-pengenalan.md": [
    ["Apa sebutan untuk image yang sedang berjalan?", "container", "kontainer"],
    ["Cetakan read-only berisi aplikasi dan runtime disebut?", "image"],
    ["Tempat menyimpan dan berbagi image yang paling terkenal?", "docker hub", "dockerhub"],
    ["Container berbagi apa dengan komputer induk sehingga ringan?", "kernel", "kernel linux"],
  ],
  "Docker/02-perintah-dasar-container-image.md": [
    ["Perintah untuk melihat semua container, termasuk yang sudah berhenti?", "docker ps -a"],
    ["Perintah untuk mengunduh image nginx?", "docker pull nginx"],
    ["Opsi docker run agar jalan di latar belakang?", "-d"],
    ["Perintah untuk melihat log container web?", "docker logs web"],
    ["Di -p 8080:80, port mana yang milik container?", "80"],
  ],
  "Docker/03-volume-networking.md": [
    ["Jenis penyimpanan apa yang disarankan untuk data database?", "named volume", "volume"],
    ["Perintah untuk membuat volume bernama data-mysql?", "docker volume create data-mysql"],
    ["Penyimpanan yang menghubungkan folder laptop ke container disebut?", "bind mount"],
    ["Di dalam container, localhost menunjuk ke siapa?", "container itu sendiri", "dirinya sendiri", "container"],
    ["Perintah untuk membuat network bernama jaringan-app?", "docker network create jaringan-app"],
  ],
  "Docker/04-dockerfile.md": [
    ["Instruksi apa yang harus jadi baris pertama Dockerfile?", "FROM"],
    ["Instruksi untuk menentukan folder kerja di dalam container?", "WORKDIR"],
    ["Instruksi yang menjalankan perintah saat build?", "RUN"],
    ["Instruksi perintah bawaan saat container dijalankan?", "CMD"],
    ["Berkas untuk mengecualikan node_modules dari proses build?", ".dockerignore"],
  ],
  "Docker/05-docker-compose-deploy.md": [
    ["Perintah compose untuk menyalakan semua container di latar belakang?", "docker compose up -d"],
    ["Perintah compose untuk mematikan dan menghapus container?", "docker compose down"],
    ["Opsi pada compose down yang ikut menghapus data volume?", "-v"],
    ["Berkas tempat menyimpan rahasia agar tidak ditulis di YAML?", ".env"],
  ],
  "Jaringan-Dasar/01-ip-address-subnetting.md": [
    ["Alamat IP apa yang berarti komputer ini sendiri (localhost)?", "127.0.0.1"],
    ["Subnet mask 255.255.255.0 ditulis sebagai garis miring berapa?", "/24", "24"],
    ["Perintah Linux untuk melihat alamat IP?", "ip a"],
    ["Perintah untuk melihat default gateway?", "ip route"],
    ["Angka terbesar di tiap kelompok IPv4?", "255"],
  ],
  "Jaringan-Dasar/02-perangkat-port-protocol.md": [
    ["Port default PostgreSQL?", "5432"],
    ["Port default MySQL?", "3306"],
    ["Perangkat yang menghubungkan dua jaringan berbeda?", "router"],
    ["Protokol yang cepat tanpa konfirmasi, cocok untuk streaming?", "udp"],
    ["Port DNS?", "53"],
  ],
  "Jaringan-Dasar/03-dns-cara-kerja-web.md": [
    ["Record DNS apa yang mengarahkan email masuk ke mail server?", "MX"],
    ["Record yang mengarahkan domain ke alamat IPv4?", "A"],
    ["Record untuk alias ke domain lain?", "CNAME"],
    ["Kode status HTTP untuk halaman tidak ditemukan?", "404"],
    ["Kode status saat aplikasi di belakang Nginx mati?", "502"],
  ],
  "Jaringan-Dasar/04-dhcp-nat-port-forwading.md": [
    ["Empat langkah DHCP disingkat apa?", "DORA"],
    ["Fitur router yang membagikan IP otomatis?", "DHCP"],
    ["Fitur yang mengubah banyak IP privat menjadi satu IP publik?", "NAT"],
    ["Aturan yang meneruskan port IP publik ke satu perangkat di rumah?", "port forwarding"],
  ],
  "Jaringan-Dasar/05-troubleshooting-jaringan-via-terminal.md": [
    ["ping 8.8.8.8 berhasil tapi ping google.com gagal. Yang bermasalah apa?", "dns"],
    ["Opsi ping untuk mengirim 4 paket lalu berhenti?", "-c 4"],
    ["Alat yang menggabungkan ping dan traceroute secara langsung?", "mtr"],
    ["Perintah pengganti netstat?", "ss"],
    ["Opsi curl untuk hanya melihat header?", "-I"],
  ],
  "Jaringan-Dasar/06-firewall-keamanan-jaringan.md": [
    ["Port berapa yang wajib di-allow sebelum ufw enable supaya tidak terkunci?", "22", "22/tcp"],
    ["Perintah ufw untuk menolak semua koneksi masuk secara bawaan? (tanpa sudo)", "ufw default deny incoming"],
    ["Perintah ufw untuk melihat aturan beserta nomornya? (tanpa sudo)", "ufw status numbered"],
    ["Firewall yang melacak koneksi sehingga balasan otomatis diizinkan disebut?", "stateful"],
  ],
  "Jaringan-Dasar/07-vlan-segmentasi-jaringan.md": [
    ["Nomor standar IEEE untuk tagging VLAN?", "802.1Q", "IEEE 802.1Q"],
    ["Port switch yang membawa banyak VLAN dalam satu kabel disebut?", "trunk", "trunk port"],
    ["Port switch yang langsung ke PC atau printer disebut?", "access", "access port"],
    ["ID VLAN terbesar?", "4094"],
  ],
  "Jaringan-Dasar/08-vpn-tunneling.md": [
    ["VPN berbasis WireGuard apa yang tidak butuh IP publik dan port forwarding?", "tailscale"],
    ["Kondisi saat ISP berbagi satu IP publik ke banyak pelanggan?", "cgnat"],
    ["Layanan untuk menampilkan web lokal ke publik tanpa membuka port router?", "cloudflare tunnel", "cloudflared"],
    ["Perintah untuk menyalakan Tailscale? (tanpa sudo)", "tailscale up"],
  ],
  "Jaringan-Dasar/09-dasar-mikrotik-manajemen-bandwitch.md": [
    ["Action NAT apa yang dipakai MikroTik untuk berbagi internet?", "masquerade"],
    ["Aplikasi GUI resmi untuk mengatur MikroTik?", "winbox"],
    ["Fitur untuk membatasi bandwidth per IP?", "simple queue", "simple queues"],
    ["Di max-limit=5M/10M, berapa batas download?", "10M", "10 mbps", "10"],
  ],
  "Database/01-pengenalan-konsep-dasar.md": [
    ["Kolom unik dan tidak boleh kosong yang mengenali tiap baris disebut apa?", "primary key"],
    ["Software untuk mengelola database disingkat apa?", "DBMS"],
    ["Di MongoDB, padanan dari tabel disebut apa?", "collection"],
    ["Aturan struktur data disebut apa?", "schema", "skema"],
  ],
  "Database/02-konsep-crud-alur-data.md": [
    ["Menghapus data hanya dengan menandainya, misalnya lewat deleted_at, disebut apa?", "soft delete"],
    ["Perintah SQL untuk operasi Create?", "INSERT"],
    ["Perintah SQL untuk operasi Read?", "SELECT"],
    ["Membagi hasil menjadi halaman-halaman disebut?", "pagination", "paginasi"],
    ["Klausa yang wajib ada saat UPDATE agar tidak semua baris berubah?", "WHERE"],
  ],
  "Database/03-relasi-data-normalisasi.md": [
    ["Kolom yang menunjuk ke primary key tabel lain disebut apa?", "foreign key"],
    ["Relasi banyak ke banyak di SQL diselesaikan dengan tabel apa?", "tabel perantara", "pivot", "junction", "pivot table", "junction table"],
    ["Satu user punya satu profil, relasinya disebut?", "one to one", "one-to-one", "1:1"],
    ["Di NoSQL, menyisipkan data langsung ke dalam dokumen disebut?", "embed"],
  ],
  "Database/04-indexing-query-performa.md": [
    ["Membaca semua baris tabel dari awal sampai akhir disebut apa?", "full table scan"],
    ["Struktur data pohon yang dipakai kebanyakan index?", "b-tree", "btree"],
    ["Index mempercepat baca tapi memperlambat apa: baca atau tulis?", "tulis", "write"],
    ["Daripada SELECT *, sebaiknya ambil apa saja?", "kolom yang dibutuhkan", "kolom yang perlu"],
  ],
  "Database/05-transaction-backup-keamanan.md": [
    ["Huruf A pada ACID singkatan dari?", "atomicity"],
    ["Perintah untuk membatalkan seluruh transaksi?", "ROLLBACK"],
    ["Huruf D pada ACID singkatan dari?", "durability"],
    ["Aturan backup yang disebut di artikel? (format angka-angka-angka)", "3-2-1"],
    ["Teknik query untuk mencegah SQL injection?", "prepared statement", "prepared statements", "parameterized query"],
  ],
  "Database/SQL/01-instalasi-akses-terminal-navigasi.md": [
    ["Di psql, perintah untuk melihat daftar tabel?", "\\dt", "dt"],
    ["Di psql, perintah untuk keluar?", "\\q"],
    ["Di psql, perintah untuk melihat daftar database?", "\\l"],
    ["Di MySQL, perintah untuk melihat daftar database?", "SHOW DATABASES"],
    ["Karakter penutup setiap perintah SQL?", ";"],
  ],
  "Database/SQL/02-ddl-tipe-data.md": [
    ["Perintah SQL untuk menambah kolom ke tabel yang sudah ada diawali dua kata apa?", "ALTER TABLE"],
    ["Tipe data auto increment di PostgreSQL?", "SERIAL"],
    ["Tipe data JSON PostgreSQL yang bisa diindex?", "JSONB"],
    ["Constraint agar nilai tidak boleh kembar?", "UNIQUE"],
    ["Perintah untuk menghapus tabel users beserta isinya?", "DROP TABLE users"],
  ],
  "Database/SQL/03-dml-query.md": [
    ["Di PostgreSQL, operator pencarian pola yang mengabaikan huruf besar/kecil?", "ILIKE"],
    ["Karakter wildcard pada LIKE untuk karakter apa saja?", "%"],
    ["Klausa untuk mengurutkan hasil?", "ORDER BY"],
    ["Klausa untuk melewati 2 baris pertama?", "OFFSET 2", "OFFSET"],
  ],
  "Database/SQL/04-join-agregasi-index.md": [
    ["Klausa apa yang menyaring hasil SETELAH dikelompokkan dengan GROUP BY?", "HAVING"],
    ["JOIN yang tetap menampilkan user tanpa pesanan?", "LEFT JOIN"],
    ["Fungsi agregat untuk menjumlahkan harga?", "SUM"],
    ["Fungsi agregat untuk rata-rata?", "AVG"],
  ],
  "Database/SQL/05-transaction-backup-restore.md": [
    ["Perintah untuk mem-backup database PostgreSQL ke berkas SQL? (nama programnya)", "pg_dump"],
    ["Perintah untuk memulai transaksi di PostgreSQL?", "BEGIN"],
    ["Perintah untuk menyimpan transaksi secara permanen?", "COMMIT"],
    ["Program untuk backup database MySQL?", "mysqldump"],
    ["Perintah SQL untuk memberi hak akses ke user? (satu kata)", "GRANT"],
  ],
};
