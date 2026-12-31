const { updateTransaksi, deleteTransaksi } = require('../../db');
const {
  ensureDbReady,
  sendJson,
  readJsonBody,
  validateTransaksiPayload,
} = require('../../lib/http');

function extractId(req) {
  if (req.query && req.query.id !== undefined) {
    const parsed = Number(Array.isArray(req.query.id) ? req.query.id[0] : req.query.id);
    if (Number.isInteger(parsed) && parsed > 0) return parsed;
  }
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const match = url.pathname.match(/\/api\/transaksi\/(\d+)$/);
  return match ? Number(match[1]) : null;
}

module.exports = async function handler(req, res) {
  const method = req.method || 'GET';
  const id = extractId(req);

  if (!id) {
    sendJson(res, 400, { error: 'ID transaksi tidak valid.' });
    return;
  }

  try {
    await ensureDbReady();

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

    sendJson(res, 405, { error: 'Metode HTTP tidak diizinkan.' });
  } catch (err) {
    const status = err.statusCode || 500;
    console.error('API /api/transaksi/[id] error:', err.message);
    sendJson(res, status, { error: err.message || 'Terjadi kesalahan server.' });
  }
};
