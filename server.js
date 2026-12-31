const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  initDb,
  getDatabaseInfo,
  getTransaksiDanRingkasan,
  createTransaksi,
  updateTransaksi,
  deleteTransaksi,
} = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY_SIZE = 1024 * 1024; // 1 MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_SIZE) {
        req.destroy();
        const err = new Error('Ukuran data terlalu besar.');
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('Format JSON tidak valid.');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', reject);
  });
}

function validateTransaksiPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { error: 'Data transaksi wajib berupa objek.' };
  }

  const tipe = String(payload.tipe || '').trim().toLowerCase();
  if (tipe !== 'pemasukan' && tipe !== 'pengeluaran') {
    return { error: 'Tipe transaksi harus "pemasukan" atau "pengeluaran".' };
  }

  const jumlah = Math.round(Number(payload.jumlah));
  if (!Number.isFinite(jumlah) || jumlah <= 0) {
    return { error: 'Nominal harus berupa angka lebih dari 0.' };
  }

  const kategori = String(payload.kategori || '').trim();
  if (!kategori) {
    return { error: 'Kategori wajib dipilih.' };
  }

  const keterangan = String(payload.keterangan || '').trim().slice(0, 200);

  const tanggal = String(payload.tanggal || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
    return { error: 'Format tanggal harus YYYY-MM-DD.' };
  }

  return {
    data: { tipe, jumlah, kategori, keterangan, tanggal },
  };
}

function serveStaticFile(reqPath, res) {
  const safePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(PUBLIC_DIR, safePath);

  // Cegah akses file di luar folder public/
  if (!resolvedPath.startsWith(PUBLIC_DIR + path.sep) && resolvedPath !== path.join(PUBLIC_DIR, 'index.html')) {
    sendJson(res, 403, { error: 'Akses ditolak.' });
    return;
  }

  fs.readFile(resolvedPath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Halaman tidak ditemukan.');
        return;
      }
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Terjadi kesalahan pada server.');
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  try {
    // 1. GET /api/transaksi - Ambil semua transaksi & ringkasan
    if (pathname === '/api/transaksi' && method === 'GET') {
      const bulan = url.searchParams.get('bulan') || '';
      const tipe = url.searchParams.get('tipe') || '';
      const q = url.searchParams.get('q') || '';
      const result = await getTransaksiDanRingkasan({ bulan, tipe, q });
      sendJson(res, 200, result);
      return;
    }

    // 2. POST /api/transaksi - Tambah transaksi baru
    if (pathname === '/api/transaksi' && method === 'POST') {
      const body = await readJsonBody(req);
      const { data, error } = validateTransaksiPayload(body);
      if (error) {
        sendJson(res, 400, { error });
        return;
      }
      const created = await createTransaksi(data);
      sendJson(res, 201, created);
      return;
    }

    // 3. PUT & DELETE /api/transaksi/:id - Edit atau hapus transaksi
    const idMatch = pathname.match(/^\/api\/transaksi\/(\d+)$/);
    if (idMatch) {
      const id = Number(idMatch[1]);

      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const { data, error } = validateTransaksiPayload(body);
        if (error) {
          sendJson(res, 400, { error });
          return;
        }
        const updated = await updateTransaksi(id, data);
        if (!updated) {
          sendJson(res, 404, { error: 'Transaksi tidak ditemukan.' });
          return;
        }
        sendJson(res, 200, updated);
        return;
      }

      if (method === 'DELETE') {
        const deleted = await deleteTransaksi(id);
        if (!deleted) {
          sendJson(res, 404, { error: 'Transaksi tidak ditemukan.' });
          return;
        }
        sendJson(res, 200, { message: 'Transaksi berhasil dihapus.' });
        return;
      }
    }

    // 4. Health check ringan
    if (pathname === '/api/health' && method === 'GET') {
      const dbInfo = getDatabaseInfo();
      sendJson(res, 200, { status: 'ok', database: dbInfo.label, mode: dbInfo.mode });
      return;
    }

    // 5. Jika bukan route API, sajikan file frontend dari folder public/
    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'Endpoint API tidak ditemukan.' });
      return;
    }

    if (method !== 'GET' && method !== 'HEAD') {
      sendJson(res, 405, { error: 'Metode HTTP tidak diizinkan.' });
      return;
    }

    serveStaticFile(pathname, res);
  } catch (err) {
    const status = err.statusCode || 500;
    console.error('Server error:', err.message);
    sendJson(res, status, { error: status === 500 ? 'Terjadi kesalahan server.' : err.message });
  }
});

function getLocalIpAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isIPv4 = net.family === 'IPv4' || net.family === 4;
      if (isIPv4 && !net.internal) {
        ips.push({ name, address: net.address });
      }
    }
  }
  return ips;
}

async function startServer() {
  try {
    await initDb();
    const dbInfo = getDatabaseInfo();

    server.listen(PORT, HOST, () => {
      console.log(`Server Catatan Keuangan berjalan di:`);
      console.log(`  - Komputer ini : http://localhost:${PORT}`);
      const localIps = getLocalIpAddresses();
      if (localIps.length > 0) {
        for (const ip of localIps) {
          console.log(`  - HP (Wi-Fi)   : http://${ip.address}:${PORT} (${ip.name})`);
        }
      }
      console.log(`Database (${dbInfo.label}): ${dbInfo.location}`);
    });
  } catch (err) {
    console.error('Gagal menginisialisasi database:', err.message);
    process.exit(1);
  }
}

startServer();
