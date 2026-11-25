# Rancangan perbaikan metadata jadwal Departure Recommendation

25 Oktober 2026, Asia/Jakarta. Tindak lanjut diagnosis D6-02 atas laporan pengguna `MISSING_SERVICE_DATE`. **Rancangan untuk ditinjau; belum menjadi migrasi yang diterapkan. Tidak ada perubahan database, backend, layanan jadwal, atau data live.**

**Pembaruan implementasi:** pengguna kemudian meminta jalur occurrence terpisah diimplementasikan. Gunakan [panduan aktivasi occurrence](OCCURRENCE_SETUP.md) dan [laporan implementasi](../sprints/SPRINT_6_OCCURRENCE_REPAIR.md). Draft ALTER enam kolom di bawah adalah alternatif historis, bukan jalur aktivasi implementasi baru; jangan menerapkannya sebagai pengganti migrasi tabel occurrence. Keterangan “belum mengubah backend” di dokumen awal ini merujuk turn rancangan tersebut.

## Penyebab yang sudah diketahui

Pengguna mengirim hasil query nama/tipe kolom `public.ferry_schedules`: `id uuid`, `terminal_id text`, `terminal text`, `terminal_name text`, `destination text`, `vessel_type text`, `departure_time time without time zone`, `cutoff_time time without time zone`, `cargo_capacity_tons double precision`, `created_at timestamp with time zone`. Ini **bukti yang dilaporkan pengguna**, bukan inspeksi database oleh asisten.

Kolom `service_date` memang tidak ada pada hasil itu. Lima metadata lain yang dibutuhkan juga belum ada. Adapter saat ini membaca `ferry_schedules`, memetakan `id` menjadi `schedule_id` dan memberi label sumber `database`; adapter tidak mengubah jam menjadi kejadian bertanggal. Pemeriksaan backend berhenti lebih dahulu pada `MISSING_SERVICE_DATE`. Setelah tanggal saja ditambahkan, pemeriksaan berikutnya akan menemukan zona waktu yang belum diketahui. Ini bukan masalah styling UI.

Referensi kode: [adapter](../../../backend/services/departure_dependencies.py), [validasi dan perhitungan](../../../backend/services/departure_recommendation.py), [kontrak occurrence](../../../backend/schemas/departure_recommendation.py), [kebijakan jadwal](../data/SCHEDULE_POLICY.md).

## Metadata yang diperlukan

| Nama | Representasi kompatibel dengan backend saat ini | Makna dan sumber yang dibutuhkan |
| --- | --- | --- |
| `service_date` | `date`, nullable selama belum terverifikasi | Tanggal keberangkatan kapal setelah dikonversi ke WIB, bukan sekadar tanggal pencarian di formulir |
| `source_timezone` | `text`, nullable | Nama zona IANA yang benar dari sumber jadwal; jangan menetapkan WIB untuk semua sumber |
| `source_departure_at` | `text` berisi ISO 8601 lengkap dengan tanggal dan offset, nullable | Keberangkatan sumber yang benar-benar berlaku untuk tanggal tersebut |
| `source_cutoff_at` | `text` berisi ISO 8601 lengkap dengan tanggal dan offset, nullable | Cutoff tercatat, mendahului keberangkatan sebagai instant absolut; bukan margin buatan |
| `allowed_service_kinds` | `text[]`, nullable | Nilai yang terverifikasi: `cargo` dan/atau `passenger_hand_carry`; kapasitas/vessel type tidak membuktikan izin |
| `verified_at` | `timestamp with time zone`, nullable | Waktu verifikasi sumber yang sebenarnya, bukan `created_at` atau waktu migrasi |

Tidak perlu menambah kolom `schedule_id`, `occurrence_id`, `departure_at`, `cutoff_at`, atau `source` untuk rancangan minimal ini: adapter/core yang ada sudah memetakan atau menurunkannya dari identitas dan metadata yang benar.

### Mengapa timestamp sumber diusulkan sebagai teks ISO pada jalur kompatibilitas ini?

Backend sekarang memeriksa bahwa offset timestamp sumber cocok dengan `source_timezone`. PostgreSQL menyimpan `timestamptz` sebagai instant UTC dan tidak mempertahankan zona/offset asli. Supabase menggunakan UTC sebagai konfigurasi default. Karena itu, serialisasi UTC atas instant yang sama dapat ditolak oleh pemeriksaan sumber jika nama zonanya tetap Asia/Jakarta.

Rancangan ini mempertahankan **representasi sumber asli** sebagai teks ISO, yang tetap divalidasi menjadi aware datetime oleh backend. `verified_at` dapat memakai `timestamptz` karena backend mengonversinya ke Asia/Jakarta tanpa pemeriksaan offset sumber tersebut. Ini adalah pilihan kompatibilitas untuk kode saat ini, bukan rekomendasi umum memakai teks untuk semua waktu. Alternatif desain adalah timestamp bertipe dengan proyeksi/adapter yang membangun representasi zona sumber secara eksplisit; alternatif itu memerlukan perubahan dan pengujian adapter tersendiri. Jangan mengganti timezone global database sebagai jalan pintas.

Sumber: [PostgreSQL Date/Time Types](https://www.postgresql.org/docs/current/datatype-datetime.html), [Supabase database timezones](https://supabase.com/docs/guides/database/postgres/configuration#managing-timezones). Perbedaan perilaku input tersebut juga direproduksi oleh probe sintetis di bawah.

## Pilihan model data sebelum penerapan

1. **Jika satu baris benar-benar satu keberangkatan pada tanggal tertentu:** penambahan metadata nullable pada tabel yang sama merupakan jalur kompatibilitas minimal. Pemilik layanan jadwal perlu mengonfirmasi bahwa arti baris ini sesuai dengan layanan yang sudah ada.
2. **Jika satu baris adalah template jam berulang:** jangan terus mengganti `service_date` pada baris itu untuk mewakili hari berikutnya, dan jangan menggandakan template tanpa meninjau konsumennya. Rancang penyimpanan occurrence bertanggal beserta identitas dan adapter-nya bersama pemilik layanan jadwal. Itu memerlukan ruang lingkup implementasi tersendiri; SQL minimal berikut tidak menyelesaikan model berulang.
3. **Jika belum ada sumber tanggal/izin/cutoff yang terverifikasi:** UI dan aritmetika dapat ditinjau lewat fixture sintetis yang sudah ada. Data tersebut harus tetap diberi label simulasi dan tidak dimasukkan sebagai jadwal nyata. Menambah kolom saja tidak menutup D6-02.

## Draft SQL untuk pilihan 1 saja — belum dijalankan

Blok ini adalah bahan tinjauan pemilik data/layanan, **bukan instruksi menjalankannya pada proyek live**. Konfirmasikan model satu baris/satu occurrence, lingkungan non-production yang disetujui, tipe/constraint/grant aktual dan kompatibilitas konsumen terlebih dahulu. Keluaran nama/tipe kolom saja belum membuktikan keseluruhan struktur, constraint atau hak akses. Larangan menulis data live tetap berlaku.

```sql
ALTER TABLE public.ferry_schedules
  ADD COLUMN service_date date,
  ADD COLUMN source_timezone text,
  ADD COLUMN source_departure_at text,
  ADD COLUMN source_cutoff_at text,
  ADD COLUMN allowed_service_kinds text[],
  ADD COLUMN verified_at timestamp with time zone;
```

Tidak ada default tanggal/waktu, backfill, reset, perubahan jam lama, perubahan RLS atau grant di draft ini. Tidak memakai `IF NOT EXISTS` agar tipe/kolom yang berbeda tidak tersembunyi. Nilai yang belum diketahui tetap NULL dan tetap UNAVAILABLE. Constraints/domain validation di backend tetap berlaku; draft DDL ini **belum diuji pada PostgreSQL** dan belum merupakan migrasi final. Bila nanti disetujui, buat file migrasi melalui `supabase migration new` sesuai workflow proyek; CLI Supabase tidak ditemukan di PATH pada pemeriksaan turn ini, dan tidak diinstal.

## Urutan perbaikan dan pengujian

1. Konfirmasi apakah baris mewakili occurrence bertanggal atau template berulang. Tentukan pemilik serta sumber metadata yang sah; jangan menyimpulkan tanggal operasional dari jam saja.
2. Pemilik layanan meninjau jalur schema/adapter yang sesuai pada lingkungan non-production. Jangan menjalankan `backend/database/schema.sql` atau mengganti perilaku jadwal/Planner yang sudah ada.
3. Setelah perubahan struktur yang ditinjau diterapkan oleh pihak berwenang, isi hanya occurrence yang memiliki sumber lengkap: tanggal, zona, departure/cutoff dengan offset, izin layanan, dan verifikasi. Jangan menyalin tanggal permintaan, memakai `created_at` sebagai verifikasi, menganggap cargo dari kapasitas, atau memberi semua baris waktu verifikasi sekarang.
4. Periksa kembali tipe kolom dan bentuk respons baca-saja. Pastikan timestamp sumber tetap berisi offset yang sesuai dengan zona, dan tanggal layanan sesuai konversi keberangkatan ke WIB. Pastikan layanan lama masih dapat membaca jadwal sesuai kontraknya.
5. Pilih target itu pada UI dengan terminal/destination/service/date yang cocok. Catat reason code aktual. Metadata lengkap masih harus melewati freshness, rute OSRM, kongesti dan konteks koridor; status akhirnya bisa SAFE, RISKY, MISSED, atau alasan UNAVAILABLE lain.
6. Jika ada masalah mapping/backend, laporkan untuk peninjauan ruang lingkup sebelum mengubah kontrak/layanan. D6-02 baru dapat ditutup berdasarkan hasil integrasi sebenarnya, bukan probe berikut.

## Verifikasi offline yang benar-benar dijalankan

Perintah dari root repository:

```sh
.venv/bin/python docs/departure/evidence/sprint-6/probe_metadata_compatibility.py
```

**10 kasus sintetis lulus** memakai `assess_schedule` dan `calculate_departure` yang ada, tanpa database, `.env`, Auth, atau jaringan eksternal. Jam/izin/tanggal/rute semuanya diinjeksi sebagai fixture, bukan sailing nyata. Probe membuktikan:

- Bentuk record jam saja menghasilkan `MISSING_SERVICE_DATE`.
- Hanya menambahkan `service_date` menghasilkan `MISSING_SOURCE_ZONE`.
- Enam metadata lengkap lolos assessment; serialisasi source timestamp UTC dengan label zona Jakarta menghasilkan `INVALID_SOURCE_ZONE`.
- Cutoff/izin/verifikasi yang hilang tetap menghasilkan alasan masing-masing; `created_at` dan kapasitas tidak mengisinya.
- Dengan metadata lengkap dan rute sintetis 30 menit: tiga waktu jalan menghasilkan SAFE/+30, RISKY/+10 dan MISSED/−40 secara terpisah.

[Hasil aktual probe](../evidence/sprint-6/metadata-compatibility.json). Tidak ada SQL yang dieksekusi, perubahan database, penerapan migrasi, backend/auth change, live write atau klaim integrasi berhasil.
