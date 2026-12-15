(function () {
  function initNavigation() {
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    document.querySelectorAll('.nav-links a').forEach((link) => {
      const target = link.getAttribute('data-route');
      if (
        (currentPath === '/' || currentPath === '/home' || currentPath === '/index.html') &&
        target === '/'
      ) {
        link.classList.add('active');
      } else if (target !== '/' && currentPath.startsWith(target)) {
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
