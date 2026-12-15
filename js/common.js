(function () {
  function initNavigation() {
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const lastSeg = cleanPath.split('/').pop() || 'index.html';
    const currentFile =
      lastSeg === '' || lastSeg === 'home' || lastSeg === 'Website_Qgis'
        ? 'index.html'
        : lastSeg.endsWith('.html')
        ? lastSeg
        : lastSeg + '.html';

    document.querySelectorAll('.nav-links a').forEach((link) => {
      const target = link.getAttribute('data-route') || link.getAttribute('href');
      if (target === currentFile) {
        link.classList.add('active');
      }
    });

    const toggle = document.getElementById('nav-toggle');
    const navList = document.getElementById('nav-links');
    if (toggle && navList) {
      toggle.addEventListener('click', () => {
        navList.classList.toggle('open');
      });
    }
  }

  window.formatNumberID = function (num, decimals = 0) {
    if (num === null || num === undefined || Number.isNaN(Number(num))) return '-';
    return Number(num).toLocaleString('id-ID', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  };

  document.addEventListener('DOMContentLoaded', initNavigation);
})();
