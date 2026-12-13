# Simulasi Pertumbuhan Penduduk Thailand (1960-2023)

Tugas Akhir TA-09, mata kuliah Pemodelan dan Simulasi.
Selsa Shafana Alfiyani, 301240041, Teknik Informatika, Universitas Bale Bandung.

Proyek ini memodelkan pertumbuhan penduduk Thailand dengan **model logistik**, diselesaikan memakai **metode Euler** yang ditulis sendiri (tanpa library solver persamaan diferensial), lalu dibandingkan dengan data asli lewat aplikasi Streamlit.

## 1. Latar belakang

Penduduk Thailand naik dari 26,6 juta (1960) menjadi 71,8 juta (2023). Kenaikannya cepat di awal, lalu makin melandai. Karena pertumbuhannya melambat, model eksponensial kurang cocok. Model logistik dipakai karena punya batas atas (daya tampung).

## 2. Dataset

- Sumber: https://www.kaggle.com/datasets/fredericksalazar/population-world-since-1960-to-2021 (data World Bank)
- File asli: `data_population_world.csv`, berisi banyak negara dengan satu kolom per tahun.
- `dataset.csv`: hasil saringan `country_code = THA`, diubah menjadi dua kolom.

| Kolom | Arti |
|---|---|
| tahun | 1960 sampai 2023 |
| penduduk | jumlah penduduk (jiwa) |

Jumlahnya 64 baris dan tidak ada nilai kosong.

## 3. Model matematika

    dP/dt = r P (1 - P/K)

| Simbol | Arti |
|---|---|
| P | jumlah penduduk (variabel state) |
| t | waktu (tahun) |
| r | laju pertumbuhan |
| K | daya tampung |

Kondisi awal: P(1960) = 26.596.584.

### Metode Euler

    P(n+1) = P(n) + h * r * P(n) * (1 - P(n)/K)

Contoh langkah pertama (r = 0,05078, K = 77.976.000, h = 1):

    kemiringan = 0,05078 x 26.596.584 x (1 - 26.596.584/77.976.000) = 889.911
    P(1961)    = 26.596.584 + 1 x 889.911 = 27.486.495
    Data asli 1961 = 27.399.963

### Estimasi r dan K

Persamaan logistik bisa ditulis `(1/P) dP/dt = r - (r/K) P`, yaitu garis lurus terhadap P. Laju relatif dihitung dari data, lalu diregresi linier. Titik potongnya r, dan K = -r / kemiringan.

### Ukuran kesalahan

    MSE = rata-rata (data asli - hasil Euler)^2

Satuan MSE adalah jiwa kuadrat sehingga angkanya sangat besar. RMSE (akar MSE) lebih mudah dibaca karena satuannya jiwa.

## 4. Hasil

| Parameter (h = 1) | r | K | MSE | RMSE |
|---|---|---|---|---|
| Regresi | 0,05078 | 77,98 juta | sekitar 1,49 x 10^11 | sekitar 386 ribu |
| Paling pas | 0,05130 | 78,10 juta | sekitar 8,44 x 10^10 | sekitar 291 ribu |

- "Paling pas" dicari dengan mencoba kombinasi r (0,040 sampai 0,065) dan K (73 sampai 90 juta), lalu dipilih MSE terkecil.
- MSE regresi di web sedikit berbeda dari notebook karena r dan K di slider dibulatkan.
- Mengecilkan h pada parameter regresi justru menaikkan MSE sedikit. Ini bukan berarti Euler jadi kurang akurat: h kecil lebih dekat ke solusi model, tetapi r dan K hasil regresi memang belum paling cocok dengan data.

## 5. Struktur folder

    ta09-penduduk-thailand/
    ├── app.py                  aplikasi Streamlit
    ├── data_population_world.csv   data asli dari Kaggle
    ├── dataset.csv             data Thailand
    ├── requirements.txt        daftar library
    ├── README.md
    ├── .gitignore
    ├── .streamlit/config.toml  warna tema dan akses folder static
    ├── assets/
    │   ├── index.html          teks header, penjelasan, bagian interaktif
    │   ├── style.css           tampilan
    │   ├── script.js           grafik dan interaksi
    │   └── vendor/chart.umd.js pustaka Chart.js
    ├── static/img/             foto
    ├── model/model_logistik.json   r dan K, dibuat oleh notebook
    └── notebook/
        ├── TA09_ModSim_301240041_Selsa.ipynb
        └── TA09_ModSim_301240041_Selsa_colab.ipynb

## 6. Cara menjalankan di VSCode

Siapkan Python 3.10 atau lebih baru, VSCode, serta ekstensi Python dan Jupyter. Buka folder proyek, lalu buka Terminal.

    python -m venv venv
    venv\Scripts\activate
    pip install -r requirements.txt
    streamlit run app.py

Di macOS/Linux, aktivasi memakai `source venv/bin/activate`. Aplikasi terbuka di http://localhost:8501. Hentikan dengan Ctrl + C.

Jika PowerShell menolak aktivasi venv, jalankan sekali:

    Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

## 7. Notebook

**VSCode:** buka `notebook/TA09_ModSim_301240041_Selsa.ipynb`, pilih kernel `venv`, klik **Run All**. File `model/model_logistik.json` dibuat ulang otomatis.

**Colab:** unggah `TA09_ModSim_301240041_Selsa_colab.ipynb` ke Google Colab, pilih **Run all**, lalu pilih `data_population_world.csv` saat diminta. File model akan terunduh.

Isi notebook: memuat data Kaggle, menyaring Thailand, estimasi parameter, fungsi Euler, pencarian parameter terbaik, grafik, MSE, analisis error, pengaruh h, penyimpanan model, dan prediksi sampai 2050. streamlit run app.py

## 8. Fitur aplikasi

- Navigasi tetap di atas, penanda bagian aktif, dan animasi saat digulir
- 01 Data historis: tiga tampilan dan rentang tahun
- 02 Kelayakan: grafik regresi laju terhadap penduduk
- 03 Simulator: slider r, K, h, tahun akhir, grafik `st.line_chart`, MSE real-time, animasi, enam langkah pertama
- 04 Galat Euler terhadap solusi analitik untuk beberapa h
- 05 Uji model: kecocokan, latih 1960-2013 lalu uji 2014-2023, dan residu
- 06 Proyeksi sampai 2070 dan kapan mencapai persentase tertentu dari K
- 07 Tabel iterasi yang bisa dicari, diurutkan, dan diunduh
- 08 Metode dan keterbatasan
- 09 Galeri grafik dari notebook VSCode

Grafik tambahan memakai Chart.js (lisensi MIT) yang disimpan di `assets/vendor/`.

## 9. Foto

Taruh `bangkok.jpg`, `pasar.jpg`, dan `keluarga.jpg` di `static/img/`. Ambil dari Unsplash, Pexels, atau Wikimedia Commons, lalu tulis nama fotografernya di `assets/index.html`. Tanpa foto, aplikasi tetap jalan dan menampilkan warna polos.

## 10. Upload ke GitHub

Buat repository kosong di GitHub, lalu:

    git init
    git add .
    git commit -m "TA-09 simulasi penduduk Thailand"
    git branch -M main
    git remote add origin https://github.com/USERNAME/ta09-penduduk-thailand.git
    git push -u origin main

Folder `venv/` otomatis tidak ikut karena ada di `.gitignore`.

## 11. Urutan video demo (3-5 menit, layar dan wajah)

1. Perkenalan nama, NIM, dan judul (20 detik)
2. Dataset dan persamaan logistik (60 detik)
3. Fungsi `euler_logistik` di `app.py` (60 detik)
4. Geser r, K, h, tunjukkan perubahan grafik dan MSE (60 detik)
5. Tekan "Pakai parameter paling pas" dan simpulkan (40 detik)

## 12. Keterbatasan

- r dan K dianggap tetap selama 63 tahun, padahal kelahiran, kematian, dan migrasi berubah-ubah.
- Parameter dicocokkan dan dinilai dengan data yang sama, jadi MSE ini mengukur kecocokan, bukan kemampuan meramal.
- K adalah hasil perkiraan model, bukan batas penduduk yang resmi.
