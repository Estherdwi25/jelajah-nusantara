/* =====================================================================
   BERKAS BERSAMA SEMUA HALAMAN: kecerahan layar, musik latar, dan efek suara tombol
   ===================================================================== */
(function () {
  const baca = (kunci, bawaan) => {
    try { const v = localStorage.getItem(kunci); return v === null ? bawaan : Number(v); } catch { return bawaan; }
  };

  /* ---------- Kecerahan (dari Pengaturan) ---------- */
  let peredup = document.getElementById("peredup");        // halaman yang sudah punya lapisannya memakai yang itu
  if (!peredup) {
    peredup = document.createElement("div");
    peredup.style.cssText = "position:fixed;inset:0;background:#000;pointer-events:none;z-index:100;";
    document.body.appendChild(peredup);
  }
  peredup.style.opacity = ((100 - baca("jn-kecerahan", 100)) / 100) * 0.85;

  /* ---------- Volume (satu pengaturan untuk musik dan efek suara) ---------- */
  let volume = baca("jn-volume", 70);
  const vol = () => Math.min(1, Math.max(0, volume / 100));

  /* =====================================================================
     MUSIK LATAR  -  file: audio/musik.mp3
     Browser MELARANG suara otomatis sebelum pemain menyentuh layar. Jadi:
       - kalau diizinkan, lagu langsung main;
       - kalau tidak, halaman pertama menampilkan layar "Ketuk untuk memulai"
         (elemen #layar-mulai), dan lagu mulai begitu layar itu disentuh.
     Lagu berlanjut dari detik terakhir saat pindah halaman.
     ===================================================================== */
  const audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = vol();

  let tersedia = true;                                      // jadi false kalau file lagunya tidak ada
  audio.addEventListener("error", () => { tersedia = false; });
  audio.src = "audio/musik.mp3";

  try {                                                     // lanjut dari detik terakhir
    const detik = Number(sessionStorage.getItem("jn-musik-detik"));
    if (detik > 0) {
      audio.addEventListener("loadedmetadata", () => {
        try { audio.currentTime = detik % (audio.duration || detik + 1); } catch { /* abaikan */ }
      }, { once: true });
    }
  } catch { /* abaikan */ }

  function putar() {
    if (!tersedia || !audio.paused) return Promise.resolve(!audio.paused);
    let janji;
    try { janji = audio.play(); } catch { return Promise.resolve(false); }
    if (!janji || !janji.then) return Promise.resolve(!audio.paused);
    return janji.then(() => true, (err) => {
      if (err && err.name === "NotSupportedError") tersedia = false;   // file lagu tidak ada / format tidak didukung
      return false;
    });
  }

  /* Layar "Ketuk untuk memulai" (hanya ada di halaman pertama) */
  const layar = document.getElementById("layar-mulai");
  let sudahMulai = false;
  try { sudahMulai = sessionStorage.getItem("jn-sudah-mulai") === "1"; } catch { /* abaikan */ }

  function tampilkanLayarMulai() {
    if (!layar || sudahMulai) return;
    const tampil = () => { if (tersedia) layar.hidden = false; };       // hanya kalau file lagunya memang ada
    if (audio.readyState >= 1) tampil();
    else audio.addEventListener("loadedmetadata", tampil, { once: true });
  }
  function mulaiDariLayar() {
    try { sessionStorage.setItem("jn-sudah-mulai", "1"); } catch { /* abaikan */ }
    sudahMulai = true;
    putar();
    layar.classList.add("menutup");
    setTimeout(() => { layar.hidden = true; }, 500);
  }
  if (layar) {
    layar.addEventListener("click", mulaiDariLayar);
    layar.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mulaiDariLayar(); } });
  }

  putar().then((berhasil) => { if (!berhasil) tampilkanLayarMulai(); });     // coba langsung; boleh ditolak browser

  // Kalau ditolak: mulai pada sentuhan / klik / tombol keyboard pertama di halaman mana pun
  const pemicu = ["pointerdown", "pointerup", "click", "touchend", "keydown"];
  const dariInteraksi = () => { putar(); };
  pemicu.forEach((e) => document.addEventListener(e, dariInteraksi, { passive: true }));
  audio.addEventListener("playing", () => pemicu.forEach((e) => document.removeEventListener(e, dariInteraksi)));

  const simpanDetik = () => { try { sessionStorage.setItem("jn-musik-detik", String(audio.currentTime)); } catch { /* abaikan */ } };
  window.addEventListener("pagehide", simpanDetik);
  setInterval(simpanDetik, 2000);

  let lanjutNanti = false;                                  // diam saat tab disembunyikan, lanjut saat kembali
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (!audio.paused) { lanjutNanti = true; audio.pause(); } }
    else if (lanjutNanti) { lanjutNanti = false; putar(); }
  });

  /* =====================================================================
     EFEK SUARA TOMBOL  -  file: audio/klik.mp3
     Berbunyi setiap kali tombol, kartu, pulau, atau provinsi ditekan.
     Kalau audio/klik.mp3 tidak ada, dipakai bunyi "tik" sederhana buatan browser.
     ===================================================================== */
  const SELEKTOR = "button, a[href], label.tombol, .pulau, .provinsi, .gbr, .info";
  const klik = new Audio();
  klik.preload = "auto";
  let adaKlik = true;
  klik.addEventListener("error", () => { adaKlik = false; });
  klik.src = "audio/klik.mp3";

  let konteks = null;
  function bunyiBawaan() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || volume <= 0) return;
      konteks = konteks || new AC();
      if (konteks.state === "suspended") konteks.resume();
      const t = konteks.currentTime;
      const osilator = konteks.createOscillator();
      const penguat = konteks.createGain();
      osilator.type = "sine";
      osilator.frequency.setValueAtTime(880, t);
      osilator.frequency.exponentialRampToValueAtTime(440, t + 0.08);
      penguat.gain.setValueAtTime(vol() * 0.3, t);
      penguat.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osilator.connect(penguat);
      penguat.connect(konteks.destination);
      osilator.start(t);
      osilator.stop(t + 0.13);
    } catch { /* abaikan */ }
  }

  function bunyiKlik() {
    if (volume <= 0) return;
    if (!adaKlik) { bunyiBawaan(); return; }
    try {
      klik.volume = vol();
      klik.currentTime = 0;
      const janji = klik.play();
      if (janji && janji.catch) janji.catch((err) => {
        // file klik.mp3 tidak ada / tidak bisa dibaca: pakai bunyi bawaan
        if (err && err.name === "NotSupportedError") { adaKlik = false; bunyiBawaan(); }
      });
    } catch { bunyiBawaan(); }
  }

  // Bunyi dipicu di fase "capture", sebelum kode halaman lain berjalan
  document.addEventListener("click", (e) => {
    const el = e.target && e.target.closest ? e.target.closest(SELEKTOR) : null;
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return;
    if (el.closest("#layar-mulai")) return;
    bunyiKlik();
  }, true);

  // Tautan biasa (Kembali, Beranda, dll.) berpindah halaman seketika sehingga bunyinya terpotong.
  // Beri jeda sangat singkat khusus tautan yang tidak punya penanganan sendiri.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    const href = a.getAttribute("href");
    if (!href || href.charAt(0) === "#" || /^(mailto:|tel:|javascript:)/i.test(href)) return;
    let url;
    try { url = new URL(a.href); } catch { return; }
    if (url.origin !== location.origin || volume <= 0) return;
    e.preventDefault();
    setTimeout(() => { window.location.href = a.href; }, 170);
  });

  /* ---------- Dipakai slider Volume di Pengaturan ---------- */
  window.musikLatar = {
    audio,
    atur(persen) {
      volume = persen;
      audio.volume = vol();
      try { localStorage.setItem("jn-volume", persen); } catch { /* abaikan */ }
    },
  };
})();
