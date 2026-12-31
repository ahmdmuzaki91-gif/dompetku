const fs = require('node:fs');
const path = require('node:path');

// Jika TURSO_DATABASE_URL diisi, gunakan Turso (SQLite Cloud gratis).
// Jika kosong, gunakan file SQLite lokal (database/keuangan.db).
const RAW_TURSO_URL = (process.env.TURSO_DATABASE_URL || '').trim();
const TURSO_AUTH_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim();
const USE_TURSO = Boolean(RAW_TURSO_URL);

const DB_DIR = path.join(__dirname, 'database');
const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(DB_DIR, 'keuangan.db');

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS transaksi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipe TEXT NOT NULL CHECK (tipe IN ('pemasukan', 'pengeluaran')),
    jumlah INTEGER NOT NULL CHECK (jumlah > 0),
    kategori TEXT NOT NULL,
    keterangan TEXT NOT NULL DEFAULT '',
    tanggal TEXT NOT NULL,
    dibuat_pada TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  )
`;

let localDb = null;

function getTursoPipelineUrl() {
  let baseUrl = RAW_TURSO_URL;
  if (baseUrl.startsWith('libsql://')) {
    baseUrl = 'https://' + baseUrl.slice('libsql://'.length);
  }
  baseUrl = baseUrl.replace(/\/+$/, '');
  return `${baseUrl}/v2/pipeline`;
}

function toTursoArg(value) {
  if (value === null || value === undefined) {
    return { type: 'null' };
  }
  if (typeof value === 'number') {
    if (Number.isInteger(value)) {
      return { type: 'integer', value: String(value) };
    }
    return { type: 'float', value };
  }
  return { type: 'text', value: String(value) };
}

function fromTursoCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer' || cell.type === 'float') {
    return Number(cell.value);
  }
  if (cell.type === 'blob') {
    return cell.base64;
  }
  return cell.value;
}

/**
 * Menjalankan satu atau beberapa query SQL ke Turso melalui HTTP Pipeline API.
 * Tidak membutuhkan package npm eksternal (memakai fetch bawaan Node.js).
 */
async function executeTursoQuery(sql, params = []) {
  const endpoint = getTursoPipelineUrl();
  const headers = {
    'Content-Type': 'application/json',
  };
  if (TURSO_AUTH_TOKEN) {
    headers.Authorization = `Bearer ${TURSO_AUTH_TOKEN}`;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      requests: [
        {
          type: 'execute',
          stmt: {
            sql,
            args: params.map(toTursoArg),
          },
        },
        { type: 'close' },
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Turso HTTP error ${res.status}: ${text.slice(0, 200)}`);
  }

  const data = await res.json();
  const firstResult = data && Array.isArray(data.results) ? data.results[0] : null;
  if (!firstResult || firstResult.type !== 'ok') {
    const msg = firstResult?.error?.message || 'Query Turso gagal dijalankan.';
    throw new Error(msg);
  }

  const execResult = firstResult.response.result;
  const cols = (execResult.cols || []).map((c) => c.name);
  const rows = (execResult.rows || []).map((row) => {
    const obj = {};
    cols.forEach((name, idx) => {
      obj[name] = fromTursoCell(row[idx]);
    });
    return obj;
  });

  return {
    rows,
    changes: Number(execResult.affected_row_count) || 0,
    lastInsertRowid:
      execResult.last_insert_rowid !== null && execResult.last_insert_rowid !== undefined
        ? Number(execResult.last_insert_rowid)
        : null,
  };
}

function executeLocalQuery(sql, params = [], mode = 'all') {
  const stmt = localDb.prepare(sql);
  if (mode === 'get') {
    return stmt.get(...params) || null;
  }
  if (mode === 'run') {
    const result = stmt.run(...params);
    return {
      changes: Number(result.changes) || 0,
      lastInsertRowid: Number(result.lastInsertRowid) || null,
    };
  }
  return stmt.all(...params);
}

function seedLocalIfNew() {
  const today = new Date();
  const formatDate = (daysAgo) => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const insertSeed = localDb.prepare(`
    INSERT INTO transaksi (tipe, jumlah, kategori, keterangan, tanggal)
    VALUES (?, ?, ?, ?, ?)
  `);

  const sampleData = [
    ['pemasukan', 4500000, 'Gaji', 'Gaji bulanan', formatDate(6)],
    ['pemasukan', 750000, 'Freelance', 'Proyek desain poster', formatDate(4)],
    ['pengeluaran', 45000, 'Makanan & Minuman', 'Makan siang dan kopi', formatDate(3)],
    ['pengeluaran', 150000, 'Tagihan', 'Paket internet bulanan', formatDate(2)],
    ['pengeluaran', 60000, 'Transportasi', 'Isi bensin motor', formatDate(1)],
    ['pengeluaran', 185000, 'Belanja', 'Kebutuhan harian di minimarket', formatDate(0)],
  ];

  for (const row of sampleData) {
    insertSeed.run(...row);
  }
}

function getDatabaseInfo() {
  if (USE_TURSO) {
    return {
      mode: 'turso',
      label: 'Turso Cloud',
      location: 'Turso SQLite Cloud',
    };
  }
  return {
    mode: 'sqlite',
    label: 'SQLite Lokal',
    location: DB_PATH,
  };
}

/**
 * Inisialisasi koneksi database dan buat tabel transaksi jika belum ada.
 */
async function initDb() {
  if (USE_TURSO) {
    await executeTursoQuery(CREATE_TABLE_SQL);
    return;
  }

  if (process.env.VERCEL) {
    throw new Error(
      'TURSO_DATABASE_URL belum diatur di Environment Variables Vercel. Tambahkan TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN lalu Redeploy.'
    );
  }

  // Require node:sqlite hanya pada mode lokal agar kompatibel dengan berbagai versi Node di cloud
  const { DatabaseSync } = require('node:sqlite');
  const dbDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const isNewDb = !fs.existsSync(DB_PATH);
  localDb = new DatabaseSync(DB_PATH);
  localDb.exec(CREATE_TABLE_SQL);

  if (isNewDb) {
    seedLocalIfNew();
  }
}

async function queryAll(sql, params = []) {
  if (USE_TURSO) {
    const res = await executeTursoQuery(sql, params);
    return res.rows;
  }
  return executeLocalQuery(sql, params, 'all');
}

async function queryGet(sql, params = []) {
  if (USE_TURSO) {
    const res = await executeTursoQuery(sql, params);
    return res.rows[0] || null;
  }
  return executeLocalQuery(sql, params, 'get');
}

async function queryRun(sql, params = []) {
  if (USE_TURSO) {
    const res = await executeTursoQuery(sql, params);
    return { changes: res.changes, lastInsertRowid: res.lastInsertRowid };
  }
  return executeLocalQuery(sql, params, 'run');
}

/**
 * Mengambil daftar transaksi, ringkasan saldo, dan rekap pengeluaran per kategori.
 * Semua filter menggunakan prepared statement (?) agar aman dari SQL Injection.
 */
async function getTransaksiDanRingkasan({ bulan, tipe, q } = {}) {
  const conditions = [];
  const params = [];

  if (bulan && /^\d{4}-\d{2}$/.test(bulan)) {
    conditions.push("strftime('%Y-%m', tanggal) = ?");
    params.push(bulan);
  }

  if (tipe === 'pemasukan' || tipe === 'pengeluaran') {
    conditions.push('tipe = ?');
    params.push(tipe);
  }

  if (q && q.trim() !== '') {
    const keyword = `%${q.trim().toLowerCase()}%`;
    conditions.push('(LOWER(keterangan) LIKE ? OR LOWER(kategori) LIKE ?)');
    params.push(keyword, keyword);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const transaksi = await queryAll(
    `
      SELECT id, tipe, jumlah, kategori, keterangan, tanggal, dibuat_pada
      FROM transaksi
      ${whereClause}
      ORDER BY tanggal DESC, id DESC
    `,
    params
  );

  // Ringkasan dihitung berdasarkan filter bulan (jika dipilih) agar saldo & grafik akurat
  const summaryConditions = [];
  const summaryParams = [];
  if (bulan && /^\d{4}-\d{2}$/.test(bulan)) {
    summaryConditions.push("strftime('%Y-%m', tanggal) = ?");
    summaryParams.push(bulan);
  }
  const summaryWhere =
    summaryConditions.length > 0 ? `WHERE ${summaryConditions.join(' AND ')}` : '';

  const summaryRow = (await queryGet(
    `
      SELECT
        COALESCE(SUM(CASE WHEN tipe = 'pemasukan' THEN jumlah ELSE 0 END), 0) AS totalPemasukan,
        COALESCE(SUM(CASE WHEN tipe = 'pengeluaran' THEN jumlah ELSE 0 END), 0) AS totalPengeluaran,
        COUNT(*) AS jumlahTransaksi
      FROM transaksi
      ${summaryWhere}
    `,
    summaryParams
  )) || { totalPemasukan: 0, totalPengeluaran: 0, jumlahTransaksi: 0 };

  const totalPemasukan = Number(summaryRow.totalPemasukan) || 0;
  const totalPengeluaran = Number(summaryRow.totalPengeluaran) || 0;

  const kategoriWhere =
    summaryConditions.length > 0
      ? `${summaryWhere} AND tipe = 'pengeluaran'`
      : "WHERE tipe = 'pengeluaran'";

  const kategoriRows = await queryAll(
    `
      SELECT kategori, SUM(jumlah) AS total
      FROM transaksi
      ${kategoriWhere}
      GROUP BY kategori
      ORDER BY total DESC
    `,
    summaryParams
  );

  const kategoriPengeluaran = kategoriRows.map((item) => ({
    kategori: item.kategori,
    total: Number(item.total) || 0,
  }));

  const dbInfo = getDatabaseInfo();

  return {
    transaksi,
    ringkasan: {
      totalPemasukan,
      totalPengeluaran,
      saldo: totalPemasukan - totalPengeluaran,
      jumlahTransaksi: Number(summaryRow.jumlahTransaksi) || 0,
    },
    kategoriPengeluaran,
    database: dbInfo.label,
  };
}

/**
 * Mengambil satu transaksi berdasarkan ID.
 */
async function getTransaksiById(id) {
  return queryGet(
    `
      SELECT id, tipe, jumlah, kategori, keterangan, tanggal, dibuat_pada
      FROM transaksi
      WHERE id = ?
    `,
    [id]
  );
}

/**
 * Menambahkan transaksi baru ke database.
 */
async function createTransaksi({ tipe, jumlah, kategori, keterangan, tanggal }) {
  const result = await queryRun(
    `
      INSERT INTO transaksi (tipe, jumlah, kategori, keterangan, tanggal)
      VALUES (?, ?, ?, ?, ?)
    `,
    [tipe, jumlah, kategori, keterangan, tanggal]
  );
  return getTransaksiById(Number(result.lastInsertRowid));
}

/**
 * Memperbarui transaksi yang sudah ada berdasarkan ID.
 */
async function updateTransaksi(id, { tipe, jumlah, kategori, keterangan, tanggal }) {
  const result = await queryRun(
    `
      UPDATE transaksi
      SET tipe = ?, jumlah = ?, kategori = ?, keterangan = ?, tanggal = ?
      WHERE id = ?
    `,
    [tipe, jumlah, kategori, keterangan, tanggal, id]
  );
  if (result.changes === 0) {
    return null;
  }
  return getTransaksiById(id);
}

/**
 * Menghapus transaksi berdasarkan ID.
 */
async function deleteTransaksi(id) {
  const result = await queryRun('DELETE FROM transaksi WHERE id = ?', [id]);
  return result.changes > 0;
}

module.exports = {
  DB_PATH,
  initDb,
  getDatabaseInfo,
  getTransaksiDanRingkasan,
  getTransaksiById,
  createTransaksi,
  updateTransaksi,
  deleteTransaksi,
};
