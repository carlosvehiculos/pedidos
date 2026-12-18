// Pedidos: apuntar en el ordenador, pasar al móvil con un QR, tachar en el local.
// Todo se guarda en el propio navegador (localStorage). Nada se envía a ningún servidor:
// los pedidos viajan dentro del QR, en la parte del enlace que va detrás de "#".
'use strict';

const VERSION = 4; // súbelo junto con el de sw.js
const SZ = ['S', 'M', 'L', 'XL', 'XXL'];
const DEFAULT_PRODUCTS = [
  ['sud', 'Sudadera', 1],
  ['sdvn', 'Camiseta SDV negra', 1],
  ['sdvb', 'Camiseta SDV blanca', 1],
  ['fta', 'Camiseta fútbol azul', 1],
  ['ftv', 'Camiseta fútbol verde', 1],
  ['brn', 'Camiseta BRANCA negra', 1],
  ['brb', 'Camiseta BRANCA blanca', 1],
  ['nav', 'Camiseta Club Navaja', 1],
  ['v1', 'Vinilo SINDICATO DE VIOLENCIA', 0],
  ['v2', 'Vinilo MANUAL DEL MANGURRIÁN', 0],
  ['v3', 'Vinilo 12 ATENTADOS', 0],
  ['v4', 'Vinilo DQLNSAANA', 0],
].map(([id, n, z]) => ({ id, n, z: !!z }));

// ---------- guardado ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('pd_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('pd_' + k, JSON.stringify(v)); } catch {} },
};
let products = store.get('products', DEFAULT_PRODUCTS);
let clients = store.get('clients', [{ name: '', items: [] }]);
let done = store.get('done', []);
let view = store.get('view', matchMedia('(max-width:700px)').matches ? 'list' : 'edit');
const save = () => { store.set('products', products); store.set('clients', clients); store.set('done', done); store.set('view', view); };

// ---------- utilidades ----------
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const prod = id => products.find(p => p.id == id);
const valid = it => it.q > 0 && prod(it.p) && (!prod(it.p).z || it.s);
const shortName = n => { const s = n.replace(/^Camiseta\s+/i, '').replace(/^Vinilo\s+/i, '') || n; return s[0].toUpperCase() + s.slice(1); };
const label = it => prod(it.p).n + (it.s ? ' ' + it.s : '') + (it.q > 1 ? ' ×' + it.q : '');
const orders = () => clients.map((c, i) => ({ i, name: c.name.trim(), items: c.items.filter(valid) })).filter(c => c.items.length);
function add(c, p, s, q = 1) { const f = c.items.find(x => x.p == p && x.s == s && x.q > 0); if (f) f.q += q; else c.items.push({ p, s, q }); }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); }

// ---------- vista: apuntar ----------
function drawEdit() {
  const head = `<thead><tr><th>Cliente</th>${products.map(p => `<th class="${p.z ? '' : 'v'}">${esc(shortName(p.n))}</th>`).join('')}<th></th></tr></thead>`;
  const rows = clients.map((c, i) => `<tr>
    <td class="n"><input id="n${i}" data-name="${i}" value="${esc(c.name)}" placeholder="Nombre del cliente" aria-label="Nombre del cliente ${i + 1}" autocomplete="off"></td>
    ${products.map(p => cell(c, i, p)).join('')}
    <td><button class="x" data-del="${i}" aria-label="Borrar fila ${i + 1}" title="Borrar fila">×</button></td></tr>`).join('');
  $('grid').innerHTML = head + '<tbody>' + rows + '</tbody>';
  const o = orders(), n = o.reduce((a, c) => a + c.items.reduce((b, it) => b + it.q, 0), 0);
  $('e-stat').textContent = o.length ? `${o.length} pedido${o.length > 1 ? 's' : ''} · ${n} artículo${n > 1 ? 's' : ''}` : 'Sin pedidos todavía';
}
function cell(c, i, p) {
  if (!p.z) {
    const it = c.items.find(x => x.p == p.id), cur = it ? String(it.q) : '';
    return `<td><select id="c${i}_${p.id}_0" data-cell="${i},${p.id}" class="${cur ? 'on' : ''}" aria-label="${esc(p.n)}">${['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].map(v => `<option value="${v}"${v == cur ? ' selected' : ''}>${v || '—'}</option>`).join('')}</select></td>`;
  }
  let u = c.items.filter(x => x.p == p.id).flatMap(x => Array(Math.max(x.q, 1)).fill(x.s));
  if (!u.length) u = [''];
  return `<td><div class="cell">${u.map((cur, k) => `<select id="c${i}_${p.id}_${k}" data-cell="${i},${p.id}" class="${cur ? 'on' : ''}" aria-label="${esc(p.n)}, unidad ${k + 1}">${['', ...SZ].map(v => `<option value="${v}"${v == cur ? ' selected' : ''}>${v || '—'}</option>`).join('')}</select>`).join('')}${u[u.length - 1] ? `<button class="more" data-more="${i},${p.id}" title="Añadir otra ${esc(p.n)}" aria-label="Añadir otra ${esc(p.n)}">+</button>` : ''}</div></td>`;
}
function addRow(focus = true) { clients.push({ name: '', items: [] }); save(); drawEdit(); if (focus) $('n' + (clients.length - 1)).focus(); }

$('grid').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.name != null) { clients[+t.dataset.name].name = t.value; save(); }
});
$('grid').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.name != null) return; // el nombre ya se guarda al escribir; no redibujar aquí o se pierde el clic siguiente
  if (!t.dataset.cell) return;
  const [i, p] = t.dataset.cell.split(','), c = clients[i], id = t.id;
  c.items = c.items.filter(x => x.p != p);
  if (!prod(p).z) { if (t.value) c.items.push({ p, s: '', q: +t.value }); }
  else t.closest('td').querySelectorAll('select').forEach(x => { if (x.value) add(c, p, x.value); });
  save(); drawEdit(); $(id)?.focus();
});
$('grid').addEventListener('keydown', e => {
  const t = e.target;
  if (e.key == 'Enter' && t.dataset.name != null) {
    e.preventDefault();
    const i = +t.dataset.name;
    if (i == clients.length - 1) addRow(); else $('n' + (i + 1)).focus();
  }
});
$('grid').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.more) {
    const [i, p] = b.dataset.more.split(',');
    clients[i].items.push({ p, s: '', q: 0 });
    drawEdit();
    const n = document.querySelectorAll(`[data-cell="${i},${p}"]`); n[n.length - 1]?.focus();
  }
  if (b.dataset.del) {
    const i = +b.dataset.del, c = clients[i];
    if (c.name || c.items.length) {
      if (b.dataset.armed != '1') { b.dataset.armed = '1'; b.textContent = '¿Borrar?'; b.style.fontSize = '13px'; b.style.color = 'var(--red)'; setTimeout(() => drawEdit(), 3000); return; }
    }
    clients.splice(i, 1); if (!clients.length) clients.push({ name: '', items: [] });
    save(); drawEdit();
  }
});
$('b-row').onclick = () => addRow();
$('b-new').onclick = e => {
  const b = e.currentTarget;
  if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = '¿Borrar todo? Pulsa otra vez'; setTimeout(() => { b.classList.remove('armed'); b.textContent = 'Nueva tanda'; }, 4000); return; }
  b.classList.remove('armed'); b.textContent = 'Nueva tanda';
  clients = [{ name: '', items: [] }]; done = []; save(); drawEdit(); $('n0').focus(); toast('Tabla vacía. Empieza la nueva tanda.');
};

// ---------- vista: lista para preparar ----------
function drawList() {
  const o = orders();
  const key = c => c.i + '|' + c.name;
  const nd = o.filter(c => done.includes(key(c))).length;
  $('l-stat').textContent = o.length ? `${nd} de ${o.length} hechos` : '';
  $('l-bar').style.width = o.length ? (100 * nd / o.length) + '%' : '0';
  $('l-clients').innerHTML = o.length ? o.map(c => {
    const k = key(c), d = done.includes(k);
    const merged = []; c.items.forEach(it => { const f = merged.find(x => x.p == it.p && x.s == it.s); if (f) f.q += it.q; else merged.push({ ...it }); });
    return `<label class="cl${d ? ' done' : ''}"><input type="checkbox" data-k="${esc(k)}"${d ? ' checked' : ''}><div><b>${esc(c.name || 'Sin nombre')}</b>${merged.map(it => `<span class="${prod(it.p).z ? 'ropa' : 'vinilo'}">${esc(label(it))}</span>`).join('')}</div></label>`;
  }).join('') : '<p class="empty">No hay pedidos.<br>Apúntalos en el ordenador y escanea el QR.</p>';
  // resumen por producto, en el orden de la tabla
  const tot = {};
  o.forEach(c => c.items.forEach(it => { (tot[it.p] ||= {})[it.s] = ((tot[it.p] || {})[it.s] || 0) + it.q; }));
  $('l-pick').innerHTML = products.filter(p => tot[p.id]).map(p => {
    const t = tot[p.id], parts = p.z ? SZ.filter(s => t[s]).map(s => `${s} ×${t[s]}`).join(' · ') : `×${t['']}`;
    return `<div class="pk"><span>${esc(p.n)}</span><strong>${parts}</strong></div>`;
  }).join('') || '<p class="empty">—</p>';
}
$('l-clients').addEventListener('change', e => {
  const k = e.target.dataset.k; if (k == null) return;
  done = e.target.checked ? [...done, k] : done.filter(x => x != k);
  save(); drawList();
});

// ---------- QR: codificar y decodificar ----------
function b64u(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); }
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

// Los pedidos se comprimen y se cifran con el PIN (AES-GCM, clave derivada con PBKDF2).
// Sin el PIN, el QR o el enlace no dejan ver nada.
const ITER = 300000;
async function keyFrom(pin, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(bytes, pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(pin, salt), bytes));
  const all = new Uint8Array(28 + ct.length); all.set(salt); all.set(iv, 16); all.set(ct, 28);
  return 'e' + b64u(all);
}
async function unseal(data, pin) {
  const b = unb64u(data.slice(1));
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, await keyFrom(pin, b.slice(0, 16)), b.slice(28)));
}

async function encode(pin) {
  const o = orders(), used = [];
  const idx = id => { let k = used.indexOf(id); if (k < 0) { used.push(id); k = used.length - 1; } return k; };
  const c = o.map(c => [c.name, c.items.flatMap(it => [idx(it.p), SZ.indexOf(it.s), it.q])]);
  const raw = new TextEncoder().encode(JSON.stringify({ v: 1, p: used.map(id => [prod(id).n, prod(id).z ? 1 : 0]), c }));
  let packed = new Uint8Array([0, ...raw]); // 0 = sin comprimir
  if (window.CompressionStream) {
    try { const z = await pipe(raw, new CompressionStream('deflate-raw')); if (z.length < raw.length) packed = new Uint8Array([1, ...z]); } catch {}
  }
  return { data: await seal(packed, pin), count: o.length };
}
async function unpack(bytes) {
  let body = bytes.slice(1);
  if (bytes[0] == 1) body = await pipe(body, new DecompressionStream('deflate-raw'));
  const d = JSON.parse(new TextDecoder().decode(body));
  const ids = d.p.map(([n, z]) => {
    let p = products.find(x => x.n == n);
    if (!p) { p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), n, z: !!z }; products.push(p); }
    return p.id;
  });
  return d.c.map(([name, f]) => {
    const items = [];
    for (let k = 0; k < f.length; k += 3) items.push({ p: ids[f[k]], s: f[k + 1] >= 0 ? SZ[f[k + 1]] : '', q: f[k + 2] });
    return { name, items };
  });
}

// ---------- ventana del PIN ----------
// askPin({title, sub, show, check}) -> devuelve el PIN o null si se cancela.
// check(pin) puede devolver un texto de error para que se vuelva a pedir.
function askPin({ title, sub, show = false, check }) {
  return new Promise(resolve => {
    const d = $('d-pin'), inp = $('pin-in'), err = $('pin-err');
    $('pin-title').textContent = title; $('pin-sub').textContent = sub;
    inp.type = show ? 'text' : 'password'; inp.value = ''; err.hidden = true;
    let busy = false;
    const finish = v => { $('pin-form').onsubmit = null; $('pin-cancel').onclick = null; d.onclose = null; if (d.open) d.close(); resolve(v); };
    $('pin-form').onsubmit = async e => {
      e.preventDefault(); if (busy) return;
      const pin = inp.value.trim();
      if (!/^\d{4,8}$/.test(pin)) { err.hidden = false; err.textContent = 'El PIN tiene que tener de 4 a 8 cifras.'; return; }
      if (check) {
        busy = true; $('pin-ok').textContent = 'Comprobando…';
        const msg = await check(pin);
        busy = false; $('pin-ok').textContent = 'Aceptar';
        if (msg) { err.hidden = false; err.textContent = msg; inp.select(); return; }
      }
      finish(pin);
    };
    $('pin-cancel').onclick = () => finish(null);
    d.onclose = () => finish(null);
    d.showModal(); inp.focus();
  });
}
async function choosePin() {
  const pin = await askPin({ title: 'Elige un PIN', sub: 'De 4 a 8 cifras. El móvil te lo pedirá al escanear el QR. Este ordenador lo recordará.', show: true });
  if (pin) store.set('pin', pin);
  return pin;
}

// ---------- dibujar el QR ----------
function drawQR(text) {
  const cv = $('q-canvas'), ctx = cv.getContext('2d');
  let qr;
  try { qr = qrcode(0, 'L'); qr.addData(text); qr.make(); } catch { qr = null; }
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (!qr) return false;
  const n = qr.getModuleCount(), q = 4, cs = Math.floor(cv.width / (n + 2 * q)), off = Math.floor((cv.width - cs * n) / 2);
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cs, off + r * cs, cs, cs);
  return true;
}
let lastURL = '';
async function makeQR() {
  if (!window.crypto?.subtle) { toast('Abre la app desde su dirección de internet (https) para poder cifrar el QR.'); return; }
  if (!orders().length) { toast('Apunta algún pedido antes de pasarlo al móvil.'); return; }
  const pin = store.get('pin', '') || await choosePin();
  if (!pin) return;
  const { data, count } = await encode(pin);
  lastURL = location.href.split('#')[0] + '#d=' + data;
  const ok = drawQR(lastURL);
  $('q-sub').textContent = `${count} pedido${count > 1 ? 's' : ''}, protegido${count > 1 ? 's' : ''} con tu PIN. Abre la cámara del móvil, apunta al código, toca el enlace y escribe el PIN.`;
  const w = $('q-warn');
  if (!ok) { w.hidden = false; w.textContent = 'Hay demasiados pedidos para un solo QR. Pásalos en dos tandas, o usa «Copiar enlace» y envíatelo por WhatsApp.'; }
  else if (!location.protocol.startsWith('http')) { w.hidden = false; w.textContent = 'Ojo: la app está abierta desde un archivo del ordenador, así que el móvil no podrá abrir este QR. Ábrela desde su dirección de internet (mira las instrucciones).'; }
  else w.hidden = true;
  if (!$('d-qr').open) $('d-qr').showModal();
}
$('b-qr').onclick = makeQR;
$('q-pin').onclick = async () => { $('d-qr').close(); if (await choosePin()) makeQR(); };
$('q-close').onclick = () => $('d-qr').close();
$('q-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(lastURL); toast('Enlace copiado. Pégalo en un chat contigo mismo y ábrelo en el móvil.'); }
  catch { toast('No se ha podido copiar.'); }
};

// ---------- productos ----------
function drawProducts() {
  $('p-list').innerHTML = products.map((p, i) => `<div class="pr">
    <input data-pn="${i}" value="${esc(p.n)}" aria-label="Nombre del producto">
    <label><input type="checkbox" data-pz="${i}"${p.z ? ' checked' : ''}> Con tallas</label>
    <button class="x" data-pd="${i}" aria-label="Quitar ${esc(p.n)}" title="Quitar">×</button></div>`).join('');
}
$('b-prod').onclick = () => { drawProducts(); $('d-prod').showModal(); };
$('p-close').onclick = () => $('d-prod').close();
$('d-prod').addEventListener('close', () => { save(); drawEdit(); });
$('p-add').onclick = () => {
  products.push({ id: 'p' + Date.now().toString(36), n: '', z: true }); save(); drawProducts();
  const ins = $('p-list').querySelectorAll('[data-pn]'); ins[ins.length - 1].focus();
};
$('p-list').addEventListener('input', e => { const t = e.target; if (t.dataset.pn != null) { products[+t.dataset.pn].n = t.value; save(); } });
$('p-list').addEventListener('change', e => {
  const t = e.target; if (t.dataset.pz == null) return;
  const p = products[+t.dataset.pz]; p.z = t.checked;
  clients.forEach(c => c.items = c.items.filter(x => x.p != p.id)); // al cambiar el tipo se vacía esa columna
  save();
});
$('p-list').addEventListener('click', e => {
  const b = e.target.closest('[data-pd]'); if (!b) return;
  const p = products[+b.dataset.pd];
  const used = clients.some(c => c.items.some(x => x.p == p.id));
  if (used && b.dataset.armed != '1') { b.dataset.armed = '1'; b.textContent = '¿Quitar?'; b.style.fontSize = '13px'; b.style.color = 'var(--red)'; return; }
  products.splice(+b.dataset.pd, 1);
  clients.forEach(c => c.items = c.items.filter(x => x.p != p.id));
  save(); drawProducts();
});

// ---------- navegación ----------
function show(v) {
  view = v; save();
  $('edit').hidden = v != 'edit'; $('list').hidden = v != 'list';
  $('t-edit').setAttribute('aria-selected', v == 'edit'); $('t-list').setAttribute('aria-selected', v == 'list');
  v == 'edit' ? drawEdit() : drawList();
}
document.querySelector('.seg').onclick = e => { const b = e.target.closest('[data-view]'); if (b) show(b.dataset.view); };
addEventListener('storage', () => { products = store.get('products', products); clients = store.get('clients', clients); done = store.get('done', done); show(view); });

// ---------- arranque ----------
async function receive() {
  const m = location.hash.match(/^#d=(e[\w-]+)/);
  if (!location.hash.startsWith('#d=')) return;
  history.replaceState(null, '', location.href.split('#')[0]); // el enlace cifrado no se queda en la barra
  if (!m || !window.crypto?.subtle) { toast('No se ha podido leer el QR. Vuelve a generarlo en el ordenador.'); return; }
  let bytes = null;
  const pin = await askPin({
    title: 'Escribe el PIN', sub: 'El que pusiste en el ordenador para estos pedidos.',
    check: async p => { try { bytes = await unseal(m[1], p); return ''; } catch { return 'PIN incorrecto. Prueba otra vez.'; } },
  });
  if (!pin || !bytes) { toast('Lista no abierta. Vuelve a escanear el QR cuando quieras.'); return; }
  try {
    clients = await unpack(bytes); done = []; view = 'list'; save();
    toast(`Lista recibida: ${clients.length} pedido${clients.length != 1 ? 's' : ''}.`);
  } catch { toast('No se ha podido leer el QR. Vuelve a generarlo en el ordenador.'); }
}
addEventListener('hashchange', async () => { await receive(); show(view); });
(async () => { await receive(); show(view); })();

document.querySelectorAll(".ver").forEach(p => p.textContent = "Versión " + VERSION);
if ('serviceWorker' in navigator && (location.protocol == 'https:' || location.hostname == 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
