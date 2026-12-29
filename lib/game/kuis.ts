/**
 * Kuis per artikel. Penulis bisa menambah atau mengganti soal dari dalam artikel:
 *   <!-- kuis: Pertanyaan? | jawaban | jawaban lain -->
 * Baris itu tidak pernah dikirim ke pembaca.
 */
export type Quiz = { question: string; answers: string[] };

const MARK = /^[ \t]*<!--\s*kuis:([\s\S]*?)-->[ \t]*(?:\r?\n|$)/gim;

export const stripQuiz = (content: string) => content.replace(MARK, "");

export const normalize = (answer: string) => answer.trim().toLowerCase().replace(/\s+/g, " ").replace(/\s*;+$/, "");

export function quizOf(slug: string, content: string): Quiz | null {
  for (const [, body = ""] of content.matchAll(MARK)) {
    const [question = "", ...answers] = body.split("|").map((s) => s.trim());
    if (question && answers.some(Boolean)) return { question, answers: answers.filter(Boolean) };
  }
  const found = BUILTIN[slug];
  if (!found) return null;
  const [question, ...answers] = found;
  return { question, answers };
}

const BUILTIN: Record<string, [string, ...string[]]> = {
  "Linux/01-pengenalan.md": ["Di prompt, simbol apa yang menandakan kamu sedang jadi root?", "#"],
  "Linux/02-navigasi-dan-kelola-file.md": ["Perintah cd apa untuk kembali ke folder sebelumnya?", "cd -"],
  "Linux/03-user-permission-proses.md": ["Angka chmod untuk rwxr-xr-x?", "755"],
  "Linux/04-jaringan-ssh-remote-server.md": ["Perintah untuk mengirim public key ke server? (nama perintahnya saja)", "ssh-copy-id"],
  "Linux/05-otomatisasi-bash-container.md": ["Jadwal cron untuk setiap hari jam 02:00?", "0 2 * * *"],
  "Linux/06-disk-partisi-backup.md": ["Perintah untuk melihat disk dan partisi dalam bentuk pohon?", "lsblk"],
  "Linux/07-text-editor.md": ["Di Vim, ketik apa untuk keluar tanpa menyimpan?", ":q!"],
  "Linux/08-manajemen-paket-aplikasi.md": ["Perintah apt apa yang menghapus paket beserta berkas konfigurasinya? (satu kata setelah apt)", "purge", "apt purge", "sudo apt purge"],
  "Linux/09-keamanan-server-hardening.md": ["Layanan apa yang memblokir IP yang berkali-kali gagal login?", "fail2ban"],
  "Linux/10-reverse-proxy-ssl-deploy-web.md": ["Perintah untuk mengecek sintaks konfigurasi Nginx? (tanpa sudo)", "nginx -t", "sudo nginx -t"],
  "Linux/11-terminal-multiplexer.md": ["Di tmux, setelah Ctrl+b, tombol apa untuk detach?", "d"],
  "Linux/12-troubleshooting.md": ["Perintah dan opsi untuk menemukan berkas yang sudah dihapus tapi masih dibuka program? (tanpa sudo)", "lsof +l1", "sudo lsof +l1"],
  "Git/01-pengenalan-setup.md": ["Folder tersembunyi apa yang menyimpan seluruh riwayat repo?", ".git", ".git/"],
  "Git/02-alur-kerja-dasar.md": ["File apa untuk mendaftar berkas yang tidak boleh ikut di-commit?", ".gitignore"],
  "Git/03-branch-merge.md": ["Perintah git switch untuk membuat branch fitur-baru sekaligus pindah ke sana?", "git switch -c fitur-baru"],
  "Git/04-remote-kolaborasi.md": ["Perintah git yang hanya mengecek perubahan di remote tanpa menggabungkannya?", "git fetch", "fetch"],
  "Git/05-undo-stash-tips.md": ["Perintah untuk mengambil kembali pekerjaan yang di-stash?", "git stash pop"],
  "Docker/01-pengenalan.md": ["Apa sebutan untuk image yang sedang berjalan?", "container", "kontainer"],
  "Docker/02-perintah-dasar-container-image.md": ["Perintah untuk melihat semua container, termasuk yang sudah berhenti?", "docker ps -a"],
  "Docker/03-volume-networking.md": ["Jenis penyimpanan apa yang disarankan untuk data database?", "named volume", "volume"],
  "Docker/04-dockerfile.md": ["Instruksi apa yang harus jadi baris pertama Dockerfile?", "from"],
  "Docker/05-docker-compose-deploy.md": ["Perintah compose untuk menyalakan semua container di latar belakang?", "docker compose up -d"],
  "Jaringan-Dasar/01-ip-address-subnetting.md": ["Alamat IP apa yang berarti komputer ini sendiri (localhost)?", "127.0.0.1"],
  "Jaringan-Dasar/02-perangkat-port-protocol.md": ["Port default PostgreSQL?", "5432"],
  "Jaringan-Dasar/03-dns-cara-kerja-web.md": ["Record DNS apa yang mengarahkan email masuk ke mail server?", "mx"],
  "Jaringan-Dasar/04-dhcp-nat-port-forwading.md": ["Empat langkah DHCP disingkat apa?", "dora"],
  "Jaringan-Dasar/05-troubleshooting-jaringan-via-terminal.md": ["ping 8.8.8.8 berhasil tapi ping google.com gagal. Yang bermasalah apa?", "dns"],
  "Jaringan-Dasar/06-firewall-keamanan-jaringan.md": ["Port berapa yang wajib di-allow sebelum ufw enable supaya tidak terkunci?", "22", "22/tcp"],
  "Jaringan-Dasar/07-vlan-segmentasi-jaringan.md": ["Nomor standar IEEE untuk tagging VLAN?", "802.1q", "ieee 802.1q"],
  "Jaringan-Dasar/08-vpn-tunneling.md": ["VPN berbasis WireGuard apa yang tidak butuh IP publik dan port forwarding?", "tailscale"],
  "Jaringan-Dasar/09-dasar-mikrotik-manajemen-bandwitch.md": ["Action NAT apa yang dipakai MikroTik untuk berbagi internet?", "masquerade"],
  "Database/01-pengenalan-konsep-dasar.md": ["Kolom unik dan tidak boleh kosong yang mengenali tiap baris disebut apa?", "primary key"],
  "Database/02-konsep-crud-alur-data.md": ["Menghapus data hanya dengan menandainya, misalnya lewat deleted_at, disebut apa?", "soft delete"],
  "Database/03-relasi-data-normalisasi.md": ["Kolom yang menunjuk ke primary key tabel lain disebut apa?", "foreign key"],
  "Database/04-indexing-query-performa.md": ["Membaca semua baris tabel dari awal sampai akhir disebut apa?", "full table scan"],
  "Database/05-transaction-backup-keamanan.md": ["Huruf A pada ACID singkatan dari?", "atomicity"],
  "Database/SQL/01-instalasi-akses-terminal-navigasi.md": ["Di psql, perintah untuk melihat daftar tabel?", "\\dt", "dt"],
  "Database/SQL/02-ddl-tipe-data.md": ["Perintah SQL untuk menambah kolom ke tabel yang sudah ada diawali dua kata apa?", "alter table"],
  "Database/SQL/03-dml-query.md": ["Di PostgreSQL, operator pencarian pola yang mengabaikan huruf besar/kecil?", "ilike"],
  "Database/SQL/04-join-agregasi-index.md": ["Klausa apa yang menyaring hasil SETELAH dikelompokkan dengan GROUP BY?", "having"],
  "Database/SQL/05-transaction-backup-restore.md": ["Perintah untuk mem-backup database PostgreSQL ke berkas SQL? (nama programnya)", "pg_dump"],
};
