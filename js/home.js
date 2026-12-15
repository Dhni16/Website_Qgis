(function () {
  async function loadSummary() {
    try {
      const res = await fetch('api-data/summary.json');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();

      document.getElementById('kpi-kecamatan').textContent = data.jumlah_kecamatan;
      document.getElementById('kpi-luas').textContent = formatNumberID(data.total_luas_km2, 2);
      document.getElementById('kpi-penduduk').textContent = formatNumberID(data.total_penduduk_ribu, 2);
      document.getElementById('kpi-halte').textContent = data.total_halte_sampel + ' Halte';
      document.getElementById('kpi-reach-400').textContent = formatNumberID(data.persen_osm_400m, 1) + '%';
      document.getElementById('kpi-osm-400').textContent = formatNumberID(data.total_osm_400m);
      document.getElementById('kpi-osm-total').textContent = formatNumberID(data.total_osm_poligon);
      document.getElementById('kpi-reach-800').textContent = formatNumberID(data.persen_osm_800m, 1) + '%';
      document.getElementById('kpi-osm-800').textContent = formatNumberID(data.total_osm_800m);

      const tbody = document.getElementById('density-summary-body');
      tbody.innerHTML = data.density_summary
        .map((row) => {
          let badgeClass = 'badge-low';
          if (row.kelas.startsWith('Tinggi')) badgeClass = 'badge-high';
          else if (row.kelas.startsWith('Sedang')) badgeClass = 'badge-mid';
          return `
            <tr>
              <td><span class="badge ${badgeClass}">${row.kelas}</span></td>
              <td class="num">${row.jumlah_kecamatan}</td>
              <td class="num">${formatNumberID(row.total_penduduk_ribu, 2)}</td>
              <td class="num">${row.total_halte}</td>
              <td class="num">${formatNumberID(row.total_sekolah_bps)}</td>
              <td class="num">${formatNumberID(row.osm_total)}</td>
              <td class="num"><strong>${row.osm_400m}</strong> (${formatNumberID(row.persen_400m, 1)}%)</td>
              <td class="num"><strong>${row.osm_800m}</strong> (${formatNumberID(row.persen_800m, 1)}%)</td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      console.error('Gagal memuat ringkasan:', err);
    }
  }

  document.addEventListener('DOMContentLoaded', loadSummary);
})();
