const KATEGORI_OPTIONS = {
  pengeluaran: [
    'Makanan & Minuman',
    'Transportasi',
    'Belanja',
    'Tagihan',
    'Hiburan',
    'Kesehatan',
    'Pendidikan',
    'Lainnya',
  ],
  pemasukan: [
    'Gaji',
    'Bonus',
    'Freelance',
    'Hadiah',
    'Investasi',
    'Lainnya',
  ],
};

// State aplikasi di sisi browser
const state = {
  tipeForm: 'pengeluaran',
  filterBulan: '',
  filterTipe: '',
  searchQuery: '',
  transaksi: [],
  pendingDeleteId: null,
};

// Ambil elemen DOM
const el = {
  dbStatusDot: document.getElementById('dbStatusDot'),
  dbStatusText: document.getElementById('dbStatusText'),
  filterBulan: document.getElementById('filterBulan'),
  btnSemuaBulan: document.getElementById('btnSemuaBulan'),
  totalSaldo: document.getElementById('totalSaldo'),
  totalPemasukan: document.getElementById('totalPemasukan'),
  totalPengeluaran: document.getElementById('totalPengeluaran'),
  jumlahTransaksi: document.getElementById('jumlahTransaksi'),
  labelPeriodeMasuk: document.getElementById('labelPeriodeMasuk'),
  labelPeriodeKeluar: document.getElementById('labelPeriodeKeluar'),
  formTitle: document.getElementById('formTitle'),
  btnBatalEdit: document.getElementById('btnBatalEdit'),
  btnCloseSheet: document.getElementById('btnCloseSheet'),
  sheetBackdrop: document.getElementById('sheetBackdrop'),
  form: document.getElementById('transaksiForm'),
  editId: document.getElementById('editId'),
  btnTipeKeluar: document.getElementById('btnTipeKeluar'),
  btnTipeMasuk: document.getElementById('btnTipeMasuk'),
  jumlah: document.getElementById('jumlah'),
  kategori: document.getElementById('kategori'),
  tanggal: document.getElementById('tanggal'),
  keterangan: document.getElementById('keterangan'),
  formError: document.getElementById('formError'),
  btnSubmit: document.getElementById('btnSubmit'),
  rasioMasuk: document.getElementById('rasioMasuk'),
  rasioKeluar: document.getElementById('rasioKeluar'),
  cashflowFillMasuk: document.getElementById('cashflowFillMasuk'),
  cashflowFillKeluar: document.getElementById('cashflowFillKeluar'),
  kategoriChart: document.getElementById('kategoriChart'),
  recentList: document.getElementById('recentList'),
  btnLihatSemua: document.getElementById('btnLihatSemua'),
  historyCount: document.getElementById('historyCount'),
  btnExportCsv: document.getElementById('btnExportCsv'),
  searchInput: document.getElementById('searchInput'),
  filterPills: document.querySelectorAll('[data-filter-tipe]'),
  transaksiList: document.getElementById('transaksiList'),
  navTabs: document.querySelectorAll('[data-nav-tab]'),
  btnMobileAdd: document.getElementById('btnMobileAdd'),
  confirmModal: document.getElementById('confirmModal'),
  modalDesc: document.getElementById('modalDesc'),
  btnCancelDelete: document.getElementById('btnCancelDelete'),
  btnConfirmDelete: document.getElementById('btnConfirmDelete'),
  toast: document.getElementById('toast'),
};

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

function formatRupiah(angka) {
  return rupiahFormatter.format(Number(angka) || 0);
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTanggalIndo(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatBulanLabel(bulanValue) {
  if (!bulanValue || !/^\d{4}-\d{2}$/.test(bulanValue)) {
    return 'Semua waktu';
  }
  const [y, m] = bulanValue.split('-').map(Number);
  const dateObj = new Date(y, m - 1, 1);
  return dateObj.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

function escapeHtml(text) {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

let toastTimer = null;
function showToast(message, isError = false) {
  el.toast.textContent = message;
  el.toast.classList.toggle('error', isError);
  el.toast.classList.remove('hidden');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.classList.add('hidden');
  }, 2800);
}

function setFormError(message = '') {
  if (!message) {
    el.formError.textContent = '';
    el.formError.classList.add('hidden');
    return;
  }
  el.formError.textContent = message;
  el.formError.classList.remove('hidden');
}

function updateKategoriOptions(tipe, selectedValue = '') {
  const options = KATEGORI_OPTIONS[tipe] || [];
  el.kategori.innerHTML = options
    .map((kat) => `<option value="${escapeHtml(kat)}">${escapeHtml(kat)}</option>`)
    .join('');

  if (selectedValue && options.includes(selectedValue)) {
    el.kategori.value = selectedValue;
  }
}

function setTipeForm(tipe, selectedKategori = '') {
  state.tipeForm = tipe;
  el.btnTipeKeluar.classList.toggle('active', tipe === 'pengeluaran');
  el.btnTipeMasuk.classList.toggle('active', tipe === 'pemasukan');
  updateKategoriOptions(tipe, selectedKategori);
}

function isMobileView() {
  return window.matchMedia('(max-width: 768px)').matches;
}

function setMobileTab(tab) {
  document.body.dataset.tab = tab;
  el.navTabs.forEach((btn) => {
    const isActive = btn.dataset.navTab === tab;
    btn.classList.toggle('active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openFormSheet() {
  if (!isMobileView()) return;
  document.body.classList.add('sheet-open');
  el.sheetBackdrop.classList.remove('hidden');
}

function closeFormSheet() {
  document.body.classList.remove('sheet-open');
  el.sheetBackdrop.classList.add('hidden');
}

function resetForm() {
  el.editId.value = '';
  el.formTitle.textContent = 'Tambah Transaksi';
  el.btnSubmit.textContent = 'Simpan Transaksi';
  el.btnBatalEdit.classList.add('hidden');
  el.jumlah.value = '';
  el.keterangan.value = '';
  el.tanggal.value = getTodayIso();
  setTipeForm('pengeluaran');
  setFormError('');
}

function startEdit(tx) {
  el.editId.value = String(tx.id);
  el.formTitle.textContent = 'Edit Transaksi';
  el.btnSubmit.textContent = 'Simpan Perubahan';
  el.btnBatalEdit.classList.remove('hidden');
  setTipeForm(tx.tipe, tx.kategori);
  el.jumlah.value = String(tx.jumlah);
  el.tanggal.value = tx.tanggal;
  el.keterangan.value = tx.keterangan || '';
  setFormError('');
  if (isMobileView()) {
    openFormSheet();
  } else {
    el.form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  setTimeout(() => el.jumlah.focus(), 120);
}

function renderRingkasan(ringkasan) {
  const periodeLabel = formatBulanLabel(state.filterBulan);
  el.totalSaldo.textContent = formatRupiah(ringkasan.saldo);
  el.totalPemasukan.textContent = formatRupiah(ringkasan.totalPemasukan);
  el.totalPengeluaran.textContent = formatRupiah(ringkasan.totalPengeluaran);
  el.jumlahTransaksi.textContent = `${ringkasan.jumlahTransaksi} transaksi tercatat`;
  el.labelPeriodeMasuk.textContent = periodeLabel;
  el.labelPeriodeKeluar.textContent = periodeLabel;

  const totalArus = ringkasan.totalPemasukan + ringkasan.totalPengeluaran;
  if (totalArus <= 0) {
    el.rasioMasuk.textContent = '0%';
    el.rasioKeluar.textContent = '0%';
    el.cashflowFillMasuk.style.width = '50%';
    el.cashflowFillKeluar.style.width = '50%';
  } else {
    const pMasuk = Math.round((ringkasan.totalPemasukan / totalArus) * 100);
    const pKeluar = 100 - pMasuk;
    el.rasioMasuk.textContent = `${pMasuk}%`;
    el.rasioKeluar.textContent = `${pKeluar}%`;
    el.cashflowFillMasuk.style.width = `${pMasuk}%`;
    el.cashflowFillKeluar.style.width = `${pKeluar}%`;
  }
}

function renderKategoriChart(items, totalPengeluaran) {
  if (!items || items.length === 0 || totalPengeluaran <= 0) {
    el.kategoriChart.innerHTML = '<p class="empty-inline">Belum ada data pengeluaran pada periode ini.</p>';
    return;
  }

  el.kategoriChart.innerHTML = items
    .map((item) => {
      const persen = Math.round((item.total / totalPengeluaran) * 100);
      return `
        <div class="chart-row">
          <div class="chart-meta">
            <span class="chart-cat">${escapeHtml(item.kategori)}</span>
            <span class="chart-amt">${formatRupiah(item.total)} (${persen}%)</span>
          </div>
          <div class="chart-track">
            <div class="chart-fill" style="width: ${Math.max(persen, 3)}%"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

function buildTxItemHtml(tx) {
  const isMasuk = tx.tipe === 'pemasukan';
  const titleText = tx.keterangan ? tx.keterangan : tx.kategori;
  const sign = isMasuk ? '+' : '-';
  const arrow = isMasuk ? '↓' : '↑';

  return `
    <div class="tx-item">
      <div class="tx-icon ${escapeHtml(tx.tipe)}" aria-hidden="true">${arrow}</div>
      <div class="tx-info">
        <div class="tx-title">${escapeHtml(titleText)}</div>
        <div class="tx-meta">
          <span class="badge">${escapeHtml(tx.kategori)}</span>
          <span>${escapeHtml(formatTanggalIndo(tx.tanggal))}</span>
        </div>
      </div>
      <div class="tx-amount ${escapeHtml(tx.tipe)}">${sign}${formatRupiah(tx.jumlah)}</div>
      <div class="tx-actions">
        <button type="button" class="icon-btn edit" data-edit-id="${tx.id}" title="Edit transaksi" aria-label="Edit transaksi">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </button>
        <button type="button" class="icon-btn delete" data-delete-id="${tx.id}" title="Hapus transaksi" aria-label="Hapus transaksi">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6l-1 14H6L5 6" />
          </svg>
        </button>
      </div>
    </div>
  `;
}

function renderTransaksiList(list) {
  el.historyCount.textContent = `Menampilkan ${list.length} transaksi`;

  if (list.length === 0) {
    const emptyHtml = `
      <div class="empty-state">
        <strong>Belum ada transaksi</strong>
        Tambahkan transaksi pertama dari tombol tambah, atau ubah filter pencarian.
      </div>
    `;
    el.transaksiList.innerHTML = emptyHtml;
    el.recentList.innerHTML = '<p class="empty-inline">Belum ada transaksi tercatat.</p>';
    return;
  }

  el.transaksiList.innerHTML = list.map(buildTxItemHtml).join('');
  el.recentList.innerHTML = list.slice(0, 4).map(buildTxItemHtml).join('');
}

function setDbOnlineStatus(isOnline, dbLabel = 'SQLite') {
  el.dbStatusDot.classList.toggle('offline', !isOnline);
  el.dbStatusText.textContent = isOnline
    ? `Terhubung ke ${dbLabel}`
    : 'Koneksi server terputus';
}

async function loadData() {
  const params = new URLSearchParams();
  if (state.filterBulan) params.set('bulan', state.filterBulan);
  if (state.filterTipe) params.set('tipe', state.filterTipe);
  if (state.searchQuery.trim()) params.set('q', state.searchQuery.trim());

  const queryString = params.toString();
  const url = queryString ? `/api/transaksi?${queryString}` : '/api/transaksi';

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Gagal memuat data dari server.');
    const data = await res.json();

    state.transaksi = data.transaksi;
    setDbOnlineStatus(true, data.database || 'SQLite');
    renderRingkasan(data.ringkasan);
    renderKategoriChart(data.kategoriPengeluaran, data.ringkasan.totalPengeluaran);
    renderTransaksiList(data.transaksi);
  } catch (err) {
    setDbOnlineStatus(false);
    showToast(err.message || 'Gagal terhubung ke server.', true);
  }
}

async function handleSubmit(event) {
  event.preventDefault();
  setFormError('');

  const payload = {
    tipe: state.tipeForm,
    jumlah: Number(el.jumlah.value),
    kategori: el.kategori.value,
    keterangan: el.keterangan.value.trim(),
    tanggal: el.tanggal.value,
  };

  if (!Number.isFinite(payload.jumlah) || payload.jumlah <= 0) {
    setFormError('Masukkan nominal lebih dari Rp 0.');
    el.jumlah.focus();
    return;
  }

  if (!payload.tanggal) {
    setFormError('Pilih tanggal transaksi.');
    el.tanggal.focus();
    return;
  }

  const editId = el.editId.value;
  const isEdit = Boolean(editId);
  const url = isEdit ? `/api/transaksi/${editId}` : '/api/transaksi';
  const method = isEdit ? 'PUT' : 'POST';

  el.btnSubmit.disabled = true;

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.error || 'Gagal menyimpan transaksi.');
    }

    resetForm();
    closeFormSheet();
    showToast(isEdit ? 'Transaksi berhasil diperbarui.' : 'Transaksi berhasil disimpan.');
    await loadData();
  } catch (err) {
    setFormError(err.message);
  } finally {
    el.btnSubmit.disabled = false;
  }
}

function openDeleteModal(tx) {
  state.pendingDeleteId = tx.id;
  const label = tx.keterangan || tx.kategori;
  el.modalDesc.textContent = `"${label}" (${formatRupiah(tx.jumlah)}) akan dihapus permanen dari database SQLite.`;
  el.confirmModal.classList.remove('hidden');
}

function closeDeleteModal() {
  state.pendingDeleteId = null;
  el.confirmModal.classList.add('hidden');
}

async function confirmDelete() {
  if (!state.pendingDeleteId) return;
  const id = state.pendingDeleteId;
  closeDeleteModal();

  try {
    const res = await fetch(`/api/transaksi/${id}`, { method: 'DELETE' });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.error || 'Gagal menghapus transaksi.');
    }
    if (el.editId.value === String(id)) {
      resetForm();
    }
    showToast('Transaksi berhasil dihapus.');
    await loadData();
  } catch (err) {
    showToast(err.message, true);
  }
}

function exportCsv() {
  if (state.transaksi.length === 0) {
    showToast('Tidak ada transaksi untuk di-export.', true);
    return;
  }

  const escapeCsvCell = (val) => `"${String(val ?? '').replaceAll('"', '""')}"`;
  const header = ['Tanggal', 'Tipe', 'Kategori', 'Keterangan', 'Nominal (Rp)'];
  const rows = state.transaksi.map((tx) => [
    tx.tanggal,
    tx.tipe,
    tx.kategori,
    tx.keterangan,
    tx.jumlah,
  ]);

  const csvContent = [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const fileSuffix = state.filterBulan || 'semua';
  link.href = URL.createObjectURL(blob);
  link.download = `catatan-keuangan-${fileSuffix}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
  showToast('File CSV berhasil diunduh.');
}

// Event listeners
el.btnTipeKeluar.addEventListener('click', () => setTipeForm('pengeluaran'));
el.btnTipeMasuk.addEventListener('click', () => setTipeForm('pemasukan'));
el.btnBatalEdit.addEventListener('click', () => {
  resetForm();
  closeFormSheet();
});
el.btnCloseSheet.addEventListener('click', closeFormSheet);
el.sheetBackdrop.addEventListener('click', closeFormSheet);
el.form.addEventListener('submit', handleSubmit);

el.navTabs.forEach((btn) => {
  btn.addEventListener('click', () => setMobileTab(btn.dataset.navTab));
});

el.btnMobileAdd.addEventListener('click', () => {
  resetForm();
  openFormSheet();
  setTimeout(() => el.jumlah.focus(), 160);
});

el.btnLihatSemua.addEventListener('click', () => setMobileTab('riwayat'));

el.filterBulan.addEventListener('change', () => {
  state.filterBulan = el.filterBulan.value;
  loadData();
});

el.btnSemuaBulan.addEventListener('click', () => {
  state.filterBulan = '';
  el.filterBulan.value = '';
  loadData();
});

el.filterPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    el.filterPills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    state.filterTipe = pill.dataset.filterTipe || '';
    loadData();
  });
});

let searchTimer = null;
el.searchInput.addEventListener('input', () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.searchQuery = el.searchInput.value;
    loadData();
  }, 220);
});

function handleTxActionClick(event) {
  const editBtn = event.target.closest('[data-edit-id]');
  if (editBtn) {
    const id = Number(editBtn.dataset.editId);
    const tx = state.transaksi.find((item) => item.id === id);
    if (tx) startEdit(tx);
    return;
  }

  const deleteBtn = event.target.closest('[data-delete-id]');
  if (deleteBtn) {
    const id = Number(deleteBtn.dataset.deleteId);
    const tx = state.transaksi.find((item) => item.id === id);
    if (tx) openDeleteModal(tx);
  }
}

el.transaksiList.addEventListener('click', handleTxActionClick);
el.recentList.addEventListener('click', handleTxActionClick);

el.btnCancelDelete.addEventListener('click', closeDeleteModal);
el.btnConfirmDelete.addEventListener('click', confirmDelete);
el.confirmModal.addEventListener('click', (event) => {
  if (event.target === el.confirmModal) closeDeleteModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!el.confirmModal.classList.contains('hidden')) {
      closeDeleteModal();
    } else if (document.body.classList.contains('sheet-open')) {
      closeFormSheet();
    }
  }
});

window.addEventListener('resize', () => {
  if (!isMobileView()) {
    closeFormSheet();
  }
});

el.btnExportCsv.addEventListener('click', exportCsv);

// Inisialisasi awal
resetForm();
loadData();
