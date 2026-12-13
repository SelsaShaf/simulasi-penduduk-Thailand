// Interaksi halaman. Chart.js (assets/vendor) digabungkan di depan file ini oleh app.py.
export default function ({ data, parentElement: root }) {
  const $ = (s) => root.querySelector(s);
  root._bersih?.(); // bersihkan hasil pemanggilan sebelumnya sebelum menggambar ulang
  const { tahun, asli, r, K, h, reg } = data;
  const P0 = asli[0], T0 = tahun[0], TA = tahun.at(-1), N = tahun.length;
  const ingat = (root._ingat ??= { mode: "populasi", dt: "1", tab: "cocok" });
  const charts = {}, pengamat = [];
  let timer = null;

  // ---------- alat bantu ----------
  const f = (x, d = 0) => x.toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
  const jt = (x, d = 2) => f(x / 1e6, d) + " jt";
  const euler = (r, K, T, dt) => {
    const p = [P0];
    for (let i = 0; i < Math.round(T / dt); i++) p.push(p[i] + dt * r * p[i] * (1 - p[i] / K));
    return p;
  };
  const perTahun = (r, K, T, dt) => euler(r, K, T, dt).filter((_, i) => i % Math.round(1 / dt) === 0);
  const analitik = (t) => K / (1 + ((K - P0) / P0) * Math.exp(-r * t));
  const rmse = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);
  const mape = (a, b) => (100 * a.reduce((s, v, i) => s + Math.abs(v - b[i]) / v, 0)) / a.length;
  const daftar = (id, baris) => { const e = $(id); if (e) e.innerHTML = baris.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(""); };

  const W = { teks: "#ebe3d0", redup: "#aca38c", garis: "#39342a", lumut: "#8fa06a", tanah: "#c27c50", pasir: "#d5c298" };
  const garis = (label, x, y, warna, lain = {}) => ({ type: "line", label, data: x.map((v, i) => ({ x: v, y: y[i] })), borderColor: warna, backgroundColor: warna, borderWidth: 2, pointRadius: 0, ...lain });
  const titik = (label, x, y, warna) => ({ type: "scatter", label, data: x.map((v, i) => ({ x: v, y: y[i] })), backgroundColor: warna, pointRadius: 3 });
  const grafik = (id, datasets, judulY, lain = {}) => {
    const el = $(id);
    if (!el) return;
    el._grafik?.destroy();
    const sumbu = (judul) => ({ type: "linear", grid: { color: W.garis }, ticks: { color: W.redup, callback: (v) => (v > 1900 && Number.isInteger(v) ? String(v) : f(v, v % 1 ? 2 : 0)) }, title: { display: !!judul, text: judul, color: W.redup } });
    charts[id] = el._grafik = new globalThis.Chart(el, {
      type: "scatter",
      data: { datasets },
      options: {
        maintainAspectRatio: false, animation: { duration: 300 },
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: { x: { ...sumbu(lain.judulX), min: lain.xMin, max: lain.xMax }, y: sumbu(judulY) },
        plugins: { legend: { labels: { color: W.redup, usePointStyle: true, boxHeight: 7 } }, tooltip: { callbacks: { title: (i) => (lain.judulX ? "" : "Tahun " + f(i[0].parsed.x, 1).replace(/\./g, "").replace(",0", "")), label: (c) => ` ${c.dataset.label}: ${f(c.parsed.y, 2)}` } } },
      },
    });
  };
  const pilihan = (nama, lalu) => {
    const grup = $(`[data-grup="${nama}"]`);
    if (!grup) return;
    const set = (v) => { ingat[nama] = v; [...grup.children].forEach((b) => b.classList.toggle("aktif", b.dataset.nilai === v)); lalu(v); };
    [...grup.children].forEach((b) => (b.onclick = () => set(b.dataset.nilai)));
    set(ingat[nama]);
  };

  // ---------- regresi ----------
  const laju = asli.map((p, i) => {
    const a = Math.max(i - 1, 0), b = Math.min(i + 1, N - 1);
    return (asli[b] - asli[a]) / (b - a) / p;
  });
  const rataL = laju.reduce((a, b) => a + b) / N;
  const ssRes = laju.reduce((s, g, i) => s + (g - reg.r * (1 - asli[i] / reg.K)) ** 2, 0);
  const R2 = 1 - ssRes / laju.reduce((s, g) => s + (g - rataL) ** 2, 0);

  // ---------- statistik atas ----------
  const stat = { pop: jt(asli.at(-1), 1), r: f(reg.r, 4), K: jt(reg.K, 1), jenuh: f((100 * asli.at(-1)) / reg.K, 1) + " %" };
  root.querySelectorAll("[data-hitung]").forEach((e) => (e.textContent = stat[e.dataset.hitung]));

  // ---------- 01 data ----------
  const gambarData = () => {
    const mulai = $("#i-mulai"), sampai = $("#i-sampai");
    if (!mulai) return;
    if (+mulai.value >= +sampai.value) sampai.value = +mulai.value + 1;
    const a = +mulai.value, b = +sampai.value, ia = a - T0, ib = b - T0;
    $("#o-mulai").textContent = a; $("#o-sampai").textContent = b;
    const x = tahun.slice(ia, ib + 1);
    const seri = {
      populasi: ["Penduduk (juta)", x.map((t) => asli[t - T0] / 1e6), W.pasir],
      laju: ["Laju (% per tahun)", x.map((t) => (t === T0 ? null : 100 * (asli[t - T0] / asli[t - T0 - 1] - 1))), W.lumut],
      tambah: ["Pertambahan (juta)", x.map((t) => (t === T0 ? null : (asli[t - T0] - asli[t - T0 - 1]) / 1e6)), W.tanah],
    }[ingat.mode];
    grafik("#c-data", [garis(seri[0], x, seri[1], seri[2], { fill: true, backgroundColor: seri[2] + "26" })], seri[0], { xMin: a, xMax: b });
    daftar("#ringkas-data", [
      [`Penduduk ${a}`, jt(asli[ia])], [`Penduduk ${b}`, jt(asli[ib])],
      ["Pertambahan", jt(asli[ib] - asli[ia])], ["Kenaikan", f(100 * (asli[ib] / asli[ia] - 1), 1) + " %"],
      ["Rata-rata per tahun", f(100 * ((asli[ib] / asli[ia]) ** (1 / (b - a)) - 1), 2) + " %"],
    ]);
  };
  if ($("#i-mulai")) $("#i-mulai").oninput = $("#i-sampai").oninput = gambarData;
  pilihan("mode", gambarData);

  // ---------- 02 kelayakan ----------
  grafik("#c-fase", [
    titik("Tiap tahun", asli.map((p) => p / 1e6), laju.map((g) => 100 * g), W.pasir),
    garis("Garis regresi", [P0 / 1e6, reg.K / 1e6], [100 * reg.r * (1 - P0 / reg.K), 0], W.lumut),
  ], "Laju (% per tahun)", { judulX: "Penduduk (juta)", xMin: 25, xMax: Math.ceil(reg.K / 1e6) + 2 });
  daftar("#ringkas-fase", [["r", f(reg.r, 5)], ["K", jt(reg.K)], ["R² garis", f(R2, 4)], ["Jumlah titik", N]]);

  // ---------- 03 animasi dan langkah ----------
  const sim = perTahun(r, K, TA - T0, h);
  const gambarPutar = (n) => grafik("#c-putar", [
    titik("Data asli", tahun, asli.map((p) => p / 1e6), W.pasir),
    garis("Euler", tahun.slice(0, n), sim.slice(0, n).map((p) => p / 1e6), W.tanah, { borderWidth: 3 }),
  ], "Juta jiwa", { xMin: T0, xMax: TA });
  const henti = () => { clearInterval(timer); timer = null; if ($("#b-putar")) $("#b-putar").textContent = "Putar animasi"; };
  if ($("#b-putar")) {
    gambarPutar(N);
    let n = 1;
    $("#b-putar").onclick = () => {
      if (timer) return henti();
      if (n >= N) n = 1;
      $("#b-putar").textContent = "Jeda";
      timer = setInterval(() => {
        n += 1;
        const c = charts["#c-putar"];
        c.options.animation = false;
        c.data.datasets[1].data = tahun.slice(0, n).map((t, i) => ({ x: t, y: sim[i] / 1e6 }));
        c.update();
        if (n >= N) henti();
      }, 90);
    };
    $("#b-ulang").onclick = () => { henti(); n = 1; gambarPutar(N); };
    const p = euler(r, K, 6 * h, h);
    $("#t-langkah").innerHTML = "<thead><tr><th>n</th><th>Tahun</th><th>P(n)</th><th>Tambahan</th><th>P(n+1)</th></tr></thead><tbody>" +
      p.slice(0, 6).map((v, i) => `<tr><td>${i + 1}</td><td>${f(T0 + (i + 1) * h, 2).replace(/\./g, "").replace(",00", "")}</td><td>${f(v)}</td><td>${f(p[i + 1] - v)}</td><td>${f(p[i + 1])}</td></tr>`).join("") + "</tbody>";
  }

  // ---------- 04 galat Euler ----------
  const galat = (dt) => {
    const n = Math.floor((TA - T0) / dt);
    const p = euler(r, K, n * dt, dt);
    return p.map((v, i) => ({ x: T0 + i * dt, y: (100 * Math.abs(v - analitik(i * dt))) / analitik(i * dt) }));
  };
  pilihan("dt", (v) => grafik("#c-galat", [{ ...garis(`h = ${v.replace(".", ",")}`, [], [], W.tanah), data: galat(+v) }], "Galat relatif (%)", { xMin: T0, xMax: TA }));
  if ($("#t-galat")) $("#t-galat").innerHTML = "<thead><tr><th>h</th><th>Langkah</th><th>Galat maks.</th></tr></thead><tbody>" +
    [5, 1, 0.5, 0.1].map((dt) => { const g = galat(dt); return `<tr><td>${f(dt, dt % 1 ? 1 : 0)}</td><td>${g.length - 1}</td><td>${f(Math.max(...g.map((d) => d.y)), 3)} %</td></tr>`; }).join("") + "</tbody>";

  // ---------- 05 uji model ----------
  pilihan("tab", (tab) => {
    const residu = asli.map((a, i) => a - sim[i]);
    if (tab === "cocok") {
      grafik("#c-uji", [titik("Data asli", tahun, asli.map((p) => p / 1e6), W.pasir), garis("Euler", tahun, sim.map((p) => p / 1e6), W.tanah)], "Juta jiwa", { xMin: T0, xMax: TA });
      daftar("#ringkas-uji", [["RMSE", f(rmse(asli, sim)) + " jiwa"], ["MAPE", f(mape(asli, sim), 3) + " %"], ["Galat terbesar", f(Math.max(...residu.map(Math.abs))) + " jiwa"]]);
      $("#ket-uji").textContent = "Memakai r, K, dan h dari simulator.";
    } else if (tab === "uji") {
      // latih: hanya data 1960-2013 untuk regresi
      const m = 2013 - T0 + 1, x = asli.slice(0, m);
      const y = x.map((p, i) => { const a = Math.max(i - 1, 0), b = Math.min(i + 1, m - 1); return (x[b] - x[a]) / (b - a) / p; });
      const mx = x.reduce((a, b) => a + b) / m, my = y.reduce((a, b) => a + b) / m;
      const slope = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
      const rl = my - slope * mx, Kl = -rl / slope;
      const p = perTahun(rl, Kl, TA - T0, 1);
      grafik("#c-uji", [titik("Data asli", tahun, asli.map((v) => v / 1e6), W.pasir), garis("Latih 1960-2013", tahun.slice(0, m), p.slice(0, m).map((v) => v / 1e6), W.lumut), garis("Uji 2014-2023", tahun.slice(m - 1), p.slice(m - 1).map((v) => v / 1e6), W.tanah, { borderDash: [6, 4] })], "Juta jiwa", { xMin: 1990, xMax: TA });
      daftar("#ringkas-uji", [["r dari data latih", f(rl, 5)], ["K dari data latih", jt(Kl)], ["MAPE latih", f(mape(x, p.slice(0, m)), 3) + " %"], ["MAPE uji", f(mape(asli.slice(m), p.slice(m)), 3) + " %"], ["Selisih 2023", jt(p.at(-1) - asli.at(-1))]]);
      $("#ket-uji").textContent = "Parameter diperkirakan tanpa melihat data 2014-2023, lalu diuji pada periode tersebut.";
    } else {
      const rata = residu.reduce((a, b) => a + b) / N;
      const dw = residu.slice(1).reduce((s, e, i) => s + (e - residu[i]) ** 2, 0) / residu.reduce((s, e) => s + e * e, 0);
      grafik("#c-uji", [{ type: "bar", label: "Data dikurangi Euler (ribu)", data: tahun.map((t, i) => ({ x: t, y: residu[i] / 1e3 })), backgroundColor: residu.map((e) => (e >= 0 ? W.lumut : W.tanah)), barThickness: 6 }], "Ribu jiwa", { xMin: T0 - 1, xMax: TA + 1 });
      daftar("#ringkas-uji", [["Rata-rata residu", f(rata) + " jiwa"], ["Durbin-Watson", f(dw, 3)]]);
      $("#ket-uji").textContent = "Durbin-Watson jauh di bawah 2 berarti galat satu tahun terbawa ke tahun berikutnya, jadi polanya tidak acak.";
    }
  });

  // ---------- 06 proyeksi ----------
  const jauh = perTahun(r, K, 2070 - T0, h);
  const tj = jauh.map((_, i) => T0 + i);
  const bacaProy = () => {
    const el = $("#i-proy");
    if (!el) return;
    const t = +el.value, p = jauh[t - T0], persen = (100 * p) / K;
    $("#o-proy").textContent = t;
    daftar("#ringkas-proy", [[`Penduduk ${t}`, jt(p)], ["Tambahan sejak 2023", jt(p - jauh[TA - T0])], ["K", jt(K)]]);
    $("#cincin-isi").style.strokeDasharray = `${(Math.min(persen, 100) / 100) * 314} 400`;
    $("#cincin-angka").textContent = f(persen, 1) + "%";
    grafik("#c-proyeksi", [
      titik("Data asli", tahun, asli.map((v) => v / 1e6), W.pasir),
      garis("Simulasi Euler", tj, jauh.map((v) => v / 1e6), W.tanah),
      garis("K", [1990, 2070], [K / 1e6, K / 1e6], W.lumut, { borderDash: [5, 5] }),
      { ...titik("Tahun terpilih", [t], [p / 1e6], W.teks), pointRadius: 7 },
    ], "Juta jiwa", { xMin: 1990, xMax: 2070 });
  };
  if ($("#i-proy")) {
    $("#i-proy").oninput = bacaProy;
    bacaProy();
    $("#garis-waktu").innerHTML = [80, 90, 95, 99].map((persen) => {
      const i = jauh.findIndex((p) => p >= (persen / 100) * K);
      return `<div><b>${i < 0 ? "> 2070" : T0 + i}</b><span>${persen}% dari K</span></div>`;
    }).join("");
  }

  // ---------- 07 tabel ----------
  if ($("#t-iterasi")) {
    const kolom = ["Tahun", "Data asli", "Euler", "Selisih", "Galat (%)"];
    const baris = tahun.map((t, i) => [t, asli[i], Math.round(sim[i]), Math.round(sim[i] - asli[i]), (100 * (sim[i] - asli[i])) / asli[i]]);
    let urut = 0, arah = 1;
    const gambar = () => {
      const tampil = baris.filter((b) => String(b[0]).includes($("#i-cari").value.trim())).sort((a, b) => (a[urut] - b[urut]) * arah);
      $("#t-iterasi").innerHTML = `<thead><tr>${kolom.map((k, i) => `<th data-k="${i}">${k}${i === urut ? (arah > 0 ? " ↑" : " ↓") : ""}</th>`).join("")}</tr></thead><tbody>` +
        tampil.map((b) => `<tr><td>${b[0]}</td><td>${f(b[1])}</td><td>${f(b[2])}</td><td>${f(b[3])}</td><td>${f(b[4], 3)}</td></tr>`).join("") + "</tbody>";
      $("#o-baris").textContent = `${tampil.length} dari ${baris.length} baris`;
      $("#t-iterasi").querySelectorAll("th").forEach((th) => (th.onclick = () => { const k = +th.dataset.k; arah = k === urut ? -arah : 1; urut = k; gambar(); }));
    };
    $("#i-cari").oninput = gambar;
    $("#b-unduh").onclick = () => {
      const csv = ["tahun,data_asli,euler,selisih,galat_persen", ...baris.map((b) => b.join(","))].join("\n");
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "hasil_euler.csv" });
      a.click();
      URL.revokeObjectURL(a.href);
    };
    gambar();
  }

  // ---------- 09 galeri ----------
  const kotak = $("#lightbox");
  if (kotak) {
    root.querySelectorAll(".galeri button").forEach((b) => (b.onclick = () => {
      kotak.querySelector("img").src = b.querySelector("img").src;
      kotak.querySelector("p").textContent = b.dataset.judul;
      kotak.showModal();
    }));
    $("#b-tutup").onclick = () => kotak.close();
  }

  // ---------- navigasi dan animasi muncul ----------
  const muncul = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("tampil")), { threshold: 0.03 });
  root.querySelectorAll(".muncul").forEach((e) => muncul.observe(e));
  pengamat.push(muncul);

  root.querySelectorAll('a[href^="#"]').forEach((a) => (a.onclick = (ev) => {
    ev.preventDefault();
    document.querySelector(a.getAttribute("href"))?.scrollIntoView({ behavior: "smooth" });
  }));
  if ($(".nav")) {
    const aktif = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) root.querySelectorAll(".nav-daftar a").forEach((a) => a.classList.toggle("aktif", a.hash === "#" + e.target.id));
    }), { rootMargin: "-80px 0px -75% 0px" });
    // tunggu bagian bawah selesai dipasang
    const t = setTimeout(() => ["data", "kelayakan", "simulator", "galat", "uji", "proyeksi", "tabel", "metode", "galeri"].forEach((id) => { const e = document.getElementById(id); if (e) aktif.observe(e); }), 800);
    pengamat.push(aktif, { disconnect: () => clearTimeout(t) });
  }

  root._bersih = () => { henti(); pengamat.forEach((o) => o.disconnect()); root.querySelectorAll("canvas").forEach((c) => c._grafik?.destroy()); };
  return root._bersih;
}
