# Panduan Admin
1. `login`, masukkan `ADMIN_PASSWORD`.
2. `nano catatan.md` membuka editor. Isi `title:` dan `tags:`, tulis Markdown di bawah `---`.
3. `Ctrl+O` simpan, `Ctrl+X` keluar.
4. **Artikel baru berstatus draf.** Terbitkan dengan `publish catatan.md` (`unpublish` untuk menarik).
5. `inbox` membaca pesan masuk.
6. `moderate` melihat antrean komentar dan buku tamu; `moderate ok <id>` atau `moderate rm <id>`.
7. `logout` (atau Ctrl+D pada baris kosong).

## Berkas dan folder
`mkdir -p a/b`, `touch a/b/x.md`, `mv`, `cp`, `rm`, `rm -r`, `rmdir`, `echo teks > x.md`, `echo tambahan >> x.md`.
Nama tanpa `.md` dianggap proyek; URL https di baris pertama isi menjadi tautannya.
Nama `projects` dan `tags` dipakai folder virtual.

## Gaya zsh
`→` menerima saran dari riwayat, `↑` mencari sesuai awalan, `z kata` melompat ke folder, `..` naik, `zsh-theme robbyrussell|bash|minimal` mengganti prompt.

## Tab
`help` menampilkan daftar perintah; `man <perintah>` menampilkan semua flag dan contohnya.
Ketik beberapa huruf lalu Tab: perintah, opsi, berkas, folder, tema. Kalau ada beberapa pilihan, muncul menu; Tab / Shift+Tab memutar, Enter memilih, Esc batal.

## Kuis per artikel
Perlu `GAME_SECRET`. Tambahkan baris ini di isi artikel (lewat `nano`), tidak akan tampil ke pembaca:

    <!-- kuis: Perintah untuk melihat isi folder? | ls | ls -l -->

Bagian pertama pertanyaan, sisanya jawaban yang diterima. Beberapa baris menjadi soal berantai sesuai urutan, dan menggantikan semua soal bawaan artikel tersebut.
