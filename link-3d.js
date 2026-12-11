/* =====================================================================
   LINK TAMPILAN 3D  -  isi alamat 3D untuk tiap provinsi dan kategori di sini.

   Cara kerja:
     1. Pemain memilih kategori, lalu menekan panel "Scan 3D" (membuka kamera).
     2. Pemain memindai QR di flashcard.
     3. Aplikasi langsung membuka tampilan 3D penuh di alamat yang kamu isi di bawah.

   Setiap kategori hanya punya SATU link (tidak dibagi laki-laki / perempuan).

   KODE QR (isi QR yang dibuat di buat-qr.html) = "<provinsi>-<kategori>", contoh:
     aceh-pakaian      aceh-alat-musik      aceh-makanan      aceh-rumah
     sumatera-utara-pakaian
   Atau QR boleh langsung berisi link 3D-nya (https://omniview3d.com/view/...).

   Menambah provinsi lain: salin blok "aceh" di bawah, ganti namanya, ganti link-nya,
   dan jangan lupa koma di akhir tiap baris dan tiap blok.
   Nama provinsi boleh ditulis seperti di data-budaya.js ("Sumatera Utara" atau "sumatera-utara").
   Setelah menyimpan, buka cek-data.html untuk memastikan semuanya terbaca.
   ===================================================================== */

window.LINK_3D = {

  "aceh": {
    // >>> TEMPEL LINK PAKAIAN ADAT ACEH DI BAWAH INI (link yang sampai ke aku terpotong di "...-a0bf-").
    "pakaian":    "",
    "alat-musik": "https://omniview3d.com/view/266bc0e0-0f08-41d4-a657-5360293d0aeb",
    "makanan":    "https://omniview3d.com/view/97d8b3a7-09cf-4250-9806-f3c211ed2002",
    // "rumah":   "https://omniview3d.com/view/...",   // isi kalau sudah ada
  },

  // "Sumatera Utara": {
  //   "pakaian": "https://omniview3d.com/view/...",
  // },

};

/* Tautan dari QR hanya dibuka OTOMATIS kalau alamatnya ada di daftar ini (atau ada di LINK_3D di atas).
   Tautan dari alamat lain tidak dibuka otomatis; pemain diminta menekan tombol dulu. */
window.HOST_3D_DIPERCAYA = ["omniview3d.com"];
