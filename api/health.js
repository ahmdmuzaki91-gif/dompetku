const { getDatabaseInfo } = require('../db');
const { sendJson } = require('../lib/http');

module.exports = function handler(req, res) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Metode HTTP tidak diizinkan.' });
    return;
  }

  const dbInfo = getDatabaseInfo();
  sendJson(res, 200, {
    status: 'ok',
    database: dbInfo.label,
    mode: dbInfo.mode,
  });
};
