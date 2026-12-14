# Tanya Si Oyen

## Cara menjalankan
1. Install Node.js 20.6 atau lebih baru.
2. Buat API key di https://aistudio.google.com/apikey
3. Salin `.env.example` menjadi `.env`, lalu isi API key kamu.
4. Jalankan `npm start`, buka http://localhost:3000

## Catatan
- Jangan upload file `.env` ke GitHub.
- Kalau model ditolak, tambahkan `GEMINI_MODEL=nama-model` di `.env`.
- Untuk online (misalnya Render): start command `node server.js`, isi GEMINI_API_KEY di Environment.
