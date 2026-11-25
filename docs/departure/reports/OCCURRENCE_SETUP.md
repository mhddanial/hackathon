# Aktivasi perbaikan jadwal bertanggal

18 November 2026, Asia/Jakarta. Setelah persetujuan pengguna, migrasi berhasil diterapkan ke proyek Supabase `hackathon` (`rrkafcbuhnnwnduvwluq`). Sebanyak 40 occurrence dummy untuk 18–19 November 2026 telah diisi dari 20 jadwal induk. Aktivasi backend serta pengujian signed-in masih menunggu.

## Data dummy untuk pengujian

- Script `backend/database/seed_departure_dummy_occurrences.sql` diterapkan atas permintaan pengguna. Setiap tanggal 18 dan 19 November 2026 memiliki 20 baris; query remote mengonfirmasi seluruh jam departure/cutoff sama dengan jadwal induk.
- Tanggal operasi dan zona `Asia/Jakarta` merupakan asumsi simulasi. Jenis kapal `Cargo Vessel / Intermodal` dipetakan ke `cargo`, sedangkan `Fast Ferry (Passenger/Hand-Carry)` ke `passenger_hand_carry` khusus untuk dummy.
- Seluruh baris ditandai `DUMMY:` pada `verification_source`. Backend meneruskan penanda ini menjadi sumber `synthetic_fixture` agar komponen hasil menampilkan label simulasi, termasuk pada alternatif.
- `verified_at` menyimpan waktu pembuatan dummy. Ini bukan verifikasi jadwal kapal aktual. Batas freshness tetap berlaku, sehingga data dapat menjadi `STALE_SCHEDULE` setelah 1440 menit sesuai default konfigurasi.
- Pengulangan script memakai `ON CONFLICT DO NOTHING`, sehingga tidak memperbarui occurrence yang sudah ada atau waktu pembuatannya.
- Pengujian occurrence dan endpoint lokal lulus 106 kasus dengan jaringan diblokir dan dotenv dinonaktifkan, termasuk sumber dummy pada target eksplisit/otomatis dan sumber database pada record biasa. Belum ada pengujian browser signed-in dengan database ini.
- Gunakan tanggal pengujian di atas dan aktifkan `DEPARTURE_SCHEDULE_MODE=occurrences` sesuai bagian 3. Contoh target `f9f45d5c-a541-44bc-bb89-150eb82931e2` memerlukan terminal `batam_center`, tujuan `Tanah Merah Singapore`, dan layanan `passenger_hand_carry`.

## Hasil penerapan aktual

- Migrasi remote tercatat sebagai `20261117185906_departure_schedule_occurrences`. File sumber lokal tetap `20261025072150_departure_schedule_occurrences.sql`; keduanya mewakili SQL yang sama. Jangan menerapkan ulang file lokal hanya karena timestamp berbeda.
- Query setelah penerapan mengonfirmasi delapan kolom, primary key `(schedule_id, service_date)`, foreign key ke jadwal induk, constraint, dan policy SELECT.
- RLS aktif. Role `authenticated` memiliki SELECT dan tidak memiliki INSERT. Role `anon` tidak memiliki SELECT.
- Setelah penerapan terdapat 20 jadwal induk dan 0 occurrence. Migrasi tidak mengisi data jadwal.
- Pemeriksaan security advisor mengembalikan satu warning konfigurasi Auth `auth_leaked_password_protection`; tidak ada temuan tabel baru.
- Pengujian lokal sebelum penerapan lulus 25 kasus occurrence dengan jaringan diblokir dan dotenv dinonaktifkan. Hasil ini terpisah dari verifikasi schema remote dan belum membuktikan alur browser signed-in.

Langkah berikutnya adalah pengisian metadata bersumber yang dijelaskan pada bagian 2, aktivasi mode pada bagian 3, dan pengujian pada bagian 4. Bagian 1 dipertahankan sebagai prosedur untuk lingkungan lain; penerapan pada proyek di atas sudah selesai.

## Apa yang berubah

`ferry_schedules` tetap menjadi katalog/identitas jadwal lama. Tabel baru `departure_schedule_occurrences` menyimpan metadata untuk pasangan **UUID jadwal + tanggal layanan**. Satu template dapat memiliki banyak tanggal tanpa mengganti jam atau makna baris lama. Departure mengambil terminal/destination dari jadwal induk dan enam metadata bertanggal dari tabel baru; metadata tidak boleh mengganti identitas atau terminal/destination induk.

Mode baru sengaja diaktifkan secara eksplisit melalui `DEPARTURE_SCHEDULE_MODE=occurrences`. Default `legacy` mempertahankan jalur lama untuk kompatibilitas/rollback. Mengubah kode saja tidak mengaktifkan mode baru dan tidak membuat sebuah sailing benar-benar beroperasi pada tanggal tertentu.

## 1. Tinjau dan terapkan migrasi pada lingkungan uji yang disetujui

File yang dihasilkan melalui Supabase CLI:

[20261025072150_departure_schedule_occurrences.sql](../../../supabase/migrations/20261025072150_departure_schedule_occurrences.sql)

Pemilik proyek meninjau file ini sebelum penerapan. File hanya membuat tabel/index/policy baru dalam transaksi; tidak menambah kolom, mengubah jam, atau mengisi jadwal lama. Pastikan `public.ferry_schedules.id` bertipe UUID dan memiliki primary/unique key, serta role `authenticated` dapat membaca jadwal induk yang dimaksud. Hasil nama/tipe kolom yang dikirim sebelumnya belum membuktikan constraint dan policy aktual.

Setelah persetujuan lingkungan/schema, pemilik dapat menggunakan **SQL Editor** untuk menerapkan **file tunggal tersebut**, bukan `backend/database/schema.sql` atau seluruh `db push`. Proyek memiliki migration history lama yang tidak lengkap di checkout, jadi jangan reset atau memperbaiki history secara spekulatif. Catat penerapan dengan workflow proyek yang sudah ada.

Jika ada objek dengan nama sama atau perbedaan tipe/constraint, hentikan dan cocokkan schema terlebih dahulu; migrasi tidak menyamarkan perbedaan dengan `IF NOT EXISTS`. Pengujian lokal sudah menggunakan PostgreSQL 18.6/PGlite; actual Supabase/versi/policy target tetap perlu diverifikasi oleh operator.

## 2. Isi occurrence yang memang memiliki sumber terverifikasi

Gunakan existing `id` dari `ferry_schedules` sebagai `schedule_id`; jangan membuat UUID pengganti untuk target yang sama. Isi satu baris untuk setiap tanggal operasi yang benar-benar didukung sumber.

| Kolom | Isi yang diperlukan |
| --- | --- |
| `schedule_id` | UUID jadwal induk yang sudah ada dan sesuai terminal/destination |
| `service_date` | Tanggal keberangkatan kapal setelah konversi ke WIB, format `YYYY-MM-DD` |
| `source_timezone` | Zona IANA dari sumber, misalnya `Asia/Jakarta` hanya bila sumber memang WIB |
| `source_departure_at` | Tanggal/jam sumber lengkap dengan detik dan offset, bentuk `YYYY-MM-DDTHH:MM:SS+HH:MM` |
| `source_cutoff_at` | Cutoff tercatat lengkap dengan tanggal/offset; harus sebelum departure sebagai instant absolut |
| `allowed_service_kinds` | Array izin yang terverifikasi: `cargo` dan/atau `passenger_hand_carry` |
| `verified_at` | Waktu verifikasi sumber yang sesungguhnya, aware timestamp; bukan waktu creation/import |
| `verification_source` | Referensi dokumen/URL sumber untuk audit; opsional bagi parser, disarankan diisi oleh pemilik data |

Kolom source timestamp menggunakan teks ISO untuk mempertahankan offset asli yang dicek backend; database tidak menebak zona atau recurrence. `verified_at` memakai `timestamptz` dan dikonversi backend ke WIB. Nilai yang belum diketahui dapat tetap NULL, tetapi hasil yang memerlukannya tetap UNAVAILABLE. Jangan mengisi tanggal permintaan, `now()` sebagai verifikasi, cargo berdasarkan kapasitas, atau metadata fixture seolah-olah merupakan data nyata.

RLS memberi `authenticated` akses **SELECT saja**, hanya untuk metadata yang jadwal induknya terlihat melalui hak akses/RLS induk. `anon` tidak dapat membaca tabel baru. Pengisian metadata merupakan pekerjaan pemilik/operator data yang berwenang, bukan browser pengguna biasa. Tidak perlu dan tidak boleh menaruh secret/service-role key di frontend.

## 3. Aktifkan mode baru dan restart backend

Pada terminal backend yang dikelola pengguna, hentikan proses lama dengan Ctrl+C, lalu dari direktori `backend/` jalankan:

```sh
DEPARTURE_SCHEDULE_MODE=occurrences .venv/bin/python -m uvicorn main:app --reload --port 8080
```

Perintah ini untuk dijalankan operator sendiri; asisten tidak membuka atau memuat file environment pengguna. Nama mode divalidasi saat startup. `legacy` dan `occurrences` adalah satu-satunya nilai valid; typo tidak diam-diam memilih mode lain. Tidak ada parameter browser yang dapat mengganti sumber metadata ini.

Jika tabel baru belum tersedia, endpoint mengembalikan HTTP 503 `OCCURRENCE_STORAGE_UNAVAILABLE`; UI memberi pesan bahwa setup data bertanggal belum selesai. Ini berbeda dari UNAVAILABLE pada respons HTTP 200 ketika record yang dibutuhkan belum lengkap.

## 4. Coba target yang sesuai

1. Buka `/departure` dengan akun uji yang sudah ada.
2. Pilih origin yang didukung, terminal/destination/service yang sesuai jadwal induk, dan tanggal layanan yang sama dengan occurrence.
3. Isi tanggal/waktu jalan dalam WIB; tanggal layanan boleh tanggal jalan atau hari berikutnya.
4. Pilih UUID jadwal induk sebagai target, lalu Calculate recommendation. Automatic selection juga didukung dalam batas 100 template yang ada.
5. Catat hasil aktual: reason code, ETA, cutoff, signed buffer, sumber, dan keterbatasan. Jangan menargetkan SAFE sebagai satu-satunya tanda berhasil; RISKY/MISSED/UNAVAILABLE yang benar juga merupakan perilaku valid.

Katalog target saat ini tetap memakai `/schedules` lama, sehingga preview dapat menulis `Date unverified`. Itu adalah keterbatasan katalog template; evaluasi setelah Calculate menggunakan occurrence sesuai tanggal dalam mode baru. Layanan `/schedules` milik tim tidak diubah oleh perbaikan ini.

Jika muncul `MISSING_SERVICE_DATE` dengan warning `MISSING_DATED_OCCURRENCE`, tidak ada record occurrence yang cocok dengan UUID/tanggal permintaan. Data untuk tanggal lain tidak dipinjam. Jika muncul alasan zona/cutoff/service/freshness, perbaiki metadata dari sumbernya. Metadata lengkap masih harus melewati OSRM/kongesti/konteks koridor; fallback tidak membuat keputusan SAFE. Dataset/source availability dan freshness tetap menentukan hasil.

## 5. Verifikasi dan rollback aplikasi

Lanjutkan [checklist manual D6-02](D6_02_MANUAL_CHECKLIST.md) pada scope uji yang disetujui. Hasil ASGI/PGlite di [laporan implementasi](../sprints/SPRINT_6_OCCURRENCE_REPAIR.md) adalah simulasi terisolasi, bukan pengganti pengujian Supabase nyata.

Jika perlu mengembalikan perilaku aplikasi sementara, restart backend dengan `DEPARTURE_SCHEDULE_MODE=legacy`. Tabel/metadata baru dapat tetap disimpan; jangan menghapus data atau mereset schema. Mode legacy pada jadwal jam-saja memang tetap dapat menghasilkan MISSING_SERVICE_DATE. Jangan menyebut rollback itu sebagai solusi metadata.
