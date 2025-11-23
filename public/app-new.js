// TinyLink Frontend
(function() {
  'use strict';
  
  const BASE = location.origin;
  let links = [];

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    console.log('TinyLink initialized');
    const baseEl = document.getElementById('base-url');
    if (baseEl) baseEl.textContent = BASE;

    const form = document.getElementById('create-form');
    const submitBtn = document.getElementById('submit');
    
    if (form) form.onsubmit = function(e) { e.preventDefault(); handleCreate(); return false; };
    if (submitBtn) submitBtn.onclick = function(e) { e.preventDefault(); handleCreate(); return false; };
    
    const searchInput = document.getElementById('search');
    const sortSelect = document.getElementById('sort');
    if (searchInput) searchInput.oninput = renderTable;
    if (sortSelect) sortSelect.onchange = renderTable;

    fetchLinks();
  }

  async function fetchLinks() {
    console.log('Fetching links...');
    const loading = document.getElementById('loading');
    const table = document.getElementById('table');
    const empty = document.getElementById('empty');

    if (loading) loading.classList.remove('hidden');
    if (table) table.classList.add('hidden');
    if (empty) empty.classList.add('hidden');

    try {
      const res = await fetch('/api/links');
      if (!res.ok) throw new Error('Failed');
      links = await res.json();
      console.log('Loaded:', links.length, 'links');
      renderTable();
    } catch (err) {
      console.error('Error:', err);
      if (loading) loading.innerHTML = '<p class="text-red-600 font-semibold">Error loading links</p>';
    }
  }

  function renderTable() {
    const loading = document.getElementById('loading');
    const table = document.getElementById('table');
    const empty = document.getElementById('empty');
    const tbody = document.getElementById('tbody');

    if (loading) loading.classList.add('hidden');

    if (!links || links.length === 0) {
      if (empty) empty.classList.remove('hidden');
      if (table) table.classList.add('hidden');
      return;
    }

    if (empty) empty.classList.add('hidden');
    if (!tbody) return;

    const searchInput = document.getElementById('search');
    const sortSelect = document.getElementById('sort');
    let filtered = links.slice();
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    if (query) filtered = filtered.filter(l => l.code.toLowerCase().includes(query) || l.url.toLowerCase().includes(query));

    const sortVal = sortSelect ? sortSelect.value : 'created_desc';
    if (sortVal === 'clicks_desc') filtered.sort((a,b) => b.clicks - a.clicks);
    else if (sortVal === 'created_desc') filtered.sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
    else if (sortVal === 'code_asc') filtered.sort((a,b) => a.code.localeCompare(b.code));

    tbody.innerHTML = '';
    filtered.forEach(link => {
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-indigo-50 transition-all duration-200';
      const shortUrl = BASE + '/' + link.code;
      
      tr.innerHTML = 
        '<td class="px-4 py-4"><a class="text-indigo-600 hover:text-indigo-800 font-mono font-bold text-lg" href="/code/' + link.code + '">' + link.code + '</a></td>' +
        '<td class="px-4 py-4 max-w-md"><a class="text-gray-700 hover:text-indigo-600 truncate block transition-colors font-medium" href="' + link.url + '" target="_blank" title="' + link.url + '">' + link.url + '</a></td>' +
        '<td class="px-4 py-4"><span class="inline-flex items-center px-4 py-2 rounded-full text-sm font-bold bg-gradient-to-r from-green-400 to-emerald-500 text-white shadow-md">' + link.clicks + ' clicks</span></td>' +
        '<td class="px-4 py-4 text-gray-600 text-sm font-medium">' + (link.last_clicked ? new Date(link.last_clicked).toLocaleString() : 'Never') + '</td>' +
        '<td class="px-4 py-4"><div class="flex gap-2 flex-wrap">' +
        '<button class="copy-btn bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105">Copy</button>' +
        '<a class="inline-block bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105" href="/code/' + link.code + '">Stats</a>' +
        '<button class="delete-btn bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105">Delete</button>' +
        '</div></td>';
      
      const copyBtn = tr.querySelector('.copy-btn');
      const deleteBtn = tr.querySelector('.delete-btn');
      copyBtn.onclick = function() { copyText(shortUrl); };
      deleteBtn.onclick = function() { deleteLink(link.code); };
      
      tbody.appendChild(tr);
    });

    if (table) table.classList.remove('hidden');
  }

  async function handleCreate() {
    console.log('Creating...');
    const urlInput = document.getElementById('url');
    const codeInput = document.getElementById('code');
    const submitBtn = document.getElementById('submit');
    const urlError = document.getElementById('url-error');
    const codeError = document.getElementById('code-error');
    const success = document.getElementById('create-success');
    const createdLink = document.getElementById('created-link');

    if (urlError) urlError.classList.add('hidden');
    if (codeError) codeError.classList.add('hidden');
    if (success) success.classList.add('hidden');

    const url = urlInput ? urlInput.value.trim() : '';
    const code = codeInput ? codeInput.value.trim() : '';

    if (!url) { showError(urlError, 'URL is required'); return; }
    try { new URL(url); } catch(e) { showError(urlError, 'Please enter a valid URL'); return; }
    if (code && !/^[A-Za-z0-9]{6,8}$/.test(code)) { showError(codeError, 'Code must be 6-8 alphanumeric characters'); return; }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating...';
    }

    try {
      const res = await fetch('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, code: code || undefined })
      });

      if (res.status === 409) { 
        showError(codeError, 'This code already exists'); 
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Create Link'; }
        return; 
      }
      
      if (!res.ok) { 
        showError(urlError, 'Failed to create link'); 
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Create Link'; }
        return; 
      }

      const result = await res.json();
      console.log('Created:', result);

      if (success && createdLink) {
        createdLink.innerHTML = '<a class="text-indigo-600 hover:text-indigo-800 font-bold underline" href="/' + result.code + '">' + BASE + '/' + result.code + '</a>';
        success.classList.remove('hidden');
      }

      if (urlInput) urlInput.value = '';
      if (codeInput) codeInput.value = '';
      await fetchLinks();
    } catch (err) {
      console.error('Error:', err);
      showError(urlError, 'Network error. Please try again.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Link';
      }
    }
  }

  async function deleteLink(code) {
    if (!confirm('Delete link "' + code + '"? This action cannot be undone.')) return;
    try {
      const res = await fetch('/api/links/' + code, { method: 'DELETE' });
      if (res.ok) await fetchLinks();
      else alert('Failed to delete link');
    } catch (err) { alert('Error deleting link'); }
  }

  function copyText(text) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text)
        .then(() => {
          const toast = document.createElement('div');
          toast.className = 'fixed top-4 right-4 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-6 py-4 rounded-xl shadow-2xl font-bold z-50 animate-bounce border-2 border-white';
          toast.textContent = 'Copied to clipboard!';
          document.body.appendChild(toast);
          setTimeout(() => toast.remove(), 2000);
        })
        .catch(() => alert('Failed to copy'));
    } else {
      const t = document.createElement('textarea');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      document.body.removeChild(t);
      alert('Copied to clipboard!');
    }
  }

  function showError(el, msg) {
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }
})();
