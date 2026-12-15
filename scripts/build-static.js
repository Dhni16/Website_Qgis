const fs = require('fs');
const path = require('path');
const { getData } = require('../src/spatialService');

const ROOT = path.resolve(__dirname, '..');
const API_DATA_DIR = path.join(ROOT, 'api-data');
const LAYERS_OUT_DIR = path.join(API_DATA_DIR, 'layers');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function main() {
  const { summary, layers } = getData();

  ensureDir(API_DATA_DIR);
  ensureDir(LAYERS_OUT_DIR);

  // 1. summary.json
  fs.writeFileSync(
    path.join(API_DATA_DIR, 'summary.json'),
    JSON.stringify(summary),
    'utf8'
  );

  // 2. GeoJSON layers
  for (const [name, geojson] of Object.entries(layers)) {
    fs.writeFileSync(
      path.join(LAYERS_OUT_DIR, `${name}.json`),
      JSON.stringify(geojson),
      'utf8'
    );
  }

  // 3. Enriched CSV
  const rows = summary.kecamatan;
  if (rows.length) {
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
    fs.writeFileSync(
      path.join(API_DATA_DIR, 'analisis_keterjangkauan_brt_semarang_2024.csv'),
      csvLines.join('\n'),
      'utf8'
    );
  }

  console.log('Static API data generated in api-data/:', Object.keys(layers).length, 'layers + summary.json + CSV');
}

main();
