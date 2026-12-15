(function () {
  let map;
  let basemaps = {};
  let currentBasemap;
  let layerGroups = {};
  let rawData = {};
  let summaryData = null;

  function densityColor(density) {
    if (density > 10000) return '#bd0026';
    if (density >= 5000) return '#fd8d3c';
    return '#ffffb2';
  }

  function facilityColor(props) {
    if (props.within_400m) return '#16a34a';
    if (props.within_800m) return '#f59e0b';
    return '#64748b';
  }

  function updateSidebarStats(kecName) {
    const box = document.getElementById('kec-info-content');
    if (!summaryData) return;

    if (!kecName || kecName === 'ALL') {
      box.innerHTML = `
        <div class="kec-stat-row"><span>Cakupan</span><strong>Kota Semarang (16 Kec.)</strong></div>
        <div class="kec-stat-row"><span>Penduduk</span><strong>${formatNumberID(summaryData.total_penduduk_ribu, 2)} rb jiwa</strong></div>
        <div class="kec-stat-row"><span>Kepadatan Rata&sup2;</span><strong>${formatNumberID(summaryData.kepadatan_rata_rata, 1)} jiwa/km&sup2;</strong></div>
        <div class="kec-stat-row"><span>Halte BRT Sampel</span><strong>${summaryData.total_halte_sampel} titik</strong></div>
        <div class="kec-stat-row"><span>Sekolah BPS 2024</span><strong>${formatNumberID(summaryData.total_sekolah_bps)} unit</strong></div>
        <div class="kec-stat-row"><span>OSM &le; 400 m</span><strong>${summaryData.total_osm_400m} / ${summaryData.total_osm_poligon} (${formatNumberID(summaryData.persen_osm_400m, 1)}%)</strong></div>
      `;
      return;
    }

    const row = summaryData.kecamatan.find((k) => k.Kecamatan === kecName);
    if (!row) return;
    box.innerHTML = `
      <div class="kec-stat-row"><span>Kecamatan</span><strong>${row.Kecamatan}</strong></div>
      <div class="kec-stat-row"><span>Kepadatan</span><strong>${formatNumberID(row.Kepadatan_Jiwa_km2, 1)} jiwa/km&sup2;</strong></div>
      <div class="kec-stat-row"><span>Penduduk</span><strong>${formatNumberID(row.Penduduk_Ribu, 2)} rb jiwa</strong></div>
      <div class="kec-stat-row"><span>Halte BRT Sampel</span><strong>${row.Halte_BRT_Count} halte</strong></div>
      <div class="kec-stat-row"><span>Sekolah BPS 2024</span><strong>${row.Total_Sekolah} unit</strong></div>
      <div class="kec-stat-row"><span>OSM Terjangkau &le; 400 m</span><strong>${row.OSM_Terjangkau_400m} / ${row.OSM_Fasilitas_Total} (${formatNumberID(row.Persen_OSM_400m, 1)}%)</strong></div>
      <div class="kec-stat-row"><span>OSM Terjangkau &le; 800 m</span><strong>${row.OSM_Terjangkau_800m} / ${row.OSM_Fasilitas_Total} (${formatNumberID(row.Persen_OSM_800m, 1)}%)</strong></div>
    `;
  }

  function renderBatas() {
    if (layerGroups.batas) map.removeLayer(layerGroups.batas);
    layerGroups.batas = L.geoJSON(rawData.batas, {
      style: (feature) => {
        const dens = Number(feature.properties.atribut_bps_semarang_2024_Kepadatan_Jiwa_km2 || 0);
        return {
          color: '#1e293b',
          weight: 1.4,
          fillColor: densityColor(dens),
          fillOpacity: 0.42,
        };
      },
      onEachFeature: (feature, layer) => {
        const p = feature.properties;
        const dens = Number(p.atribut_bps_semarang_2024_Kepadatan_Jiwa_km2 || 0);
        const pop = Number(p.atribut_bps_semarang_2024_Penduduk_Ribu || 0);
        const luas = Number(p.atribut_bps_semarang_2024_Luas_km2 || 0);
        const bpsSek = Number(p.atribut_bps_semarang_2024_Total_Sekolah || 0);
        layer.bindPopup(`
          <div style="min-width:220px; font-size:13px;">
            <strong style="font-size:14px; color:#0b2545;">Kecamatan ${p.WADMKC}</strong><br/>
            <span style="color:#475569;">${p.klasifikasi_kepadatan}</span>
            <hr style="margin:6px 0; border:none; border-top:1px solid #e2e8f0;"/>
            <div>Luas Wilayah: <b>${formatNumberID(luas, 2)} km&sup2;</b></div>
            <div>Penduduk: <b>${formatNumberID(pop, 2)} ribu jiwa</b></div>
            <div>Kepadatan: <b>${formatNumberID(dens, 2)} jiwa/km&sup2;</b></div>
            <div>Halte BRT Sampel: <b>${p.halte_brt_count} titik</b></div>
            <div>Sekolah BPS 2024: <b>${bpsSek} unit</b></div>
            <div>OSM Terjangkau &le; 400 m: <b>${p.osm_400m}/${p.osm_total} (${formatNumberID(p.persen_400m, 1)}%)</b></div>
          </div>
        `);
      },
    });
    if (document.getElementById('chk-batas').checked) {
      layerGroups.batas.addTo(map);
    }
  }

  function renderBuffer() {
    if (layerGroups.buffer) map.removeLayer(layerGroups.buffer);
    layerGroups.buffer = L.geoJSON(rawData.buffer, {
      style: {
        color: '#0f766e',
        weight: 1.5,
        dashArray: '5, 4',
        fillColor: '#14b8a6',
        fillOpacity: 0.22,
      },
    });
    if (document.getElementById('chk-buffer').checked) {
      layerGroups.buffer.addTo(map);
    }
  }

  function renderHalte(koridorFilter) {
    if (layerGroups.halte) map.removeLayer(layerGroups.halte);
    const filtered = {
      ...rawData.halte,
      features: rawData.halte.features.filter((f) => {
        if (!koridorFilter || koridorFilter === 'ALL') return true;
        const label = f.properties.Koridor_La || '';
        if (koridorFilter === 'Feeder') return label.toLowerCase().includes('feeder');
        const roman = koridorFilter.replace('Koridor ', '').trim();
        const tokens = label.replace(/^Koridor\s+/i, '').split('&').map((t) => t.trim());
        return tokens.includes(roman);
      }),
    };

    layerGroups.halte = L.geoJSON(filtered, {
      pointToLayer: (_f, latlng) =>
        L.circleMarker(latlng, {
          radius: 7,
          fillColor: '#c81d25',
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.95,
        }),
      onEachFeature: (feature, layer) => {
        const p = feature.properties;
        layer.bindPopup(`
          <div style="min-width:210px; font-size:13px;">
            <strong style="color:#c81d25;">${p.Nama_Halte}</strong> (${p.ID_Halte})<br/>
            <span style="color:#475569;">${p.Koridor_La}</span>
            <hr style="margin:6px 0; border:none; border-top:1px solid #e2e8f0;"/>
            <div>Kecamatan: <b>${p.Kecamatan}</b></div>
            <div>Koordinat: <b>${p.Latitude}, ${p.Longitude}</b></div>
            <div>Sumber: ${p.Sumber_Dat}</div>
          </div>
        `);
      },
    });
    if (document.getElementById('chk-halte').checked) {
      layerGroups.halte.addTo(map);
    }
  }

  function renderSekolahPoly() {
    if (layerGroups.poly) map.removeLayer(layerGroups.poly);
    layerGroups.poly = L.geoJSON(rawData.sekolah_poly, {
      style: (feature) => {
        const c = facilityColor(feature.properties);
        return {
          color: c,
          weight: 1.2,
          fillColor: c,
          fillOpacity: 0.65,
        };
      },
      onEachFeature: (feature, layer) => {
        const p = feature.properties;
        const status = p.within_400m
          ? '<span style="color:#15803d;font-weight:700;">Terjangkau (&le; 400 m)</span>'
          : p.within_800m
          ? '<span style="color:#b45309;font-weight:700;">Jarak Sedang (401–800 m)</span>'
          : '<span style="color:#475569;font-weight:700;">Di Luar Buffer (&gt; 800 m)</span>';
        layer.bindPopup(`
          <div style="min-width:220px; font-size:13px;">
            <strong style="color:#0b2545;">${p.name}</strong><br/>
            <span style="text-transform:uppercase; font-size:11px; color:#64748b;">${p.school_type} (${p.amenity})</span>
            <hr style="margin:6px 0; border:none; border-top:1px solid #e2e8f0;"/>
            <div>Status: ${status}</div>
            <div>Jarak ke Halte Terdekat: <b>${formatNumberID(p.distance_m)} m</b></div>
            <div>Halte Terdekat: <b>${p.nearest_halte || '-'}</b></div>
            <div>Koridor: ${p.nearest_koridor || '-'}</div>
            <div>Kecamatan: ${p.kecamatan}</div>
          </div>
        `);
      },
    });
    if (document.getElementById('chk-poly').checked) {
      layerGroups.poly.addTo(map);
    }
  }

  function renderSekolahPoint() {
    if (layerGroups.point) map.removeLayer(layerGroups.point);
    layerGroups.point = L.geoJSON(rawData.sekolah_point, {
      pointToLayer: (feature, latlng) =>
        L.circleMarker(latlng, {
          radius: 5.5,
          fillColor: feature.properties.within_400m ? '#16a34a' : '#7c3aed',
          color: '#ffffff',
          weight: 1.5,
          fillOpacity: 0.9,
        }),
      onEachFeature: (feature, layer) => {
        const p = feature.properties;
        layer.bindPopup(`
          <div style="min-width:200px; font-size:13px;">
            <strong>${p.name}</strong><br/>
            <div>Kecamatan: ${p.kecamatan}</div>
            <div>Jarak ke Halte: <b>${formatNumberID(p.distance_m)} m</b> (${p.nearest_halte || '-'})</div>
          </div>
        `);
      },
    });
    if (document.getElementById('chk-point').checked) {
      layerGroups.point.addTo(map);
    }
  }

  function renderTerjangkau() {
    if (layerGroups.terjangkau) map.removeLayer(layerGroups.terjangkau);
    layerGroups.terjangkau = L.geoJSON(rawData.sekolah_terjangkau, {
      pointToLayer: (_f, latlng) =>
        L.circleMarker(latlng, {
          radius: 8,
          fillColor: '#2563eb',
          color: '#ffffff',
          weight: 2.5,
          fillOpacity: 0.95,
        }),
      onEachFeature: (feature, layer) => {
        const p = feature.properties;
        layer.bindPopup(`
          <div style="min-width:210px; font-size:13px;">
            <strong style="color:#1d4ed8;">${p.name}</strong><br/>
            <span>Hasil Intersection Buffer 400 m (QGIS)</span>
            <hr style="margin:6px 0; border:none; border-top:1px solid #e2e8f0;"/>
            <div>Halte Melayani: <b>${p.Nama_Halte}</b></div>
            <div>Koridor: ${p.Koridor_La}</div>
            <div>Kecamatan: ${p.Kecamatan}</div>
          </div>
        `);
      },
    });
    if (document.getElementById('chk-terjangkau').checked) {
      layerGroups.terjangkau.addTo(map);
    }
  }

  async function initMap() {
    map = L.map('map-canvas', {
      center: [-7.005, 110.42],
      zoom: 12,
    });

    basemaps = {
      osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }),
      carto: L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap &copy; CARTO',
      }),
      esri: L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: 'Tiles &copy; Esri',
        }
      ),
    };
    currentBasemap = basemaps.osm.addTo(map);

    const [summaryRes, batasRes, bufferRes, halteRes, polyRes, pointRes, terRes] = await Promise.all([
      fetch('api-data/summary.json'),
      fetch('api-data/layers/batas.json'),
      fetch('api-data/layers/buffer.json'),
      fetch('api-data/layers/halte.json'),
      fetch('api-data/layers/sekolah_poly.json'),
      fetch('api-data/layers/sekolah_point.json'),
      fetch('api-data/layers/sekolah_terjangkau.json'),
    ]);

    summaryData = await summaryRes.json();
    rawData.batas = await batasRes.json();
    rawData.buffer = await bufferRes.json();
    rawData.halte = await halteRes.json();
    rawData.sekolah_poly = await polyRes.json();
    rawData.sekolah_point = await pointRes.json();
    rawData.sekolah_terjangkau = await terRes.json();

    // Populate kecamatan selector
    const kecSelect = document.getElementById('select-kecamatan');
    summaryData.kecamatan
      .slice()
      .sort((a, b) => a.Kecamatan.localeCompare(b.Kecamatan))
      .forEach((k) => {
        const opt = document.createElement('option');
        opt.value = k.Kecamatan;
        opt.textContent = k.Kecamatan;
        kecSelect.appendChild(opt);
      });

    renderBatas();
    renderBuffer();
    renderSekolahPoly();
    renderSekolahPoint();
    renderHalte('ALL');
    renderTerjangkau();
    updateSidebarStats('ALL');

    if (layerGroups.batas) {
      map.fitBounds(layerGroups.batas.getBounds(), { padding: [16, 16] });
    }

    // Bind controls
    document.getElementById('select-basemap').addEventListener('change', (e) => {
      if (currentBasemap) map.removeLayer(currentBasemap);
      currentBasemap = basemaps[e.target.value].addTo(map);
    });

    document.getElementById('select-koridor').addEventListener('change', (e) => {
      renderHalte(e.target.value);
    });

    kecSelect.addEventListener('change', (e) => {
      const name = e.target.value;
      updateSidebarStats(name);
      if (name === 'ALL') {
        map.fitBounds(layerGroups.batas.getBounds(), { padding: [16, 16] });
        return;
      }
      layerGroups.batas.eachLayer((lyr) => {
        if (lyr.feature.properties.WADMKC === name) {
          map.fitBounds(lyr.getBounds(), { padding: [30, 30] });
          lyr.openPopup();
        }
      });
    });

    const toggleMap = [
      ['chk-batas', 'batas'],
      ['chk-buffer', 'buffer'],
      ['chk-halte', 'halte'],
      ['chk-poly', 'poly'],
      ['chk-point', 'point'],
      ['chk-terjangkau', 'terjangkau'],
    ];
    toggleMap.forEach(([id, key]) => {
      document.getElementById(id).addEventListener('change', (e) => {
        const grp = layerGroups[key];
        if (!grp) return;
        if (e.target.checked) grp.addTo(map);
        else map.removeLayer(grp);
      });
    });

    document.getElementById('btn-reset-map').addEventListener('click', () => {
      kecSelect.value = 'ALL';
      document.getElementById('select-koridor').value = 'ALL';
      renderHalte('ALL');
      updateSidebarStats('ALL');
      map.fitBounds(layerGroups.batas.getBounds(), { padding: [16, 16] });
    });
  }

  document.addEventListener('DOMContentLoaded', initMap);
})();
