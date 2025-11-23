const BASE = (function(){
  try { return window.BASE_URL || location.origin; } catch(e) { return location.origin; }
})();

document.getElementById('base-url').textContent = BASE;

const $loading = document.getElementById('loading');
const $empty = document.getElementById('empty');
const $table = document.getElementById('table');
const $tbody = document.getElementById('tbody');
const $submit = document.getElementById('submit');
const $url = document.getElementById('url');
const $code = document.getElementById('code');
const $urlError = document.getElementById('url-error');
const $codeError = document.getElementById('code-error');
const $success = document.getElementById('create-success');
const $createdLink = document.getElementById('created-link');
const $search = document.getElementById('search');
const $sort = document.getElementById('sort');

let links = [];
let loading = false;

function showError(el, msg) { el.textContent = msg; el.classList.remove('hidden'); }
function hideError(el) { el.classList.add('hidden'); el.textContent = ''; }

function validateLocalUrl(val) {
  try { const u = new URL(val); return ['http:', 'https:'].includes(u.protocol); } catch(e){ return false; }
}

async function fetchLinks() {
  $loading.classList.remove('hidden');
  $table.classList.add('hidden');
  $empty.classList.add('hidden');
  try {
    const res = await fetch('/api/links');
    links = await res.json();
    renderTable();
  } catch (err) {
    $loading.textContent = 'Failed to load links';
  }
}

function renderTable() {
  $loading.classList.add('hidden');
  if (!links.length) { $empty.classList.remove('hidden'); $table.classList.add('hidden'); return; }
  $tbody.innerHTML = '';

  let out = links.slice();
  const q = $search.value.trim().toLowerCase();
  if (q) out = out.filter(l => l.code.toLowerCase().includes(q) || l.url.toLowerCase().includes(q));

  const sort = $sort.value;
  if (sort === 'clicks_desc') out.sort((a,b)=>b.clicks - a.clicks);
  else if (sort === 'created_desc') out.sort((a,b)=> new Date(b.created_at) - new Date(a.created_at));
  else if (sort === 'code_asc') out.sort((a,b)=> a.code.localeCompare(b.code));

  out.forEach(l => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-white';
    tr.innerHTML = `
      <td class="px-3 py-2 align-top"><a class="text-blue-600 font-mono" href="/code/${l.code}">${l.code}</a></td>
      <td class="px-3 py-2 align-top max-w-[40ch] truncate"><a class="text-blue-600" href="${l.url}">${l.url}</a></td>
      <td class="px-3 py-2 align-top">${l.clicks}</td>
      <td class="px-3 py-2 align-top">${l.last_clicked || '—'}</td>
      <td class="px-3 py-2 align-top">
        <div class="flex gap-2">
          <button class="copy-btn bg-gray-100 px-2 py-1 rounded text-sm" data-code="${l.code}" data-url="${l.url}">Copy</button>
          <a class="text-sm text-blue-600" href="/code/${l.code}">Stats</a>
          <button class="delete-btn bg-red-600 text-white px-2 py-1 rounded text-sm" data-code="${l.code}">Delete</button>
        </div>
      </td>
    `;
    $tbody.appendChild(tr);
  });

  // attach handlers
  document.querySelectorAll('.delete-btn').forEach(b=> b.addEventListener('click', onDelete));
  document.querySelectorAll('.copy-btn').forEach(b=> b.addEventListener('click', onCopy));

  $table.classList.remove('hidden');
  $empty.classList.add('hidden');
}

async function onDelete(e){
  const code = e.currentTarget.dataset.code;
  if (!confirm('Delete link ' + code + '?')) return;
  try {
    const res = await fetch(`/api/links/${code}`, { method: 'DELETE' });
    if (res.status === 404) { alert('Not found'); return; }
    await fetchLinks();
  } catch (err) { alert('Delete failed'); }
}

async function onCopy(e){
  const url = e.currentTarget.dataset.url;
  try { await navigator.clipboard.writeText(url); alert('Copied URL'); } catch (err) { alert('Copy failed'); }
}

document.getElementById('create-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  hideError($urlError); hideError($codeError); $success.classList.add('hidden');
  const urlVal = $url.value.trim();
  const codeVal = $code.value.trim();
  if (!urlVal) return showError($urlError, 'URL required');
  if (!validateLocalUrl(urlVal)) return showError($urlError, 'Invalid URL');
  if (codeVal && !/^[A-Za-z0-9]{6,8}$/.test(codeVal)) return showError($codeError, 'Code must match [A-Za-z0-9]{6,8}');

  $submit.disabled = true;
  try {
    const res = await fetch('/api/links', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ url: urlVal, code: codeVal || undefined }) });
    if (res.status === 409) { showError($codeError, 'Code already exists'); return; }
    if (!res.ok) { const j = await res.json().catch(()=>({})); showError($urlError, j.error || 'Failed'); return; }
    const j = await res.json();
    $success.classList.remove('hidden');
    $createdLink.innerHTML = `<a class=\"text-blue-600\" href=\"/${j.code}\">${BASE}/${j.code}</a>`;
    $url.value = ''; $code.value = '';
    await fetchLinks();
  } catch (err) { showError($urlError, 'Failed to create'); }
  finally { $submit.disabled = false; }
});

$search.addEventListener('input', renderTable);
$sort.addEventListener('change', renderTable);

fetchLinks();
