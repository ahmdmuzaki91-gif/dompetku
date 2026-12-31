const { getTransaksiDanRingkasan, createTransaksi } = require('../db');
const {
  ensureDbReady,
  sendJson,
  readJsonBody,
  validateTransaksiPayload,
} = require('../lib/http');

module.exports = async function handler(req, res) {
  const method = req.method || 'GET';

  try {
    await ensureDbReady();

    if (method === 'GET') {
      const url = new URL(req.url || '/api/transaksi', `http://${req.headers.host || 'localhost'}`);
      const bulan = (req.query && req.query.bulan) || url.searchParams.get('bulan') || '';
      const tipe = (req.query && req.query.tipe) || url.searchParams.get('tipe') || '';
      const q = (req.query && req.query.q) || url.searchParams.get('q') || '';
      const result = await getTransaksiDanRingkasan({ bulan, tipe, q });
      sendJson(res, 200, result);
      return;
    }

    if (method === 'POST') {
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

    sendJson(res, 405, { error: 'Metode HTTP tidak diizinkan.' });
  } catch (err) {
    const status = err.statusCode || 500;
    console.error('API /api/transaksi error:', err.message);
    sendJson(res, status, { error: err.message || 'Terjadi kesalahan server.' });
  }
};
