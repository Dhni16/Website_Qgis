(function () {
  let kecamatanRows = [];
  let sortState = { key: 'Kepadatan_Jiwa_km2', asc: false };

  function renderCharts(summary) {
    const sortedByDensity = summary.kecamatan
      .slice()
      .sort((a, b) => b.Kepadatan_Jiwa_km2 - a.Kepadatan_Jiwa_km2);

    const labels = sortedByDensity.map((r) => r.Kecamatan);

    // 1. Kepadatan Penduduk vs Jumlah Halte BRT
    new Chart(document.getElementById('chart-density-halte'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Kepadatan (jiwa/km²)',
            data: sortedByDensity.map((r) => r.Kepadatan_Jiwa_km2),
            backgroundColor: sortedByDensity.map((r) =>
              r.Kepadatan_Jiwa_km2 > 10000
                ? 'rgba(189, 0, 38, 0.82)'
                : r.Kepadatan_Jiwa_km2 >= 5000
                ? 'rgba(253, 141, 60, 0.85)'
                : 'rgba(234, 179, 8, 0.78)'
            ),
            yAxisID: 'y',
            borderRadius: 4,
          },
          {
            label: 'Jumlah Halte BRT',
            data: sortedByDensity.map((r) => r.Halte_BRT_Count),
            type: 'line',
            borderColor: '#0b2545',
            backgroundColor: '#0b2545',
            borderWidth: 2.5,
            pointRadius: 4,
            yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom' } },
        scales: {
          x: { ticks: { maxRotation: 45, minRotation: 35, font: { size: 10 } } },
          y: {
            type: 'linear',
            position: 'left',
            title: { display: true, text: 'Jiwa / km²' },
          },
          y1: {
            type: 'linear',
            position: 'right',
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'Halte (titik)' },
            suggestedMax: 6,
          },
        },
      },
    });

    // 2. Persentase Keterjangkauan 400m vs 800m
    new Chart(document.getElementById('chart-reachability'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Terjangkau ≤ 400 m (%)',
            data: sortedByDensity.map((r) => r.Persen_OSM_400m),
            backgroundColor: 'rgba(15, 118, 110, 0.88)',
            borderRadius: 4,
          },
          {
            label: 'Terjangkau ≤ 800 m (%)',
            data: sortedByDensity.map((r) => r.Persen_OSM_800m),
            backgroundColor: 'rgba(245, 158, 11, 0.82)',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          x: { ticks: { maxRotation: 45, minRotation: 35, font: { size: 10 } } },
          y: {
            beginAtZero: true,
            max: 100,
            title: { display: true, text: 'Persentase (%)' },
          },
        },
      },
    });

    // 3. Komposisi Jenjang Sekolah BPS 2024
    const bySchool = summary.kecamatan.slice().sort((a, b) => b.Total_Sekolah - a.Total_Sekolah);
    new Chart(document.getElementById('chart-school-levels'), {
      type: 'bar',
      data: {
        labels: bySchool.map((r) => r.Kecamatan),
        datasets: [
          { label: 'SD / MI', data: bySchool.map((r) => r.Jml_SD_MI), backgroundColor: '#0b2545' },
          { label: 'SMP / MTs', data: bySchool.map((r) => r.Jml_SMP_MTs), backgroundColor: '#0d9488' },
          { label: 'SMA / SMK / MA', data: bySchool.map((r) => r.Jml_SMA_SMK_MA), backgroundColor: '#c81d25' },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          x: { stacked: true, ticks: { maxRotation: 45, minRotation: 35, font: { size: 10 } } },
          y: { stacked: true, title: { display: true, text: 'Jumlah Sekolah' } },
        },
      },
    });

    // 4. Frekuensi Koridor pada 42 Halte Sampel
    new Chart(document.getElementById('chart-corridors'), {
      type: 'bar',
      data: {
        labels: Object.keys(summary.corridor_counts),
        datasets: [
          {
            label: 'Jumlah Halte Sampel Dilayani',
            data: Object.values(summary.corridor_counts),
            backgroundColor: 'rgba(200, 29, 37, 0.85)',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, title: { display: true, text: 'Jumlah Halte Sampel' } },
        },
      },
    });

    // 5. Scatter: Kepadatan Penduduk vs Persentase Terjangkau <= 400 m
    new Chart(document.getElementById('chart-scatter'), {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Tinggi (> 10.000 jiwa/km²)',
            data: summary.kecamatan
              .filter((r) => r.Kepadatan_Jiwa_km2 > 10000)
              .map((r) => ({ x: r.Kepadatan_Jiwa_km2, y: r.Persen_OSM_400m, kec: r.Kecamatan, halte: r.Halte_BRT_Count })),
            backgroundColor: '#bd0026',
            pointRadius: 7,
          },
          {
            label: 'Sedang (5.000–10.000 jiwa/km²)',
            data: summary.kecamatan
              .filter((r) => r.Kepadatan_Jiwa_km2 >= 5000 && r.Kepadatan_Jiwa_km2 <= 10000)
              .map((r) => ({ x: r.Kepadatan_Jiwa_km2, y: r.Persen_OSM_400m, kec: r.Kecamatan, halte: r.Halte_BRT_Count })),
            backgroundColor: '#fd8d3c',
            pointRadius: 7,
          },
          {
            label: 'Rendah (< 5.000 jiwa/km²)',
            data: summary.kecamatan
              .filter((r) => r.Kepadatan_Jiwa_km2 < 5000)
              .map((r) => ({ x: r.Kepadatan_Jiwa_km2, y: r.Persen_OSM_400m, kec: r.Kecamatan, halte: r.Halte_BRT_Count })),
            backgroundColor: '#eab308',
            pointRadius: 7,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const raw = ctx.raw;
                return `${raw.kec}: ${formatNumberID(raw.x, 1)} jiwa/km², ${formatNumberID(raw.y, 1)}% (Halte: ${raw.halte})`;
              },
            },
          },
        },
        scales: {
          x: { title: { display: true, text: 'Kepadatan Penduduk (jiwa/km²)' } },
          y: { beginAtZero: true, max: 40, title: { display: true, text: 'Terjangkau ≤ 400 m (%)' } },
        },
      },
    });

    // 6. Porsi Penduduk Kota vs Keterjangkauan per Kelas Kepadatan
    const ds = summary.density_summary;
    const totalPop = summary.total_penduduk_ribu || 1;
    new Chart(document.getElementById('chart-density-gap'), {
      type: 'bar',
      data: {
        labels: ['Tinggi (> 10 rb)', 'Sedang (5–10 rb)', 'Rendah (< 5 rb)'],
        datasets: [
          {
            label: 'Porsi Penduduk Kota (%)',
            data: ds.map((d) => Number(((d.total_penduduk_ribu / totalPop) * 100).toFixed(1))),
            backgroundColor: '#475569',
            borderRadius: 4,
          },
          {
            label: 'Sekolah OSM ≤ 400 m (%)',
            data: ds.map((d) => d.persen_400m),
            backgroundColor: '#0f766e',
            borderRadius: 4,
          },
          {
            label: 'Sekolah OSM ≤ 800 m (%)',
            data: ds.map((d) => d.persen_800m),
            backgroundColor: '#f59e0b',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: {
          y: { beginAtZero: true, max: 75, title: { display: true, text: 'Persentase (%)' } },
        },
      },
    });
  }

  function setupChartDownloads() {
    document.querySelectorAll('.btn-dl-chart').forEach((btn) => {
      btn.addEventListener('click', () => {
        const canvasId = btn.getAttribute('data-canvas');
        const filename = btn.getAttribute('data-filename') || 'grafik.png';
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        // Render white background behind transparent chart canvas before export
        const temp = document.createElement('canvas');
        temp.width = canvas.width;
        temp.height = canvas.height;
        const ctx = temp.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, temp.width, temp.height);
        ctx.drawImage(canvas, 0, 0);

        const link = document.createElement('a');
        link.download = filename;
        link.href = temp.toDataURL('image/png');
        link.click();
      });
    });
  }

  function renderTable() {
    const query = (document.getElementById('search-kec').value || '').toLowerCase().trim();
    const densFilter = document.getElementById('filter-density').value;

    const filtered = kecamatanRows
      .filter((r) => {
        const matchQuery = !query || r.Kecamatan.toLowerCase().includes(query);
        const matchDens =
          densFilter === 'ALL' || r.Klasifikasi_Kepadatan.toLowerCase().startsWith(densFilter.toLowerCase());
        return matchQuery && matchDens;
      })
      .sort((a, b) => {
        const va = a[sortState.key];
        const vb = b[sortState.key];
        if (typeof va === 'string') {
          return sortState.asc ? va.localeCompare(vb) : vb.localeCompare(va);
        }
        return sortState.asc ? va - vb : vb - va;
      });

    const tbody = document.getElementById('table-kecamatan-body');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="11">Tidak ada kecamatan yang sesuai filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((r) => {
        let badge = 'badge-low';
        let shortCls = 'Rendah';
        if (r.Klasifikasi_Kepadatan.startsWith('Tinggi')) {
          badge = 'badge-high';
          shortCls = 'Tinggi';
        } else if (r.Klasifikasi_Kepadatan.startsWith('Sedang')) {
          badge = 'badge-mid';
          shortCls = 'Sedang';
        }

        return `
          <tr>
            <td><strong>${r.Kecamatan}</strong></td>
            <td class="num">${formatNumberID(r.Luas_km2, 2)}</td>
            <td class="num">${formatNumberID(r.Penduduk_Ribu, 2)}</td>
            <td class="num">${formatNumberID(r.Kepadatan_Jiwa_km2, 2)}</td>
            <td><span class="badge ${badge}">${shortCls}</span></td>
            <td class="num">${formatNumberID(r.Panjang_Jalan_km, 2)}</td>
            <td class="num">${formatNumberID(r.Total_Sekolah)}</td>
            <td class="num">${r.Halte_BRT_Count}</td>
            <td class="num">${r.OSM_Fasilitas_Total}</td>
            <td class="num"><strong>${r.OSM_Terjangkau_400m}</strong> (${formatNumberID(r.Persen_OSM_400m, 1)}%)</td>
            <td class="num"><strong>${r.OSM_Terjangkau_800m}</strong> (${formatNumberID(r.Persen_OSM_800m, 1)}%)</td>
          </tr>
        `;
      })
      .join('');
  }

  async function initDataPage() {
    try {
      const res = await fetch('api-data/summary.json');
      const summary = await res.json();
      kecamatanRows = summary.kecamatan;
      renderCharts(summary);
      setupChartDownloads();
      renderTable();

      document.getElementById('search-kec').addEventListener('input', renderTable);
      document.getElementById('filter-density').addEventListener('change', renderTable);
      document.querySelectorAll('th.sortable').forEach((th) => {
        th.addEventListener('click', () => {
          const key = th.getAttribute('data-key');
          if (sortState.key === key) {
            sortState.asc = !sortState.asc;
          } else {
            sortState.key = key;
            sortState.asc = false;
          }
          renderTable();
        });
      });
    } catch (err) {
      console.error('Gagal memuat halaman data:', err);
    }
  }

  document.addEventListener('DOMContentLoaded', initDataPage);
})();
