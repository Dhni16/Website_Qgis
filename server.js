const express = require('express');
const fs = require('fs');
const path = require('path');
const { getData } = require('./src/spatialService');

const app = express();
const PORT = process.env.PORT || 3000;

const ROOT_DIR = __dirname;
const QGIS2WEB_DIR = path.join(__dirname, 'qgis2web_2026_12_08-03_32_34_942000');
const DATA_DIR = path.join(__dirname, 'data');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Static assets & local vendor bundles
app.use('/css', express.static(path.join(ROOT_DIR, 'css')));
app.use('/js', express.static(path.join(ROOT_DIR, 'js')));
app.use('/api-data', express.static(path.join(ROOT_DIR, 'api-data')));
app.use('/vendor', express.static(path.join(ROOT_DIR, 'vendor')));
app.use('/vendor/leaflet', express.static(path.join(ROOT_DIR, 'node_modules', 'leaflet', 'dist')));
app.use('/vendor/chartjs', express.static(path.join(ROOT_DIR, 'node_modules', 'chart.js', 'dist')));
app.use('/qgis2web', express.static(QGIS2WEB_DIR));
app.use('/qgis2web_2026_12_08-03_32_34_942000', express.static(QGIS2WEB_DIR));

// Clean page routes (supports both extensionless and .html)
const PAGE_ROUTES = {
  '/': 'index.html',
  '/home': 'index.html',
  '/index.html': 'index.html',
  '/peta': 'peta.html',
  '/peta.html': 'peta.html',
  '/data': 'data.html',
  '/data.html': 'data.html',
  '/metode': 'metode.html',
  '/metode.html': 'metode.html',
  '/hubungi': 'hubungi.html',
  '/hubungi.html': 'hubungi.html',
};

Object.entries(PAGE_ROUTES).forEach(([route, file]) => {
  app.get(route, (_req, res) => {
    res.sendFile(path.join(ROOT_DIR, file));
  });
});

// API: Research summary, BPS 2024 & spatial reachability per kecamatan
app.get('/api/summary', (_req, res) => {
  try {
    const { summary } = getData();
    res.json(summary);
  } catch (err) {
    console.error('Error building summary:', err);
    res.status(500).json({ error: 'Gagal memuat ringkasan data spasial.' });
  }
});

// API: GeoJSON layers parsed from QGIS2Web export
app.get('/api/layers/:name', (req, res) => {
  try {
    const { layers } = getData();
    const layer = layers[req.params.name];
    if (!layer) {
      return res.status(404).json({
        error: `Layer '${req.params.name}' tidak ditemukan.`,
        available: Object.keys(layers),
      });
    }
    res.json(layer);
  } catch (err) {
    console.error('Error serving layer:', err);
    res.status(500).json({ error: 'Gagal memuat layer GeoJSON.' });
  }
});

// API: Download enriched kecamatan dataset as CSV
app.get('/api/export/csv', (_req, res) => {
  try {
    const { summary } = getData();
    const rows = summary.kecamatan;
    if (!rows.length) {
      return res.status(404).send('Data kosong');
    }
    const headers = Object.keys(rows[0]);
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        headers
          .map((h) => {
            const val = String(r[h] ?? '');
            return val.includes(',') ? `"${val.replace(/"/g, '""')}"` : val;
          })
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="analisis_keterjangkauan_brt_semarang_2024.csv"');
    res.send(csvLines.join('\n'));
  } catch (err) {
    console.error('Error exporting CSV:', err);
    res.status(500).send('Gagal mengekspor CSV.');
  }
});

function readMessages() {
  if (!fs.existsSync(MESSAGES_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
  } catch {
    return [];
  }
}

// API: Contact / research inquiry submission
app.post('/api/contact', (req, res) => {
  const { nama, email, instansi, topik, pesan } = req.body || {};
  if (!nama || !email || !pesan) {
    return res.status(400).json({
      ok: false,
      error: 'Nama lengkap, email, dan pesan wajib diisi.',
    });
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(String(email).trim())) {
    return res.status(400).json({
      ok: false,
      error: 'Format alamat email tidak valid.',
    });
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const messages = readMessages();
  const entry = {
    id: `MSG-${Date.now()}`,
    nama: String(nama).trim().slice(0, 120),
    email: String(email).trim().slice(0, 160),
    instansi: String(instansi || '-').trim().slice(0, 160),
    topik: String(topik || 'Diskusi Penelitian').trim().slice(0, 100),
    pesan: String(pesan).trim().slice(0, 2000),
    createdAt: new Date().toISOString(),
  };

  messages.unshift(entry);
  fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2), 'utf8');

  return res.status(201).json({
    ok: true,
    message: 'Terima kasih! Pesan dan masukan penelitian Anda telah tersimpan.',
    id: entry.id,
    createdAt: entry.createdAt,
  });
});

app.get('/api/messages/count', (_req, res) => {
  const messages = readMessages();
  res.json({ count: messages.length });
});

// Warm cache on boot
getData();

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`WebGIS BRT Trans Semarang server berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
