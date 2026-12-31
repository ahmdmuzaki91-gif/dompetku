const { initDb } = require('../db');

const MAX_BODY_SIZE = 1024 * 1024; // 1 MB

let initPromise = null;

/**
 * Memastikan database sudah terinisialisasi (aman dipanggil berulang kali di serverless).
 */
async function ensureDbReady() {
  if (!initPromise) {
    initPromise = initDb().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    const rawText = Buffer.isBuffer(req.body) ? req.body.toString('utf-8') : String(req.body);
    if (!rawText.trim()) return Promise.resolve({});
    try {
      return Promise.resolve(JSON.parse(rawText));
    } catch {
      const err = new Error('Format JSON tidak valid.');
      err.statusCode = 400;
      return Promise.reject(err);
    }
  }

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

module.exports = {
  ensureDbReady,
  sendJson,
  readJsonBody,
  validateTransaksiPayload,
};
