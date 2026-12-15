const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const QGIS_LAYERS_DIR = path.join(ROOT_DIR, 'qgis2web_2026_12_08-03_32_34_942000', 'layers');
const CSV_PATH = path.join(ROOT_DIR, 'atribut_bps_semarang_2024.csv');

const LAYER_FILES = {
  batas: 'Batas_Kota_Semarang_UTM_0.js',
  buffer: 'Buffer_2.js',
  halte: 'Halte_BRT_UTM_7.js',
  sekolah_poly: 'exportexportPolygon_6.js',
  sekolah_point: 'Sekolah_UTM_5.js',
  sekolah_terjangkau: 'Sekolah_Terjangkau_9.js',
};

let cache = null;

function normalizeKecName(name) {
  return String(name || '').replace(/\s+/g, '').toLowerCase();
}

function parseQgisLayerFile(filename) {
  const fullPath = path.join(QGIS_LAYERS_DIR, filename);
  const raw = fs.readFileSync(fullPath, 'utf8');
  const eqIdx = raw.indexOf('=');
  if (eqIdx === -1) {
    throw new Error(`Invalid QGIS layer file format: ${filename}`);
  }
  const jsonText = raw.slice(eqIdx + 1).trim().replace(/;$/, '');
  return JSON.parse(jsonText);
}

function parseCsv(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  const lines = raw.split(/\r?\n/);
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(',');
    const row = {};
    headers.forEach((h, i) => {
      const val = (cols[i] || '').trim();
      const num = Number(val);
      row[h] = i === 0 || Number.isNaN(num) ? val : num;
    });
    return row;
  });
}

function haversineMeters(lon1, lat1, lon2, lat2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function polygonCentroid(geometry) {
  if (!geometry) return null;
  if (geometry.type === 'Point') {
    return geometry.coordinates;
  }
  if (geometry.type === 'MultiPoint') {
    return geometry.coordinates[0] || null;
  }
  let ring = [];
  if (geometry.type === 'Polygon') {
    ring = geometry.coordinates[0] || [];
  } else if (geometry.type === 'MultiPolygon') {
    ring = (geometry.coordinates[0] && geometry.coordinates[0][0]) || [];
  }
  if (!ring.length) return null;
  let sx = 0;
  let sy = 0;
  for (const [x, y] of ring) {
    sx += x;
    sy += y;
  }
  return [sx / ring.length, sy / ring.length];
}

function pointInRing(pt, ring) {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInGeometry(pt, geometry) {
  if (!geometry) return false;
  if (geometry.type === 'Polygon') {
    const [outer, ...holes] = geometry.coordinates;
    if (!pointInRing(pt, outer)) return false;
    return !holes.some((hole) => pointInRing(pt, hole));
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((poly) => {
      const [outer, ...holes] = poly;
      if (!pointInRing(pt, outer)) return false;
      return !holes.some((hole) => pointInRing(pt, hole));
    });
  }
  return false;
}

function classifyDensity(density) {
  if (density > 10000) return 'Tinggi (> 10.000 jiwa/km²)';
  if (density >= 5000) return 'Sedang (5.000 – 10.000 jiwa/km²)';
  return 'Rendah (< 5.000 jiwa/km²)';
}

function nearestHalteForPoint(pt, halteFeatures) {
  let minDist = Infinity;
  let nearest = null;
  for (const h of halteFeatures) {
    const coords = h.geometry && h.geometry.coordinates;
    if (!coords) continue;
    const d = haversineMeters(pt[0], pt[1], coords[0], coords[1]);
    if (d < minDist) {
      minDist = d;
      nearest = h.properties;
    }
  }
  return {
    distanceMeters: Math.round(minDist),
    halteId: nearest ? nearest.ID_Halte : null,
    halteName: nearest ? nearest.Nama_Halte : null,
    koridor: nearest ? nearest.Koridor_La : null,
  };
}

function findKecamatanForPoint(pt, batasFeatures) {
  for (const kec of batasFeatures) {
    if (pointInGeometry(pt, kec.geometry)) {
      return kec.properties.WADMKC;
    }
  }
  return 'Luar Batas / Perbatasan';
}

function buildCache() {
  const bpsRows = parseCsv(CSV_PATH);
  const rawLayers = {};
  for (const [key, filename] of Object.entries(LAYER_FILES)) {
    rawLayers[key] = parseQgisLayerFile(filename);
  }

  const halteFeatures = rawLayers.halte.features || [];
  const batasFeatures = rawLayers.batas.features || [];

  // Annotate sekolah_poly (864 OSM educational facilities)
  const annotatedPolyFeatures = (rawLayers.sekolah_poly.features || []).map((f, idx) => {
    const center = polygonCentroid(f.geometry);
    const nearest = center ? nearestHalteForPoint(center, halteFeatures) : { distanceMeters: 99999 };
    const kec = center ? findKecamatanForPoint(center, batasFeatures) : 'Tidak diketahui';
    return {
      ...f,
      properties: {
        id: f.properties.id || `poly-${idx}`,
        name: f.properties.name || 'Fasilitas Pendidikan (Tanpa Nama)',
        amenity: f.properties.amenity || 'school',
        school_type: f.properties['school:type_idn'] || f.properties.amenity || 'school',
        operator_type: f.properties['operator:type'] || '-',
        addr_street: f.properties['addr:street'] || '-',
        kecamatan: kec,
        nearest_halte: nearest.halteName,
        nearest_koridor: nearest.koridor,
        distance_m: nearest.distanceMeters,
        within_400m: nearest.distanceMeters <= 400,
        within_800m: nearest.distanceMeters <= 800,
        centroid: center,
      },
    };
  });

  // Annotate sekolah_point (26 OSM point school layer from QGIS)
  const annotatedPointFeatures = (rawLayers.sekolah_point.features || []).map((f, idx) => {
    const center = polygonCentroid(f.geometry);
    const nearest = center ? nearestHalteForPoint(center, halteFeatures) : { distanceMeters: 99999 };
    const kec = center ? findKecamatanForPoint(center, batasFeatures) : 'Tidak diketahui';
    return {
      ...f,
      properties: {
        id: f.properties.id || `pt-${idx}`,
        name: f.properties.name || 'Fasilitas Pendidikan',
        amenity: f.properties.amenity || 'school',
        school_type: f.properties.school_typ || f.properties.amenity || 'school',
        kecamatan: kec,
        nearest_halte: nearest.halteName,
        nearest_koridor: nearest.koridor,
        distance_m: nearest.distanceMeters,
        within_400m: nearest.distanceMeters <= 400,
        within_800m: nearest.distanceMeters <= 800,
      },
    };
  });

  // Aggregate per-kecamatan metrics
  const kecStatsMap = new Map();
  bpsRows.forEach((row) => {
    const key = normalizeKecName(row.Kecamatan);
    kecStatsMap.set(key, {
      ...row,
      Klasifikasi_Kepadatan: classifyDensity(row.Kepadatan_Jiwa_km2),
      Halte_BRT_Count: 0,
      OSM_Fasilitas_Total: 0,
      OSM_Terjangkau_400m: 0,
      OSM_Terjangkau_800m: 0,
      Point_Sample_Total: 0,
      Point_Sample_400m: 0,
    });
  });

  halteFeatures.forEach((h) => {
    const key = normalizeKecName(h.properties.Kecamatan);
    const entry = kecStatsMap.get(key);
    if (entry) entry.Halte_BRT_Count += 1;
  });

  annotatedPolyFeatures.forEach((f) => {
    const key = normalizeKecName(f.properties.kecamatan);
    const entry = kecStatsMap.get(key);
    if (entry) {
      entry.OSM_Fasilitas_Total += 1;
      if (f.properties.within_400m) entry.OSM_Terjangkau_400m += 1;
      if (f.properties.within_800m) entry.OSM_Terjangkau_800m += 1;
    }
  });

  annotatedPointFeatures.forEach((f) => {
    const key = normalizeKecName(f.properties.kecamatan);
    const entry = kecStatsMap.get(key);
    if (entry) {
      entry.Point_Sample_Total += 1;
      if (f.properties.within_400m) entry.Point_Sample_400m += 1;
    }
  });

  const kecamatanList = Array.from(kecStatsMap.values()).map((k) => ({
    ...k,
    Persen_OSM_400m:
      k.OSM_Fasilitas_Total > 0
        ? Number(((k.OSM_Terjangkau_400m / k.OSM_Fasilitas_Total) * 100).toFixed(1))
        : 0,
    Persen_OSM_800m:
      k.OSM_Fasilitas_Total > 0
        ? Number(((k.OSM_Terjangkau_800m / k.OSM_Fasilitas_Total) * 100).toFixed(1))
        : 0,
  }));

  // Also enrich batas GeoJSON properties with computed counts
  const enrichedBatasFeatures = batasFeatures.map((f) => {
    const key = normalizeKecName(f.properties.WADMKC);
    const stat = kecStatsMap.get(key);
    return {
      ...f,
      properties: {
        ...f.properties,
        kecamatan_nama: f.properties.WADMKC,
        klasifikasi_kepadatan: stat ? stat.Klasifikasi_Kepadatan : '-',
        halte_brt_count: stat ? stat.Halte_BRT_Count : 0,
        osm_total: stat ? stat.OSM_Fasilitas_Total : 0,
        osm_400m: stat ? stat.OSM_Terjangkau_400m : 0,
        osm_800m: stat ? stat.OSM_Terjangkau_800m : 0,
        persen_400m:
          stat && stat.OSM_Fasilitas_Total > 0
            ? Number(((stat.OSM_Terjangkau_400m / stat.OSM_Fasilitas_Total) * 100).toFixed(1))
            : 0,
      },
    };
  });

  // Corridor summary across the 42 BRT stops
  const corridorCounts = {};
  const koridorTags = ['Koridor I', 'Koridor II', 'Koridor III', 'Koridor IV', 'Koridor V', 'Koridor VI', 'Koridor VII', 'Koridor VIII', 'Feeder'];
  koridorTags.forEach((tag) => {
    corridorCounts[tag] = 0;
  });
  halteFeatures.forEach((h) => {
    const label = h.properties.Koridor_La || '';
    const tokens = label.replace(/^Koridor\s+/i, '').split('&').map((t) => t.trim());
    tokens.forEach((tok) => {
      if (tok.toLowerCase() === 'feeder') {
        corridorCounts.Feeder += 1;
      } else if (koridorTags.includes(`Koridor ${tok}`)) {
        corridorCounts[`Koridor ${tok}`] += 1;
      }
    });
  });

  // City-wide aggregates
  const totalPendudukRibu = kecamatanList.reduce((s, r) => s + r.Penduduk_Ribu, 0);
  const totalLuasKm2 = kecamatanList.reduce((s, r) => s + r.Luas_km2, 0);
  const totalSekolahBps = kecamatanList.reduce((s, r) => s + r.Total_Sekolah, 0);
  const totalOsmPoly = annotatedPolyFeatures.length;
  const totalOsm400m = annotatedPolyFeatures.filter((f) => f.properties.within_400m).length;
  const totalOsm800m = annotatedPolyFeatures.filter((f) => f.properties.within_800m).length;
  const totalPointSample = annotatedPointFeatures.length;
  const totalPointSample400m = annotatedPointFeatures.filter((f) => f.properties.within_400m).length;

  const densitySummary = ['Tinggi (> 10.000 jiwa/km²)', 'Sedang (5.000 – 10.000 jiwa/km²)', 'Rendah (< 5.000 jiwa/km²)'].map((cls) => {
    const group = kecamatanList.filter((k) => k.Klasifikasi_Kepadatan === cls);
    const osmTotal = group.reduce((s, k) => s + k.OSM_Fasilitas_Total, 0);
    const osm400 = group.reduce((s, k) => s + k.OSM_Terjangkau_400m, 0);
    const osm800 = group.reduce((s, k) => s + k.OSM_Terjangkau_800m, 0);
    return {
      kelas: cls,
      jumlah_kecamatan: group.length,
      total_penduduk_ribu: Number(group.reduce((s, k) => s + k.Penduduk_Ribu, 0).toFixed(2)),
      total_halte: group.reduce((s, k) => s + k.Halte_BRT_Count, 0),
      total_sekolah_bps: group.reduce((s, k) => s + k.Total_Sekolah, 0),
      osm_total: osmTotal,
      osm_400m: osm400,
      osm_800m: osm800,
      persen_400m: osmTotal > 0 ? Number(((osm400 / osmTotal) * 100).toFixed(1)) : 0,
      persen_800m: osmTotal > 0 ? Number(((osm800 / osmTotal) * 100).toFixed(1)) : 0,
    };
  });

  const layers = {
    batas: { ...rawLayers.batas, features: enrichedBatasFeatures },
    buffer: rawLayers.buffer,
    halte: rawLayers.halte,
    sekolah_poly: { ...rawLayers.sekolah_poly, features: annotatedPolyFeatures },
    sekolah_point: { ...rawLayers.sekolah_point, features: annotatedPointFeatures },
    sekolah_terjangkau: rawLayers.sekolah_terjangkau,
  };

  return {
    summary: {
      kota: 'Kota Semarang',
      tahun_bps: 2024,
      crs_analisis: 'EPSG:32749 (WGS 84 / UTM Zone 49S)',
      crs_web: 'EPSG:4326 (WGS 84)',
      buffer_radius_m: 400,
      jumlah_kecamatan: kecamatanList.length,
      total_penduduk_ribu: Number(totalPendudukRibu.toFixed(2)),
      total_luas_km2: Number(totalLuasKm2.toFixed(2)),
      kepadatan_rata_rata: Number(((totalPendudukRibu * 1000) / totalLuasKm2).toFixed(2)),
      total_halte_sampel: halteFeatures.length,
      total_sekolah_bps: totalSekolahBps,
      total_osm_poligon: totalOsmPoly,
      total_osm_400m: totalOsm400m,
      persen_osm_400m: Number(((totalOsm400m / totalOsmPoly) * 100).toFixed(1)),
      total_osm_800m: totalOsm800m,
      persen_osm_800m: Number(((totalOsm800m / totalOsmPoly) * 100).toFixed(1)),
      total_point_sample: totalPointSample,
      total_point_sample_400m: totalPointSample400m,
      persen_point_sample_400m: Number(((totalPointSample400m / totalPointSample) * 100).toFixed(1)),
      corridor_counts: corridorCounts,
      density_summary: densitySummary,
      kecamatan: kecamatanList,
    },
    layers,
  };
}

function getData() {
  if (!cache) {
    cache = buildCache();
  }
  return cache;
}

module.exports = {
  getData,
};
