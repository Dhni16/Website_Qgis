(function () {
  const LOCAL_STORAGE_KEY = 'webgis_brt_contact_messages';
  const isLocalBackend =
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    window.location.protocol !== 'file:';

  function getLocalMessages() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  async function refreshCount() {
    const countEl = document.getElementById('msg-count');
    if (!countEl) return;

    if (isLocalBackend) {
      try {
        const res = await fetch('/api/messages/count');
        if (res.ok) {
          const data = await res.json();
          countEl.textContent = data.count;
          return;
        }
      } catch {
        // fallback below
      }
    }
    countEl.textContent = getLocalMessages().length;
  }

  function showAlert(type, htmlMessage) {
    const el = document.getElementById('form-alert');
    el.className = 'alert ' + type;
    el.innerHTML = htmlMessage;
  }

  function saveStaticFallback(payload) {
    const list = getLocalMessages();
    const entry = {
      id: `MSG-${Date.now()}`,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    list.unshift(entry);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore storage quota errors
    }
    return entry;
  }

  document.addEventListener('DOMContentLoaded', () => {
    refreshCount();

    const form = document.getElementById('contact-form');
    const btn = document.getElementById('btn-submit');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      btn.disabled = true;
      btn.textContent = 'Mengirim...';

      const payload = {
        nama: document.getElementById('nama').value.trim(),
        email: document.getElementById('email').value.trim(),
        instansi: document.getElementById('instansi').value.trim(),
        topik: document.getElementById('topik').value,
        pesan: document.getElementById('pesan').value.trim(),
      };

      if (!payload.nama || !payload.email || !payload.pesan) {
        showAlert('error', 'Nama lengkap, alamat email, dan isi pesan wajib diisi.');
        btn.disabled = false;
        btn.textContent = 'Kirim Pesan ke Penulis';
        return;
      }

      let handledByNode = false;
      if (isLocalBackend) {
        try {
          const res = await fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) {
            showAlert('error', data.error || 'Gagal mengirim pesan.');
          } else {
            showAlert('success', `${data.message} (ID: ${data.id})`);
            form.reset();
            refreshCount();
          }
          handledByNode = true;
        } catch {
          handledByNode = false;
        }
      }

      if (!handledByNode) {
        const entry = saveStaticFallback(payload);
        const subject = encodeURIComponent(`[WebGIS BRT Semarang] ${payload.topik} - ${payload.nama}`);
        const body = encodeURIComponent(
          `Nama: ${payload.nama}\nEmail: ${payload.email}\nInstansi: ${payload.instansi || '-'}\nTopik: ${payload.topik}\n\nPesan:\n${payload.pesan}`
        );
        const mailtoHref = `mailto:24670116@upgrismg.ac.id?subject=${subject}&body=${body}`;
        showAlert(
          'success',
          `Pesan tersimpan di peramban Anda (ID: ${entry.id}). Karena situs berjalan di hosting statis GitHub Pages, silakan klik <a href="${mailtoHref}" style="font-weight:700; text-decoration:underline;">Kirim via Email Penulis</a> untuk meneruskannya ke 24670116@upgrismg.ac.id.`
        );
        form.reset();
        refreshCount();
      }

      btn.disabled = false;
      btn.textContent = 'Kirim Pesan ke Penulis';
    });

    const copyBtn = document.getElementById('btn-copy-cite');
    copyBtn.addEventListener('click', async () => {
      const text = document.getElementById('citation-text').innerText.trim();
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = 'Sitasi Disalin!';
        setTimeout(() => {
          copyBtn.textContent = 'Salin Teks Sitasi';
        }, 2000);
      } catch {
        copyBtn.textContent = 'Pilih & Salin Manual';
      }
    });
  });
})();
