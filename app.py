"""TA-09: Simulasi Pertumbuhan Penduduk Thailand (Model Logistik + Metode Euler)."""
import json
from pathlib import Path

import numpy as np
import pandas as pd
import streamlit as st

NAMA = "Selsa Shafana Alfiyani"
NIM = "301240041"
DIR = Path(__file__).parent

st.set_page_config(page_title="Penduduk Thailand 1960-2023", layout="wide")


# ---------- 1. Data dan model ----------
@st.cache_data
def muat_data():
    return pd.read_csv(DIR / "dataset.csv")


def estimasi_parameter(tahun, p):
    """Regresi linier: (1/P) dP/dt = r - (r/K) P."""
    laju = np.gradient(p, tahun) / p
    kemiringan, r = np.polyfit(p, laju, 1)
    return float(r), float(-r / kemiringan)


def euler_logistik(t0, y0, h, durasi, r, K):
    """Metode Euler: P(n+1) = P(n) + h * r * P(n) * (1 - P(n)/K)."""
    n = int(round(durasi / h))
    t = np.zeros(n + 1)
    p = np.zeros(n + 1)
    t[0], p[0] = t0, y0
    for i in range(n):
        p[i + 1] = p[i] + h * r * p[i] * (1 - p[i] / K)
        t[i + 1] = t0 + (i + 1) * h
    return t, p


def mse(asli, prediksi):
    return float(np.mean((asli - prediksi) ** 2))


data = muat_data()
tahun = data["tahun"].to_numpy()
asli = data["penduduk"].to_numpy(dtype=float)

file_model = DIR / "model" / "model_logistik.json"
if file_model.exists():
    model = json.loads(file_model.read_text())
else:  # cadangan jika notebook belum dijalankan
    r_reg, K_reg = estimasi_parameter(tahun, asli)
    model = {"regresi": {"r": r_reg, "K": K_reg}, "terbaik": {"r": r_reg, "K": K_reg}}


# ---------- 2. Tampilan: CSS, HTML, JavaScript ----------
def baca(nama):
    return (DIR / "assets" / nama).read_text(encoding="utf-8")


bagian = dict(
    blok.split(" -->", 1) for blok in baca("index.html").split("<!-- BLOK:")[1:]
)


def isi(nama):
    return bagian[nama].replace("{NAMA}", NAMA).replace("{NIM}", NIM)


st.html(DIR / "assets" / "style.css")
js = baca("vendor/chart.umd.js") + "\n" + baca("script.js")
atas = st.components.v2.component("bagian_atas", html=isi("atas"), js=js, isolate_styles=False)
bawah = st.components.v2.component("bagian_bawah", html=isi("bawah"), js=js, isolate_styles=False)
r_reg, K_reg = estimasi_parameter(tahun, asli)
data_js = {"tahun": tahun.tolist(), "asli": asli.tolist(), "reg": {"r": r_reg, "K": K_reg}}

# bagian atas tidak bergantung pada slider
atas(key="atas", data={**data_js, "r": r_reg, "K": K_reg, "h": 1.0})


# ---------- 3. Kontrol ----------
def pakai(jenis):
    st.session_state.r = round(model[jenis]["r"], 5)
    st.session_state.K = round(model[jenis]["K"] / 1e6, 3)
    st.session_state.h = 1.0


if "r" not in st.session_state:
    pakai("regresi")

kiri, kanan = st.columns([1, 2.4], gap="large")

with kiri:
    r = st.slider("Laju pertumbuhan r (per tahun)", 0.01, 0.10, step=0.00001,
                  format="%.5f", key="r")
    K_juta = st.slider("Daya tampung K (juta jiwa)", 72.0, 100.0, step=0.001, format="%.3f", key="K")
    h = st.select_slider("Ukuran langkah h (tahun)", [0.1, 0.25, 0.5, 1.0], key="h")
    akhir = st.slider("Simulasikan sampai tahun", 2023, 2070, 2040)
    st.button("Pakai hasil regresi", on_click=pakai, args=("regresi",), width="stretch")
    st.button("Pakai parameter paling pas", on_click=pakai, args=("terbaik",),
              width="stretch")

K = K_juta * 1e6
t_sim, p_sim = euler_logistik(tahun[0], asli[0], h, akhir - tahun[0], r, K)
semua = p_sim[:: int(round(1 / h))]  # ambil nilai tepat di tiap tahun
tahun_sim = np.arange(tahun[0], akhir + 1)
prediksi = semua[: len(tahun)]  # 1960-2023, dipakai untuk MSE
nilai_mse = mse(asli, prediksi)

with kanan:
    # grafik garis wajib dari modul: data asli dan simulasi Euler
    grafik = pd.DataFrame(
        {"Data asli": pd.Series(asli / 1e6, index=tahun),
         "Simulasi Euler": pd.Series(semua / 1e6, index=tahun_sim)}
    )
    grafik.index = pd.to_datetime(grafik.index.astype(str), format="%Y")  # sumbu tahun
    st.line_chart(grafik, color=["#D5C298", "#C27C50"], height=430,
                  x_label="Tahun", y_label="Penduduk (juta)")

a, b, c, d = st.columns(4)
a.metric("MSE (jiwa kuadrat)", f"{nilai_mse:,.0f}")
b.metric("RMSE (jiwa)", f"{np.sqrt(nilai_mse):,.0f}")
c.metric("Prediksi 2023", f"{prediksi[-1] / 1e6:.2f} juta",
         f"{(prediksi[-1] - asli[-1]) / 1e6:+.2f} juta dari data", delta_color="off")
d.metric(f"Prediksi {akhir}", f"{semua[-1] / 1e6:.2f} juta")

# ---------- 4. Analisis interaktif (HTML + JavaScript) ----------
bawah(key="bawah", data={**data_js, "r": r, "K": K, "h": h})
st.html(isi("cerita"))
st.html(isi("kaki"))
