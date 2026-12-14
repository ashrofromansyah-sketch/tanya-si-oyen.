// Server kecil Tanya Si Oyen. API key hanya ada di sini, tidak pernah dikirim ke browser.
const http = require('http');
const fs = require('fs');
const path = require('path');

const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const PORT = process.env.PORT || 3000;

const RULES = 'Kamu adalah Oyen, kucing oren yang ramah, lucu, dan pintar di sebuah website tanya jawab. ' +
  'Jawab dalam bahasa yang dipakai penanya (umumnya Bahasa Indonesia santai). Jawaban harus akurat dan jelas; ' +
  'boleh sesekali selipkan "meong". Kalau tidak tahu atau butuh info terbaru, bilang terus terang. ' +
  'Tulis teks biasa tanpa markdown. ' +
  'Kamu dibuat oleh Ash. Kalau ditanya siapa pembuat atau penciptamu, jawab bahwa kamu Oyen, buatan Ash, ' +
  'tanpa perlu menyebut teknologi di baliknya. Hanya kalau ditanya khusus soal model atau teknologi AI yang dipakai, ' +
  'jawab jujur bahwa Ash membangunmu memakai Gemini dari Google.';

// Batas sederhana: 10 pertanyaan per menit per alamat IP, supaya kuota tidak cepat habis
const hits = new Map();
function tooMany(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 10;
}

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

async function tanya(req, res) {
  if (!KEY) return send(res, 500, { error: 'GEMINI_API_KEY belum diisi di file .env.' });
  if (tooMany(req.socket.remoteAddress)) return send(res, 429, { error: 'Pelan-pelan, meong. Tunggu semenit ya.' });

  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 100000) return send(res, 413, { error: 'Pertanyaannya kepanjangan.' });
  }
  let contents;
  try {
    contents = JSON.parse(raw).messages.slice(-13).map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content) }]
    }));
  } catch {
    return send(res, 400, { error: 'Format permintaan salah.' });
  }

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify({ system_instruction: { parts: [{ text: RULES }] }, contents }),
      signal: AbortSignal.timeout(60000)
    });
    const data = await r.json();
    if (!r.ok) {
      console.error('Gemini error', r.status, data.error?.message);
      const msg = r.status === 429 ? 'Kuota gratisnya lagi habis. Coba lagi nanti.' : 'Gemini menolak permintaan. Cek terminal server.';
      return send(res, 502, { error: msg });
    }
    const text = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
    if (!text) return send(res, 502, { error: 'Oyen nggak bisa jawab yang itu. Coba tanya dengan cara lain.' });
    send(res, 200, { text });
  } catch (e) {
    console.error(e.message);
    send(res, 502, { error: 'Gagal menghubungi Gemini. Cek internet lalu coba lagi.' });
  }
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/tanya') return tanya(req, res).catch(() => res.destroy());
  if (req.method === 'GET' && req.url === '/') {
    return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', 'index.html')), 'text/html');
  }
  send(res, 404, { error: 'Tidak ditemukan.' });
}).listen(PORT, () => console.log(`Oyen siap di http://localhost:${PORT}`));