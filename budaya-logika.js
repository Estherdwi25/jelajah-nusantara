/* =====================================================================
   LOGIKA DATA BUDAYA  (file ini TIDAK perlu diedit)
   Membaca isian data-budaya.js dan link-3d.js, merapikan nama provinsi / kategori,
   dan memberi tahu kalau ada isian yang salah (lihat cek-data.html).
   ===================================================================== */
(function () {
  /* Nama resmi (kunci) tiap provinsi, dikelompokkan per pulau */
  const PROVINSI = {
    "sumatra": ["aceh", "sumatera-utara", "sumatera-barat", "riau", "kepulauan-riau", "jambi",
                "sumatera-selatan", "kepulauan-bangka-belitung", "bengkulu", "lampung"],
    "jawa": ["banten", "dki-jakarta", "jawa-barat", "jawa-tengah", "daerah-istimewa-yogyakarta", "jawa-timur"],
    "kalimantan": ["kalimantan-barat", "kalimantan-tengah", "kalimantan-selatan", "kalimantan-timur", "kalimantan-utara"],
    "sulawesi": ["sulawesi-utara", "gorontalo", "sulawesi-tengah", "sulawesi-barat", "sulawesi-selatan", "sulawesi-tenggara"],
    "bali-nusa-tenggara": ["bali", "nusa-tenggara-barat", "nusa-tenggara-timur"],
    "maluku": ["maluku", "maluku-utara"],
    "papua": ["papua", "papua-barat", "papua-barat-daya", "papua-selatan", "papua-tengah", "papua-pegunungan"],
  };
  const SEMUA = [].concat(...Object.values(PROVINSI));

  /* Singkatan / ejaan lain yang juga diterima */
  const ALIAS = {
    "nad": "aceh", "nanggroe-aceh-darussalam": "aceh",
    "sumut": "sumatera-utara", "sumatra-utara": "sumatera-utara",
    "sumbar": "sumatera-barat", "sumatra-barat": "sumatera-barat",
    "kepri": "kepulauan-riau",
    "sumsel": "sumatera-selatan", "sumatra-selatan": "sumatera-selatan",
    "babel": "kepulauan-bangka-belitung", "bangka-belitung": "kepulauan-bangka-belitung",
    "jakarta": "dki-jakarta",
    "jabar": "jawa-barat", "jateng": "jawa-tengah", "jatim": "jawa-timur",
    "yogyakarta": "daerah-istimewa-yogyakarta", "jogja": "daerah-istimewa-yogyakarta",
    "diy": "daerah-istimewa-yogyakarta", "di-yogyakarta": "daerah-istimewa-yogyakarta",
    "kalbar": "kalimantan-barat", "kalteng": "kalimantan-tengah", "kalsel": "kalimantan-selatan",
    "kaltim": "kalimantan-timur", "kaltara": "kalimantan-utara",
    "sulut": "sulawesi-utara", "sulteng": "sulawesi-tengah", "sulbar": "sulawesi-barat",
    "sulsel": "sulawesi-selatan", "sultra": "sulawesi-tenggara",
    "ntb": "nusa-tenggara-barat", "ntt": "nusa-tenggara-timur",
    "malut": "maluku-utara",
  };

  const KATEGORI = ["pakaian", "rumah", "alat-musik", "makanan"];
  const ALIAS_KAT = {
    "baju": "pakaian", "pakaian-adat": "pakaian", "pakaian-tradisional": "pakaian",
    "rumah-adat": "rumah", "rumah-tradisional": "rumah",
    "musik": "alat-musik", "alatmusik": "alat-musik", "alat-musik-daerah": "alat-musik", "alat-musik-tradisional": "alat-musik",
    "makanan-khas": "makanan", "makanan-khas-daerah": "makanan", "makanan-tradisional": "makanan", "kuliner": "makanan",
  };

  /* Properti item yang dikenali. (kode, varian, model3d dari versi lama diabaikan tanpa peringatan.) */
  const BOLEH_ITEM = ["nama", "subjudul", "deskripsi", "gambar", "foto"];
  const LAMA = ["kode", "varian", "model3d"];

  /* ---------- Alat bantu ---------- */
  function slug(teks) {
    return String(teks).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  function provinsiResmi(k) { const s = slug(k); return SEMUA.includes(s) ? s : (ALIAS[s] || null); }
  function kategoriResmi(k) { const s = slug(k); return KATEGORI.includes(s) ? s : (ALIAS_KAT[s] || null); }

  function jarak(a, b) {                       // jarak ketikan, untuk saran "maksudmu ...?"
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function terdekat(k, daftar, batas) {
    let terbaik = null, nilai = batas;
    for (const d of daftar) {
      const n = (daftar === SEMUA && (d.includes(k) || k.includes(d))) ? 1 : jarak(k, d);
      if (n < nilai) { nilai = n; terbaik = d; }
    }
    return terbaik;
  }

  /* ---------- Catatan kesalahan (dibaca juga oleh cek-data.html) ---------- */
  const catatan = [];
  window.GALAT_DATA = catatan;
  function catat(tingkat, pesan) {
    catatan.push({ tingkat, pesan });
    if (tingkat === "error") console.error("[data] " + pesan);
    else if (tingkat === "peringatan") console.warn("[data] " + pesan);
  }

  /* ---------- Data budaya (data-budaya.js) ---------- */
  const asli = window.DATA_BUDAYA;
  const hasil = {};

  if (asli === undefined) {
    catat("error", "Data tidak terbaca. File data-budaya.js tidak ditemukan atau ada kesalahan penulisan di dalamnya " +
                   "(biasanya kurang koma atau kurang kurung). Buka cek-data.html untuk melihat baris yang salah.");
  } else if (typeof asli !== "object" || asli === null) {
    catat("error", "window.DATA_BUDAYA harus berupa objek { ... }.");
  } else {
    for (const [kunci, isi] of Object.entries(asli)) {
      const p = provinsiResmi(kunci);
      if (!p) {
        const s = terdekat(slug(kunci), SEMUA, 4);
        catat("error", `Nama provinsi "${kunci}" tidak dikenal${s ? ` (maksudmu "${s}"?)` : ""}. Daftar nama yang benar ada di cek-data.html.`);
        continue;
      }
      if (typeof isi !== "object" || isi === null || Array.isArray(isi)) {
        catat("error", `Isi untuk "${kunci}" harus berupa objek { "pakaian": [...], "rumah": [...], ... }.`);
        continue;
      }
      hasil[p] = hasil[p] || {};
      for (const [kk, daftar] of Object.entries(isi)) {
        const kat = kategoriResmi(kk);
        if (!kat) { catat("error", `Kategori "${kk}" pada "${kunci}" tidak dikenal. Pakai salah satu: pakaian, rumah, alat-musik, makanan.`); continue; }
        if (!Array.isArray(daftar)) { catat("error", `Isi "${kk}" pada "${kunci}" harus berupa daftar [ ... ] (pakai tanda kurung siku).`); continue; }
        hasil[p][kat] = (hasil[p][kat] || []).concat(daftar);
      }
    }
  }

  /* Periksa tiap item */
  let jumlahFoto = 0;
  for (const [p, perKat] of Object.entries(hasil)) {
    for (const [kat, daftar] of Object.entries(perKat)) {
      daftar.forEach((it, i) => {
        const lokasi = `${p} › ${kat} › item ${i + 1}`;
        if (!it || typeof it !== "object") { catat("error", `${lokasi}: isinya harus berupa { nama: "...", deskripsi: "..." }.`); return; }
        if (!it.gambar && it.foto) it.gambar = it.foto;                 // "foto" sama artinya dengan "gambar"
        for (const k of Object.keys(it)) {
          if (k === "foto") { jumlahFoto++; continue; }
          if (BOLEH_ITEM.includes(k) || LAMA.includes(k)) continue;
          const m = terdekat(k.toLowerCase(), BOLEH_ITEM, 3);
          catat("peringatan", `${lokasi}: properti "${k}" tidak dikenal${m ? ` (maksudmu "${m}"?)` : ""} dan akan diabaikan.`);
        }
        if (!it.nama) catat("error", `${lokasi}: belum punya "nama".`);
        if (!it.deskripsi) catat("peringatan", `${lokasi}${it.nama ? ` (${it.nama})` : ""}: belum punya "deskripsi".`);
      });
    }
  }
  if (jumlahFoto) catat("info", `${jumlahFoto} item memakai "foto"; dibaca sebagai "gambar" (keduanya boleh dipakai).`);

  /* ---------- Link tampilan 3D (link-3d.js) ---------- */
  const link3d = {};
  const linkAsli = window.LINK_3D;
  if (linkAsli !== undefined) {
    if (typeof linkAsli !== "object" || linkAsli === null || Array.isArray(linkAsli)) {
      catat("error", 'window.LINK_3D harus berupa objek, contoh: { "aceh": { "pakaian": "https://..." } }.');
    } else {
      for (const [kunci, isi] of Object.entries(linkAsli)) {
        const p = provinsiResmi(kunci);
        if (!p) {
          const s = terdekat(slug(kunci), SEMUA, 4);
          catat("error", `Link 3D: nama provinsi "${kunci}" tidak dikenal${s ? ` (maksudmu "${s}"?)` : ""}.`);
          continue;
        }
        if (typeof isi !== "object" || isi === null || Array.isArray(isi)) {
          catat("error", `Link 3D untuk "${kunci}" harus berupa objek { "pakaian": "https://...", ... }.`);
          continue;
        }
        for (const [kk, url] of Object.entries(isi)) {
          const kat = kategoriResmi(kk);
          if (!kat) { catat("error", `Link 3D: kategori "${kk}" pada "${kunci}" tidak dikenal. Pakai: pakaian, rumah, alat-musik, makanan.`); continue; }
          if (url === "" || url == null) continue;                       // dikosongkan = belum ada
          if (typeof url !== "string" || !/^https?:\/\/\S+$/i.test(url.trim())) {
            catat("error", `Link 3D ${p} › ${kat}: harus berupa alamat yang diawali https:// dan tanpa spasi.`);
            continue;
          }
          const u = url.trim();
          // Link omniview3d.com normalnya /view/<kode 8-4-4-4-12>. Kalau tidak, kemungkinan terpotong.
          try {
            const a = new URL(u);
            if (/(^|\.)omniview3d\.com$/i.test(a.hostname) &&
                !/^\/view\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?$/i.test(a.pathname)) {
              catat("peringatan", `Link 3D ${p} › ${kat}: alamat omniview3d tampak tidak lengkap atau terpotong. Salin ulang dari OmniView.`);
            }
          } catch { catat("error", `Link 3D ${p} › ${kat}: alamat tidak valid.`); continue; }
          (link3d[p] = link3d[p] || {})[kat] = u;
        }
      }
    }
  }

  window.DATA_BUDAYA_ASLI = asli;
  window.DATA_BUDAYA = hasil;                // sudah dirapikan: nama resmi saja
  window.LINK_3D_RAPI = link3d;
  window.DAFTAR_PROVINSI_RESMI = PROVINSI;
  window.KATEGORI_BUDAYA = KATEGORI;

  /* ---------- Fungsi yang dipakai halaman-halaman ---------- */
  const JENIS = { "pakaian": "Pakaian", "rumah": "Rumah", "alat-musik": "Alat Musik", "makanan": "Makanan" };

  window.ambilBudaya = function (slugProvinsi, kategori) {
    const p = provinsiResmi(slugProvinsi) || slugProvinsi;
    const data = hasil[p] && hasil[p][kategori];
    if (data && data.length) return data;

    // Belum diisi: tampilkan 6 item contoh supaya tampilan tetap bisa dicoba
    return Array.from({ length: 6 }, (_, i) => ({
      nama: `Contoh ${JENIS[kategori] || "Budaya"} ${i + 1}`,
      deskripsi: "Penjelasan tentang budaya ini akan segera hadir. Isi nama, deskripsi, dan gambar di file data-budaya.js.",
      gambar: null,
    }));
  };

  /* Host yang boleh dibuka otomatis setelah QR terbaca */
  window.hostDipercaya = function (url) {
    try {
      const host = new URL(url).hostname.toLowerCase();
      const daftar = (window.HOST_3D_DIPERCAYA || ["omniview3d.com"]).map((x) => String(x).toLowerCase());
      return daftar.some((d) => host === d || host.endsWith("." + d)) || host === location.hostname;
    } catch { return false; }
  };

  /* Kode QR "<provinsi>-<kategori>" (contoh aceh-pakaian) -> { provinsi, kategori }, walau link-nya belum diisi */
  window.uraiKodeKategori = function (teks) {
    const s = slug(teks);
    for (const kat of KATEGORI) {
      if (!s.endsWith("-" + kat)) continue;
      const p = provinsiResmi(s.slice(0, -(kat.length + 1)));
      if (p) return { provinsi: p, kategori: kat };
    }
    return null;
  };

  /* ... dan link 3D-nya (kalau sudah diisi di link-3d.js) */
  window.cariTujuan3D = function (teks) {
    const k = window.uraiKodeKategori(teks);
    if (!k || !link3d[k.provinsi] || !link3d[k.provinsi][k.kategori]) return null;
    return { url: link3d[k.provinsi][k.kategori], provinsi: k.provinsi, kategori: k.kategori };
  };
})();
