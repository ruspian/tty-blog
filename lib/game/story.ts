import { createHmac } from "node:crypto";

export const HOME = "misteri";
export type Level = { title: string; story: string; goal: string; hints: [string, string, string]; files: Record<string, string>; code: string };

/** Semua kode dan isi berkas diturunkan dari kunci rahasia server, jadi tidak bisa disontek dari repo publik. */
export function buildLevels(secret: string): Level[] {
  const hex = (label: string) => createHmac("sha256", secret).update(label).digest("hex");
  const code = (n: number) => `nol-${hex(`misi:${n}`).slice(0, 6)}`;
  const random = (label: string) => {
    let i = 0;
    return (max: number) => parseInt(hex(`${label}:${i++}`).slice(0, 8), 16) % max;
  };
  const range = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
  const pick = <T>(r: (max: number) => number, list: readonly T[]): T => list[r(list.length)] as T;
  const decoy = (r: (max: number) => number) => `nol-${range(6, () => "0123456789abcdef"[r(16)]).join("")}`;
  const shuffle = <T>(r: (max: number) => number, list: T[]): T[] => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = r(i + 1);
      [list[i], list[j]] = [list[j] as T, list[i] as T];
    }
    return list;
  };
  const note = (...lines: string[]) => lines.join("\n");
  const clock = (r: (max: number) => number) => `${String(r(24)).padStart(2, "0")}:${String(r(60)).padStart(2, "0")}`;

  const access = (() => {
    const r = random("akses");
    const lines = range(180, () => `${clock(r)} ${pick(r, ["login", "logout", "baca", "sinkron"])} user=${pick(r, ["tamu", "bot", "kurir", "satpam"])}`);
    return note(...lines, `23:59 sesi terakhir user=nol kode=${code(4)}`);
  })();
  const system = (() => {
    const r = random("sistem");
    const lines = range(400, () => `${clock(r)} ${pick(r, ["INFO", "WARN", "DEBUG"])} ${pick(r, ["disk dicek", "cache dibuang", "layanan hidup", "paket diterima", "koneksi ditutup"])}`);
    lines.splice(120 + r(200), 0, `03:13 INFO KUNCI: ${code(5)}`);
    return note(...lines);
  })();
  const diary = (() => {
    const r = random("diary");
    const day = () => `Hari ke-${r(300)}: ${pick(r, ["kopi habis lagi.", "server batuk-batuk.", "ada yang mengetuk port 22.", "aku lupa tidur.", "lampu rak berkedip."])}`;
    return note(...range(60, day), "Jangan Lupa, sandi loker yang baru:", code(6), ...range(60, day));
  })();
  const letters = Object.fromEntries((() => {
    const r = random("arsip");
    const hit = r(12);
    return range(12, (i): [string, string] => [
      `arsip/surat-${String(i + 1).padStart(2, "0")}.txt`,
      note(`Dari: ${pick(r, ["Gudang", "Keuangan", "Jaringan", "Kantin"])}`, pick(r, ["Tagihan listrik terlampir.", "Rapat ditunda.", "Kabel baru sudah datang.", "Tolong kembalikan gelas."]),
        i === hit ? `NB: sandi ruang brankas ${code(7)}` : "NB: tidak ada.", "Salam."),
    ]);
  })());
  const cards = (() => {
    const r = random("kartu");
    const pairs = range(45, () => decoy(r)).flatMap((c) => [c, c]);
    return note(...shuffle(r, [...pairs, code(8)]));
  })();
  const links = (() => {
    const r = random("koneksi");
    const others = range(14, () => decoy(r)).flatMap((c) => range(2 + r(6), () => c));
    return note(...shuffle(r, [...others, ...range(11, () => code(9))]));
  })();
  const messages = (() => {
    const r = random("pesan");
    const fake = range(150, () => `PALSU ${decoy(r)}`);
    fake.splice(40 + r(80), 0, `ASLI ${code(10)}`);
    return note(...fake);
  })();
  const lockers = Object.fromEntries((() => {
    const r = random("loker");
    const hit = r(8);
    return range(8, (i): [string, string] => {
      const junk = note(...range(i === hit ? 40 : 3 + r(8), () => pick(r, ["kaus kaki", "baterai bekas", "struk parkir", "permen", "obeng"])));
      return [`loker/loker-${i + 1}.txt`, i === hit ? note(junk, `secarik kertas: ${code(11)}`, junk) : junk];
    });
  })());
  const times = (() => {
    const r = random("waktu");
    const lines = range(120, () => `${decoy(r)}:${5000 + r(900000)}`);
    lines.splice(30 + r(60), 0, `${code(12)}:${100 + r(800)}`);
    return note(...lines);
  })();
  const attempts = (() => {
    const r = random("gagal");
    const failed = 17 + r(20);
    return { failed, text: note(...shuffle(r, [...range(failed, () => `${clock(r)} GAGAL buka pintu`), ...range(90, () => `${clock(r)} BERHASIL buka pintu`)])) };
  })();
  const last = [1, 5, 8, 12].map((n) => code(n).slice(-2)).join("");

  const perms = (() => {
    const r = random("izin");
    const lines = range(60, (i) => `${pick(r, ["-rw-r--r--", "-rwxr-xr-x", "-rw-------", "drwxr-xr-x"])} budi ${decoy(r)}-${i}.sh`);
    lines.splice(10 + r(40), 0, `-rwxrwxrwx budi ${code(15)}`);
    return note(...lines);
  })();
  const cron = (() => {
    const r = random("cron");
    const lines = range(50, () => `${1 + r(58)} ${3 + r(20)} * * * /opt/tugas.sh ${decoy(r)}`);
    lines.splice(10 + r(30), 0, `0 2 * * * /opt/backup.sh ${code(16)}`);
    return note(...lines);
  })();
  const commits = (() => {
    const r = random("commit");
    const lines = range(90, () => `${decoy(r).slice(4)} ${pick(r, ["perbaiki typo", "tambah halaman", "rapikan css", "perbarui readme"])}`);
    lines.splice(20 + r(50), 0, `${code(17).slice(4)} Hapus password dari konfigurasi, kode ${code(17)}`);
    return note(...lines);
  })();
  const containers = (() => {
    const r = random("container");
    const lines = range(40, (i) => `${decoy(r).slice(4)}  nginx:alpine  Up ${1 + r(20)} days  web-${i}`);
    lines.splice(8 + r(25), 0, `${code(19).slice(4)}  mysql:8  Exited (137)  db-${code(19)}`);
    return note("CONTAINER  IMAGE  STATUS  NAMES", ...lines);
  })();
  const sockets = (() => {
    const r = random("port");
    const lines = range(30, () => `LISTEN 127.0.0.1:${pick(r, [3000, 3306, 5432, 6379])} proses=${decoy(r)}`);
    lines.splice(5 + r(20), 0, `LISTEN 0.0.0.0:5432 proses=${code(21)}`);
    return note(...lines);
  })();
  const visitors = (() => {
    const r = random("ip");
    const address = () => `203.0.113.${1 + r(200)}`;
    const attacker = `198.51.100.${1 + r(200)}`;
    const others = range(12, address).flatMap((ip) => range(2 + r(5), () => ip));
    return { attacker, log: note(...shuffle(r, [...others, ...range(25, () => attacker)])) };
  })();
  const orders = (() => {
    const r = random("order");
    const lines = range(80, (i) => `${i + 1},${decoy(r)},${10000 + r(900000)}`);
    lines.splice(15 + r(50), 0, `81,${code(24)},${5000000 + r(100000)}`);
    return note(...lines);
  })();

  return [
    {
      title: "Jejak pertama",
      story: "Nol, admin server ini, hilang tiga hari lalu. Mejanya rapi, kopinya masih hangat. Dia selalu bilang: \"Yang penting jangan kelihatan.\"",
      goal: "Cari berkas tersembunyi di folder misteri.",
      hints: ["Berkas yang namanya diawali titik tidak muncul di ls biasa.", "ls punya flag untuk menampilkan semuanya (man ls).", "cd ~/misteri && ls -a, lalu glow berkasnya."],
      files: { ".jejak": note("Kalau kamu membaca ini, aku sudah pergi.", "Jangan percaya log sebelum kamu lihat mejaku.", "", `Kode: ${code(1)}`) },
      code: code(1),
    },
    {
      title: "Meja kerja",
      story: "Catatan itu menyuruhmu ke mejanya. Folder kantor baru saja bisa dibuka.",
      goal: "Telusuri misteri/kantor sampai ketemu memo.",
      hints: ["Foldernya bertingkat.", "Coba tree, atau ls -R.", "tree ~/misteri/kantor lalu glow memo di paling dalam."],
      files: { "kantor/meja/laci/memo.txt": note("Kunci cadangan kusimpan di gudang.", `Kode: ${code(2)}`), "kantor/meja/stiker.txt": "Jangan lupa siram kaktus.", "kantor/papan.txt": "Jadwal piket: Nol, Nol, Nol." },
      code: code(2),
    },
    {
      title: "Gudang",
      story: "Gudangnya berantakan. Membuka rak satu per satu akan makan waktu semalaman.",
      goal: "Temukan berkas berakhiran .key di misteri/gudang.",
      hints: ["Ada perintah khusus untuk mencari nama berkas.", "find bisa mencari pola dengan -name.", "find ~/misteri/gudang -name '*.key'"],
      files: Object.fromEntries(range(30, (i): [string, string] => [
        `gudang/rak-${(i % 6) + 1}/kotak-${(i % 5) + 1}/${i === 17 ? "cadangan.key" : `barang-${i + 1}.txt`}`,
        i === 17 ? note("Server masih mencatat siapa yang masuk terakhir.", `Kode: ${code(3)}`) : "kosong",
      ])),
      code: code(3),
    },
    {
      title: "Sesi terakhir",
      story: "Kunci itu membuka ruang server. Log akses masih menyala. Siapa yang terakhir masuk?",
      goal: "Baca baris paling akhir misteri/server/akses.log.",
      hints: ["Lognya panjang, tapi kamu cuma butuh ujungnya.", "Ada perintah untuk melihat bagian akhir berkas.", "tail -n 1 ~/misteri/server/akses.log"],
      files: { "server/akses.log": access },
      code: code(4),
    },
    {
      title: "Jarum di jerami",
      story: "Nol sendiri yang terakhir masuk, pukul 23:59. Sebelum itu, pukul tiga pagi, sistem mencatat sesuatu yang aneh.",
      goal: "Cari baris yang memuat KUNCI di misteri/server/sistem.log.",
      hints: ["Jangan dibaca satu-satu.", "grep menyaring baris yang cocok.", "grep KUNCI ~/misteri/server/sistem.log"],
      files: { "server/sistem.log": system },
      code: code(5),
    },
    {
      title: "Buku harian",
      story: "Di bawah rak server ada buku harian digital. Nol pelupa, jadi hal penting selalu dia awali dengan \"jangan lupa\". Huruf besarnya suka asal.",
      goal: "Ambil baris SESUDAH kalimat \"jangan lupa\" di misteri/diary.txt.",
      hints: ["Huruf besar dan kecilnya tidak pasti.", "grep bisa mengabaikan besar/kecil dan menampilkan baris sesudahnya.", "grep -i -A 1 'jangan lupa' ~/misteri/diary.txt"],
      files: { "diary.txt": diary },
      code: code(6),
    },
    {
      title: "Surat-surat",
      story: "Loker itu berisi setumpuk surat. Salah satunya menyebut sandi ruang brankas.",
      goal: "Cari kata sandi di semua berkas misteri/arsip.",
      hints: ["Dua belas surat, satu yang penting.", "grep bisa menelusuri satu folder sekaligus.", "grep -r sandi ~/misteri/arsip"],
      files: letters,
      code: code(7),
    },
    {
      title: "Kartu akses",
      story: "Ruang brankas menyimpan daftar kartu akses. Semua kartu punya kembaran, kecuali satu: kartu buatan Nol.",
      goal: "Temukan kode yang hanya muncul sekali di misteri/brankas/kartu.txt.",
      hints: ["Baris kembar harus bersebelahan supaya bisa dibandingkan.", "Urutkan dulu, lalu saring yang unik.", "sort ~/misteri/brankas/kartu.txt | uniq -u"],
      files: { "brankas/kartu.txt": cards },
      code: code(8),
    },
    {
      title: "Penyusup",
      story: "Kartu Nol dipakai membuka catatan jaringan. Ada satu alamat yang menghubungi server jauh lebih sering dari yang lain.",
      goal: "Temukan kode yang paling sering muncul di misteri/jaringan/koneksi.txt.",
      hints: ["Hitung kemunculan tiap baris.", "uniq -c menghitung, sort -rn mengurutkan dari terbesar.", "sort ~/misteri/jaringan/koneksi.txt | uniq -c | sort -rn | head -1"],
      files: { "jaringan/koneksi.txt": links },
      code: code(9),
    },
    {
      title: "Pesan umpan",
      story: "Penyusup itu membanjiri Nol dengan pesan palsu. Hanya satu yang asli.",
      goal: "Buang semua baris PALSU di misteri/jaringan/pesan.txt.",
      hints: ["Kebalikan dari mencari.", "grep punya flag untuk membalik hasil.", "grep -v PALSU ~/misteri/jaringan/pesan.txt"],
      files: { "jaringan/pesan.txt": messages },
      code: code(10),
    },
    {
      title: "Delapan loker",
      story: "Pesan asli itu berbunyi: \"Loker yang paling berat.\"",
      goal: "Cari berkas terbesar di misteri/loker, lalu temukan secarik kertas di dalamnya.",
      hints: ["Berat artinya ukuran berkas.", "ls bisa mengurutkan menurut ukuran.", "ls -lS ~/misteri/loker, lalu grep kertas pada berkas teratas."],
      files: lockers,
      code: code(11),
    },
    {
      title: "Menara",
      story: "Kertas itu mengarah ke menara pemancar. Setiap sinyal tercatat dengan waktunya. Yang pertama kali mengirim adalah Nol.",
      goal: "Di misteri/menara/sinyal.txt (kode:waktu), cari kode dengan waktu paling kecil.",
      hints: ["Urutkan menurut kolom kedua, sebagai angka.", "sort butuh -t untuk pemisah, -k untuk kolom, -n untuk angka.", "sort -t : -k 2 -n ~/misteri/menara/sinyal.txt | head -1"],
      files: { "menara/sinyal.txt": times },
      code: code(12),
    },
    {
      title: "Pintu terakhir",
      story: "Sinyal itu berasal dari balik pintu besi. Di kertas yang menempel: \"Sandinya kodeku, strip, lalu berapa kali aku gagal.\"",
      goal: "Jawab dengan format KODE-JUMLAH dari isi misteri/pintu.",
      hints: ["Ada dua berkas di sana.", "grep bisa menghitung baris yang cocok.", "grep -c GAGAL ~/misteri/pintu/riwayat.log, lalu gabungkan dengan kode di kertas."],
      files: { "pintu/kertas.txt": `kodeku: ${code(13)}`, "pintu/riwayat.log": attempts.text },
      code: `${code(13)}-${attempts.failed}`,
    },
    {
      title: "Menemukan Nol",
      story: "Di balik pintu ada terminal yang masih menyala. Layarnya meminta kata sandi induk: \"Kalau kamu sampai sini, kamu sudah mengumpulkannya.\"",
      goal: "Sambung 2 huruf terakhir kode misi 1, 5, 8, dan 12, awali dengan nol-",
      hints: ["misi -l menampilkan semua kode yang sudah kamu temukan.", "Urutannya 1, 5, 8, lalu 12.", "Contoh: kalau akhirannya ab cd ef 12, jawabannya nol-abcdef12."],
      files: { "pintu/layar.txt": "KATA SANDI INDUK: ________" },
      code: `nol-${last}`,
    },
    {
      title: "Babak 2: Izin yang bocor",
      story: "Pesan dari Nol: \"Aku tidak diculik, aku cuti. Tapi aku perlu tahu kamu bisa jaga server ini. Ada sebelas masalah. Yang pertama: ada script yang boleh diubah SIAPA SAJA.\"",
      goal: "Di misteri/audit/izin.txt, cari berkas dengan izin 777. Kodenya nama berkas itu. (Materi: Linux, permission)",
      hints: ["777 artinya pemilik, grup, dan lainnya boleh baca, tulis, jalankan.", "Dalam huruf, 777 ditulis rwxrwxrwx.", "grep rwxrwxrwx ~/misteri/audit/izin.txt"],
      files: { "audit/izin.txt": perms },
      code: code(15),
    },
    {
      title: "Backup tengah malam",
      story: "Izinnya sudah dibetulkan. \"Backup kita jalan tiap hari jam 2 pagi. Aku lupa nama kodenya.\"",
      goal: "Di misteri/audit/crontab.txt, cari jadwal setiap hari jam 02:00. (Materi: Linux, cron)",
      hints: ["Urutan cron: menit jam tanggal bulan hari.", "Jam 02:00 ditulis 0 2 di depan.", "grep '^0 2 ' ~/misteri/audit/crontab.txt"],
      files: { "audit/crontab.txt": cron },
      code: code(16),
    },
    {
      title: "Password di riwayat",
      story: "\"Dulu ada yang pernah commit password. Cari commit yang membereskannya.\"",
      goal: "Di misteri/repo/log.txt (hasil git log --oneline), cari commit soal password. (Materi: Git)",
      hints: ["Tiap baris satu commit: hash lalu pesan.", "Saring dengan kata kuncinya.", "grep -i password ~/misteri/repo/log.txt"],
      files: { "repo/log.txt": commits },
      code: code(17),
    },
    {
      title: "Konflik merge",
      story: "\"Aku pergi saat merge belum selesai. Versi punyaku (HEAD) yang benar.\"",
      goal: "Di misteri/repo/config.txt, ambil isi versi HEAD. (Materi: Git, merge conflict)",
      hints: ["Konflik ditandai <<<<<<< HEAD, =======, >>>>>>>.", "Versi HEAD ada tepat di bawah tanda <<<<<<<.", "grep -A 1 '<<<<<<<' ~/misteri/repo/config.txt"],
      files: { "repo/config.txt": note("nama=server-nol", "port=3000", "<<<<<<< HEAD", `kunci=${code(18)}`, "=======", "kunci=nol-000000", ">>>>>>> fitur-baru", "debug=false") },
      code: code(18),
    },
    {
      title: "Container mati",
      story: "\"Database-nya mati. Salah satu container berhenti sendiri.\"",
      goal: "Di misteri/docker/ps.txt (hasil docker ps -a), cari container berstatus Exited. (Materi: Docker)",
      hints: ["docker ps -a menampilkan juga yang berhenti.", "Saring status Exited.", "grep Exited ~/misteri/docker/ps.txt, kodenya di nama container tanpa awalan db-."],
      files: { "docker/ps.txt": containers },
      code: code(19),
    },
    {
      title: "Rahasia compose",
      story: "\"Containernya sudah hidup. Password database tidak kutaruh di docker-compose.yml, tapi di tempat yang semestinya.\"",
      goal: "Temukan password di folder misteri/docker/app. (Materi: Docker Compose)",
      hints: ["Lihat apa yang dirujuk ${DB_PASS} di berkas compose.", "Berkas itu diawali titik.", "ls -a ~/misteri/docker/app lalu glow ~/misteri/docker/app/.env"],
      files: { "docker/app/docker-compose.yml": note("services:", "  db:", "    image: mysql:8", "    environment:", "      MYSQL_ROOT_PASSWORD: ${DB_PASS}"), "docker/app/.env": `DB_PASS=${code(20)}` },
      code: code(20),
    },
    {
      title: "Port terbuka",
      story: "\"Ada database yang bisa diakses dari luar. Semua harusnya cuma dari 127.0.0.1.\"",
      goal: "Di misteri/jaringan/port.txt, cari PostgreSQL yang terbuka ke semua alamat. (Materi: port dan jaringan)",
      hints: ["Alamat \"semua\" itu 0.0.0.0.", "Port default PostgreSQL 5432.", "grep 0.0.0.0:5432 ~/misteri/jaringan/port.txt"],
      files: { "jaringan/port.txt": sockets },
      code: code(21),
    },
    {
      title: "Tamu tak diundang",
      story: "\"Gara-gara port itu, ada yang mencoba masuk berkali-kali. Cari alamatnya.\"",
      goal: "Di misteri/audit/ip.log, cari alamat IP yang paling sering muncul. Jawabannya IP itu. (Materi: keamanan server)",
      hints: ["Hitung tiap alamat.", "sort dulu, lalu uniq -c, lalu urutkan angkanya.", "sort ~/misteri/audit/ip.log | uniq -c | sort -rn | head -1"],
      files: { "audit/ip.log": visitors.log },
      code: visitors.attacker,
    },
    {
      title: "Blokir",
      story: "\"Bagus. Sekarang tutup celahnya. Cek aturan firewall, ada port database yang dibuka untuk siapa saja.\"",
      goal: "Di misteri/audit/ufw.txt, cari nomor aturan yang membuka 3306 untuk Anywhere. Jawab: ufw delete NOMOR. (Materi: firewall)",
      hints: ["ufw status numbered memberi nomor tiap aturan.", "Saring baris 3306 yang dari Anywhere.", "grep 3306 ~/misteri/audit/ufw.txt, lalu jawab 'ufw delete N'."],
      files: { "audit/ufw.txt": note("[ 1] 22/tcp    ALLOW IN  Anywhere", "[ 2] 80/tcp    ALLOW IN  Anywhere", "[ 3] 443/tcp   ALLOW IN  Anywhere", "[ 4] 3306      ALLOW IN  192.168.1.10", "[ 5] 3306      ALLOW IN  Anywhere") },
      code: "ufw delete 5",
    },
    {
      title: "Transaksi aneh",
      story: "\"Sebelum dibereskan, ada satu pesanan masuk dengan nilai tidak wajar.\"",
      goal: "Di misteri/data/orders.csv (id,kode,harga), cari kode pesanan dengan harga terbesar. (Materi: SQL, ORDER BY)",
      hints: ["Sama seperti ORDER BY harga DESC LIMIT 1.", "sort dengan pemisah koma pada kolom ketiga.", "sort -t , -k 3 -rn ~/misteri/data/orders.csv | head -1"],
      files: { "data/orders.csv": orders },
      code: code(24),
    },
    {
      title: "Serah terima",
      story: "\"Terakhir, tanpa berkas. Admin harus hafal pintu servernya.\"",
      goal: "Jawab: nol-<port PostgreSQL><port SSH>. (Materi: port)",
      hints: ["Keduanya ada di artikel perangkat, port, dan protocol.", "SSH 22. PostgreSQL empat angka.", "Format: nol-XXXX22"],
      files: { "audit/serah-terima.txt": "Kata sandi: nol-<port PostgreSQL><port SSH>" },
      code: "nol-543222",
    },
  ];
}

export const ENDING = "Nol membalas:\n\n  \"Dua puluh lima masalah, beres semua. Server ini sekarang\n   tanggung jawabmu juga. Selamat, admin baru.\"  -- Nol";
