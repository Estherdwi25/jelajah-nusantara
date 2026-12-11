/* =====================================================================
   HALAMAN SCAN 3D
   Membuka kamera, membaca QR Code di flashcard, lalu langsung membuka tampilan 3D.
   ===================================================================== */
const NAMA = {
  "pakaian": "Pakaian Tradisional",
  "rumah": "Rumah Tradisional",
  "alat-musik": "Alat Musik Tradisional",
  "makanan": "Makanan Khas Daerah",
};

const $ = (id) => document.getElementById(id);
const video = $("video");
const pemindai = $("pemindai");
const pesanKamera = $("pesan-kamera");
const statusEl = $("status");
const diagEl = $("diagnosis");
const hasilEl = $("hasil");
const btnCoba = $("btn-coba");
const params = new URLSearchParams(location.search);

/* Tombol Kembali: ke halaman informasi kategori asal (kalau datang dari sana) */
if (params.get("pulau") && params.get("provinsi") && NAMA[params.get("kategori")]) {
  $("btn-kembali").href =
    `kategori.html?pulau=${params.get("pulau")}&provinsi=${encodeURIComponent(params.get("provinsi"))}` +
    `&kategori=${params.get("kategori")}&item=${params.get("item") || 0}`;
}

let aliran = null;        // MediaStream dari kamera
let memindai = false;
let sudahTerbaca = false;
let detektor = null;      // BarcodeDetector bawaan browser (kalau ada)
let sedangDeteksi = false;

const kanvas = document.createElement("canvas");
const ctx = kanvas.getContext ? kanvas.getContext("2d", { willReadFrequently: true }) : null;

/* ---------- Pesan masalah ---------- */
function pesan(teks, teknis) {
  pemindai.classList.remove("menyala");
  pesanKamera.textContent = teks;
  btnCoba.hidden = false;
  diagEl.hidden = !teknis;
  diagEl.textContent = teknis ? `Rincian teknis: ${teknis}` : "";
}

function pesanGalat(err) {
  const nama = (err && err.name) || "Error";
  if (nama === "NotAllowedError" || nama === "SecurityError" || nama === "PermissionDeniedError") {
    pesan('Izin kamera ditolak. Klik ikon gembok atau kamera di sebelah alamat (bagian atas browser), ' +
          'ubah "Kamera" menjadi "Izinkan", lalu klik "Coba kamera lagi". ' +
          'Kalau memakai pratinjau di dalam VS Code, buka lewat Chrome atau Edge.', nama);
  } else if (nama === "NotFoundError" || nama === "DevicesNotFoundError") {
    pesan('Kamera tidak ditemukan. Pastikan perangkat punya kamera dan kameranya aktif, atau pakai "Pindai dari foto".', nama);
  } else if (nama === "NotReadableError" || nama === "TrackStartError" || nama === "AbortError") {
    pesan("Kamera sedang dipakai aplikasi lain (misalnya Zoom, Google Meet, atau tab lain). Tutup dulu, lalu klik Coba kamera lagi.", nama);
  } else {
    pesan('Kamera tidak bisa dibuka. Klik "Coba kamera lagi" atau pakai "Pindai dari foto".', `${nama}: ${err && err.message}`);
  }
}

/* ---------- Menyalakan kamera ---------- */
async function dapatkanAliran() {
  const minta = (video) => navigator.mediaDevices.getUserMedia({ video, audio: false });
  try {
    // kamera belakang kalau ada, resolusi cukup tinggi supaya QR kecil tetap terbaca
    return await minta({ facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } });
  } catch (err) {
    // PC / laptop tanpa kamera belakang: coba kamera apa saja
    if (err && ["OverconstrainedError", "NotFoundError", "TypeError"].includes(err.name)) return await minta(true);
    throw err;
  }
}

async function nyalakanKamera() {
  matikanKamera();
  sudahTerbaca = false;
  hasilEl.hidden = true;
  statusEl.textContent = "";
  btnCoba.hidden = true;
  diagEl.hidden = true;
  pemindai.classList.remove("menyala");
  pesanKamera.textContent = "Membuka kamera…";

  const alamat = location.origin;
  if (!(window.isSecureContext || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    pesan(`Browser memblokir kamera di alamat ini (${alamat}). Buka lewat http://localhost atau http://127.0.0.1, ` +
          `atau lewat https. Kamu juga bisa memakai tombol "Pindai dari foto".`, `alamat tidak aman: ${alamat}`);
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    pesan('Browser ini tidak mendukung akses kamera. Coba Chrome, Edge, Firefox, atau Safari terbaru, atau pakai "Pindai dari foto".',
          "navigator.mediaDevices tidak tersedia");
    return;
  }

  // Kalau izin belum dijawab dalam 4 detik, beri petunjuk (tetap menunggu jawaban pemain)
  const petunjuk = setTimeout(() => {
    pesanKamera.textContent = 'Masih menunggu kamera. Kalau muncul kotak izin di browser, klik "Izinkan". ' +
                              'Kalau tidak muncul, klik ikon kamera atau gembok di sebelah alamat lalu izinkan kamera.';
    btnCoba.hidden = false;
  }, 4000);

  try {
    aliran = await dapatkanAliran();
  } catch (err) {
    clearTimeout(petunjuk);
    pesanGalat(err);
    return;
  }
  clearTimeout(petunjuk);

  // PENTING: video langsung ditampilkan dan pemindaian langsung jalan,
  // tanpa menunggu play() selesai (di sebagian browser play() bisa tidak kunjung selesai).
  video.srcObject = aliran;
  video.muted = true;
  const janji = video.play();
  if (janji && janji.catch) janji.catch(() => {});
  pemindai.classList.add("menyala");
  btnCoba.hidden = true;
  statusEl.textContent = "Kamera aktif. Mencari QR Code…";

  memindai = true;
  siapkanDetektor();
  requestAnimationFrame(pindaiBingkai);
}

function matikanKamera() {
  memindai = false;
  if (aliran) { aliran.getTracks().forEach((t) => t.stop()); aliran = null; }
  video.srcObject = null;
}

/* ---------- Membaca QR ---------- */
async function siapkanDetektor() {
  detektor = null;
  if (!("BarcodeDetector" in window)) return;
  try {
    const format = await BarcodeDetector.getSupportedFormats();
    if (format.includes("qr_code")) detektor = new BarcodeDetector({ formats: ["qr_code"] });
  } catch { /* pakai jsQR saja */ }
}

function dapat(teks) {
  if (sudahTerbaca) return;
  sudahTerbaca = true;
  tanganiHasil(teks);
}

let terakhir = 0;
let bingkaiKe = 0;
function pindaiBingkai(waktu) {
  if (!memindai) return;
  requestAnimationFrame(pindaiBingkai);
  if (waktu - terakhir < 120) return;                 // sekitar 8 kali per detik
  terakhir = waktu;

  const w = video.videoWidth, h = video.videoHeight;
  if (video.readyState < 2 || !w || !h) return;       // gambar kamera belum siap
  if (++bingkaiKe === 1) statusEl.textContent = `Kamera aktif (${w}×${h}). Mencari QR Code…`;

  // 1) Pemindai bawaan browser (lebih cepat dan akurat), kalau tersedia
  if (detektor && !sedangDeteksi) {
    sedangDeteksi = true;
    detektor.detect(video)
      .then((hasil) => { if (hasil && hasil[0] && hasil[0].rawValue) dapat(hasil[0].rawValue); })
      .catch(() => { detektor = null; })
      .finally(() => { sedangDeteksi = false; });
  }

  // 2) jsQR (jalan di semua browser). Resolusi cukup besar, dan mengenali QR berwarna terbalik juga.
  if (!ctx || typeof jsQR !== "function") return;
  const skala = Math.min(1, 1024 / Math.max(w, h));
  kanvas.width = Math.round(w * skala);
  kanvas.height = Math.round(h * skala);
  ctx.drawImage(video, 0, 0, kanvas.width, kanvas.height);
  const data = ctx.getImageData(0, 0, kanvas.width, kanvas.height);
  const kode = jsQR(data.data, data.width, data.height, { inversionAttempts: "attemptBoth" });
  if (kode && kode.data) dapat(kode.data);
}

/* ---------- Setelah QR terbaca ---------- */
let pewaktu = null;

function namaProvinsi(slugProv) {
  const jadi = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  for (const pulau of Object.values(window.DATA_PROVINSI || {})) {
    const ketemu = pulau.provinsi.find((x) => jadi(x.nama) === slugProv);
    if (ketemu) return ketemu.nama;
  }
  return slugProv.split("-").map((k) => k.charAt(0).toUpperCase() + k.slice(1)).join(" ");
}

function tanganiHasil(teks) {
  matikanKamera();
  pemindai.classList.remove("menyala");
  pesanKamera.textContent = "QR Code terbaca";
  statusEl.textContent = "";
  btnCoba.hidden = true;
  clearTimeout(pewaktu);

  let t = String(teks).trim();
  const cariTujuan = window.cariTujuan3D || (() => null);
  const uraiKode = window.uraiKodeKategori || (() => null);

  // QR berupa tautan situs yang memuat ?kode=xxx -> ambil kode-nya
  try {
    const k = new URL(t).searchParams.get("kode");
    if (k && uraiKode(k.trim())) t = k.trim();
  } catch { /* bukan tautan */ }

  let judul = "QR Code tidak dikenali";
  let isi = `Isi QR: ${teks}`;
  let url = null, otomatis = false, tabBaru = false, label = "Buka tampilan 3D";

  const tujuan = cariTujuan(t);       // kode kategori, contoh "aceh-pakaian" -> link 3D
  const kategori = uraiKode(t);

  if (tujuan) {
    judul = `${NAMA[tujuan.kategori]} ${namaProvinsi(tujuan.provinsi)}`;
    isi = "Membuka tampilan 3D…";
    url = tujuan.url; otomatis = true;
  } else if (kategori) {
    judul = `${NAMA[kategori.kategori]} ${namaProvinsi(kategori.provinsi)}`;
    isi = "Tampilan 3D untuk kategori ini belum tersedia.";
  } else if (/^https?:\/\//i.test(t)) {
    // QR langsung berisi tautan (contoh: link OmniView)
    let host = "";
    try { host = new URL(t).hostname; } catch { /* abaikan */ }
    url = t;
    if (window.hostDipercaya && window.hostDipercaya(t)) {
      judul = "QR Code terbaca"; isi = "Membuka tampilan 3D…"; otomatis = true;
    } else {
      judul = "Tautan dari QR Code";
      isi = `Tautan ke ${host || t}. Buka hanya kalau kamu percaya sumbernya.`;
      tabBaru = true; label = "Buka tautan";
    }
  }

  $("hasil-judul").textContent = judul;
  $("hasil-isi").textContent = isi;

  const buka = $("hasil-buka");
  if (url) {
    buka.href = url;
    if (tabBaru) { buka.target = "_blank"; buka.rel = "noopener"; } else { buka.removeAttribute("target"); }
    buka.querySelector(".teks-tombol").textContent = label;
    buka.hidden = false;
    if (otomatis) pewaktu = setTimeout(() => pergi(url), 700);      // langsung diarahkan
  } else {
    buka.hidden = true;
  }
  hasilEl.hidden = false;
}

/* ---------- Pindah halaman dengan zoom buram ---------- */
let sedangPergi = false;
function pergi(url) {
  if (sedangPergi) return;
  sedangPergi = true;
  const el = $("halaman");
  const r = hasilEl.getBoundingClientRect();
  el.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
  el.style.setProperty("--skala", "2.2");
  el.style.animation = "none";
  document.body.classList.add("berangkat");
  void el.offsetWidth;
  el.classList.add("jalan");
  setTimeout(() => { window.location.href = url; }, 900);
}
$("hasil-buka").addEventListener("click", (e) => {
  const b = e.currentTarget;
  if (b.getAttribute("target") === "_blank" || e.button !== 0 || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  clearTimeout(pewaktu);
  pergi(b.href);
});

/* ---------- Pindai dari foto (cadangan kalau kamera tidak bisa dipakai) ---------- */
$("input-foto").addEventListener("change", (e) => {
  const berkas = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!berkas) return;

  matikanKamera();
  pemindai.classList.remove("menyala");
  statusEl.textContent = "Membaca foto…";

  const url = URL.createObjectURL(berkas);
  const gambar = new Image();
  gambar.onload = () => {
    const skala = Math.min(1, 1280 / Math.max(gambar.width, gambar.height));
    kanvas.width = Math.round(gambar.width * skala);
    kanvas.height = Math.round(gambar.height * skala);
    ctx.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
    URL.revokeObjectURL(url);
    const data = ctx.getImageData(0, 0, kanvas.width, kanvas.height);
    const kode = jsQR(data.data, data.width, data.height, { inversionAttempts: "attemptBoth" });
    if (kode && kode.data) {
      sudahTerbaca = true;
      tanganiHasil(kode.data);
    } else {
      statusEl.textContent = "QR Code tidak terbaca di foto. Coba foto lagi dengan QR yang jelas, terang, dan tidak terpotong.";
      btnCoba.hidden = false;
    }
  };
  gambar.onerror = () => { statusEl.textContent = "Foto tidak bisa dibuka."; URL.revokeObjectURL(url); };
  gambar.src = url;
});

/* ---------- Tombol & siklus halaman ---------- */
btnCoba.addEventListener("click", nyalakanKamera);
$("btn-ulang").addEventListener("click", () => { clearTimeout(pewaktu); nyalakanKamera(); });
window.addEventListener("pagehide", matikanKamera);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) matikanKamera();
  else if (!sudahTerbaca && !sedangPergi && !params.get("kode") && !aliran) nyalakanKamera();   // kembali dari aplikasi lain
});

/* Dibuka lewat QR dari kamera HP biasa (qr.html?kode=aceh-pakaian): langsung diproses */
if (params.get("kode")) {
  sudahTerbaca = true;
  tanganiHasil(params.get("kode"));
} else {
  nyalakanKamera();
}
