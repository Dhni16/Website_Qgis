(function () {
  async function refreshCount() {
    try {
      const res = await fetch('/api/messages/count');
      if (!res.ok) return;
      const data = await res.json();
      document.getElementById('msg-count').textContent = data.count;
    } catch {
      // ignore
    }
  }

  function showAlert(type, text) {
    const el = document.getElementById('form-alert');
    el.className = 'alert ' + type;
    el.textContent = text;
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
        nama: document.getElementById('nama').value,
        email: document.getElementById('email').value,
        instansi: document.getElementById('instansi').value,
        topik: document.getElementById('topik').value,
        pesan: document.getElementById('pesan').value,
      };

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
      } catch (err) {
        showAlert('error', 'Terjadi kesalahan jaringan saat menghubungi server.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Kirim Pesan ke Peneliti';
      }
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
