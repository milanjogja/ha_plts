# Tablet PLTS Card — dashboard Home Assistant untuk tablet keluarga

Kartu dashboard satu layar (1280×800, landscape) untuk rumah dengan **PLTS off-grid**.
Dibuat supaya **orang rumah yang awam** langsung paham: aman atau tidak, listrik dari mana, dan alat apa yang boleh dipakai.

**Isi layar:**
- Jam, tanggal, dan cuaca (BMKG, dengan cadangan met.no).
- Banner status: *Aman*, *Baterai menipis*, *Pakai PLN*, plus pesan COS opsional.
- Aliran listrik beranimasi: Matahari → Inverter → Rumah, dan Baterai ↔ Inverter.
- Tegangan dan suhu inverter.
- Gauge pemakaian rumah: Ringan, Sedang, Berat.
- Dua pack baterai: SOC, sel tertinggi/terendah, keseimbangan, dan suhu.
- Energi hari ini: dari matahari, dipakai rumah, dan baterai isi/pakai.
- Saran pemakaian otomatis, misalnya "waktu bagus untuk mesin cuci".
- Tombol kontrol alat rumah, dan tombol pompa 10 menit (opsional).

![Tampilan di tablet 8 inci](docs/screenshot.jpg)

*Foto layar tablet 8" (1280×800), malam hari saat listrik dari baterai.*

Bahasa tampilan: Indonesia. Tanpa library tambahan dan tanpa HACS. Cukup satu file JavaScript.

## Isi folder

| File | Fungsi |
|---|---|
| `tablet-plts-card.js` | Kartu custom (wajib) |
| `dashboard.yaml` | Contoh dashboard + semua opsi |
| `packages/bmkg_cuaca.yaml` | Cuaca BMKG tanpa integrasi pihak ketiga (opsional) |
| `packages/status_plts_rumah.yaml` | Status COS untuk rumah + pengumuman suara di tablet (opsional) |

## Cara pasang

1. Salin `tablet-plts-card.js` ke `/config/www/`. Pakai add-on *File editor* atau *Samba*.
2. **Settings → Dashboards → ⋮ → Resources → Add resource**:
   - URL: `/local/tablet-plts-card.js?v=1`
   - Tipe: **JavaScript module**
   - Kalau file diperbarui, naikkan `?v=` supaya tablet tidak memakai cache lama.
3. **Settings → Dashboards → Add dashboard**, buka dashboard-nya, lalu **⋮ → Edit → Raw configuration editor**. Tempel isi `dashboard.yaml`.
4. **Ganti semua entity** di bagian `entities:` dan `kontrol:` dengan entity milik Anda (lihat tabel di bawah).
5. Di tablet, buka dashboard lewat aplikasi HA Companion. Opsional: mode kiosk, layar selalu menyala.

### Package (opsional)
Aktifkan packages di `configuration.yaml`:
```yaml
homeassistant:
  packages: !include_dir_named packages
```
Lalu salin file dari folder `packages/` ke `/config/packages/`, cek konfigurasi, dan restart.

- **`bmkg_cuaca.yaml`**: ganti `KODE_ADM4` dengan kode desa/kelurahan Anda. Hasilnya `weather.cuaca_bmkg`.
- **`status_plts_rumah.yaml`**: ganti `sensor.plts_soc_rata_rata`, `switch.mcb_plts`, dan `notify.mobile_app_TABLET`.
  - Otomasi yang mematikan MCB saat baterai rendah, lalu menyalakan `input_boolean.mcb_mati_baterai_rendah`, dibuat sendiri sesuai sistem Anda.

## Daftar entity (`entities:`)

| Kunci | Isi | Satuan |
|---|---|---|
| `bat` | Daya baterai (**+ mengisi / − dipakai**) | W |
| `rumah` | Daya beban rumah | W |
| `soc` | SOC rata-rata | % |
| `soc1`, `soc2` | SOC pack 1 / 2 | % |
| `max1/min1`, `max2/min2` | Tegangan sel tertinggi / terendah | V |
| `d1`, `d2` | Selisih sel (≤ 30 mV dianggap seimbang) | mV |
| `t1`, `t2` | Suhu pack | °C |
| `invV`, `invT` | Tegangan output dan suhu inverter | V, °C |
| `mcbPlts` | Saklar/MCB PLTS (off = dianggap "Pakai PLN") | — |
| `plnW` | Daya PLN (opsional) | W |
| `pvHari`, `rumahHari`, `casHari`, `buangHari` | Energi hari ini | kWh |
| `sisa` | Teks perkiraan waktu baterai berisi "±N j" (opsional) | — |
| `cuaca`, `cuacaMet` | Entity cuaca utama / cadangan | — |
| `statusRumah` | Sensor dari `status_plts_rumah.yaml` (opsional) | — |
| `pompa`, `timer` | Saklar pompa + timer (opsional; kosong = tombol disembunyikan) | — |
| `rumahCloud`, `invVCloud`, `mcbPltsCloud` | Entity cadangan kalau entity utama tidak tersedia (opsional) | — |

**Daya matahari** dihitung dari neraca: `PV = rumah + rugi inverter + daya baterai`. Karena itu tidak butuh sensor PV, dan aliran di layar selalu cocok. Atur rugi inverter di `opsi:`.

**Ikon tombol** `kontrol`: `fan`, `bulb`, `cup`, `drop`, `plug`, `home`, `bat`, `sun`.

## Catatan
- Ukuran desain 1280×800. Di layar lain, kartu diskalakan otomatis.
- Data cuaca berasal dari **BMKG** (data terbuka). Mohon cantumkan sumbernya kalau ditampilkan ulang.
- Lisensi MIT. Silakan dipakai dan dimodifikasi.
