// DealHound finder logic: search, category / store / discount filters,
// sorting, and a per-deal detail view driven by the URL hash so every
// state of the finder is shareable and screenshot-able.
import { CHECKED_DATE, DEALS, STORES, SIGNAL_LABELS, discountPct, savedAmount } from './deals.js';

const $ = (sel) => document.querySelector(sel);
const grid = $('#deal-grid');
const countLine = $('#result-count');
const detail = $('#deal-detail');

const state = { q: '', category: 'All', store: 'All', minDiscount: 0, sort: 'discount' };

const money = (n) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  state.q = params.get('q') || '';
  state.category = params.get('cat') || 'All';
  state.store = params.get('store') || 'All';
  state.minDiscount = Number(params.get('off') || 0);
  state.sort = params.get('sort') || 'discount';
  return params.get('deal') || null;
}

function writeHash(dealId) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.category !== 'All') params.set('cat', state.category);
  if (state.store !== 'All') params.set('store', state.store);
  if (state.minDiscount) params.set('off', String(state.minDiscount));
  if (state.sort !== 'discount') params.set('sort', state.sort);
  if (dealId) params.set('deal', dealId);
  const next = params.toString();
  const url = next ? '#' + next : location.pathname + location.search;
  if (('#' + next) !== location.hash) history.replaceState(null, '', url);
}

function visibleDeals() {
  const q = state.q.trim().toLowerCase();
  let list = DEALS.filter((d) => {
    if (state.category !== 'All' && d.category !== state.category) return false;
    if (state.store !== 'All' && d.store !== state.store) return false;
    if (discountPct(d) < state.minDiscount) return false;
    if (q && !(d.name + ' ' + d.store + ' ' + d.category).toLowerCase().includes(q)) return false;
    return true;
  });
  const by = {
    discount: (a, b) => discountPct(b) - discountPct(a) || savedAmount(b) - savedAmount(a),
    saving: (a, b) => savedAmount(b) - savedAmount(a),
    priceAsc: (a, b) => a.sale - b.sale,
    priceDesc: (a, b) => b.sale - a.sale,
  };
  return list.sort(by[state.sort] || by.discount);
}

function cardHtml(d) {
  const pct = discountPct(d);
  return `<article class="card" data-id="${d.id}">
    <div class="card-top">
      <span class="tag">${d.category}</span>
      <span class="signal signal-${d.signal}">${SIGNAL_LABELS[d.signal]}</span>
    </div>
    <h3>${d.name}</h3>
    <p class="store">${d.store}</p>
    <p class="prices"><span class="sale">${money(d.sale)}</span>
      <span class="usual">${money(d.usual)}</span>
      <span class="pct">-${pct}%</span></p>
    <p class="save">You save ${money(savedAmount(d))}</p>
    <p class="evidence">${d.evidence}</p>
    <p class="checked">Price checked ${CHECKED_DATE} · ${d.source}</p>
    <div class="card-actions">
      <a class="btn" href="${STORES[d.store]}" target="_blank" rel="noopener">View at ${d.store} ↗</a>
      <button class="btn ghost" data-detail="${d.id}">Details</button>
    </div>
  </article>`;
}

function render() {
  const list = visibleDeals();
  grid.innerHTML = list.length
    ? list.map(cardHtml).join('')
    : '<p class="empty">No deals match those filters — try clearing the search or lowering the discount.</p>';
  countLine.textContent = list.length === DEALS.length
    ? `Showing all ${DEALS.length} verified deals`
    : `Showing ${list.length} of ${DEALS.length} verified deals`;
}

function renderDetail(dealId) {
  const d = DEALS.find((x) => x.id === dealId);
  if (!d) { detail.hidden = true; detail.innerHTML = ''; return; }
  const pct = discountPct(d);
  detail.hidden = false;
  detail.innerHTML = `<div class="detail-inner">
    <button class="btn ghost" id="detail-close">← Back to all deals</button>
    <span class="signal signal-${d.signal}">${SIGNAL_LABELS[d.signal]}</span>
    <h2>${d.name}</h2>
    <p class="store">${d.category} · ${d.store}</p>
    <p class="prices big"><span class="sale">${money(d.sale)}</span>
      <span class="usual">${money(d.usual)}</span>
      <span class="pct">-${pct}%</span></p>
    <p class="save">You save ${money(savedAmount(d))} (${pct}% off the usual price).</p>
    <h4>Why this is a deal</h4>
    <p>${d.evidence}</p>
    <h4>Where the price was checked</h4>
    <p>Checked ${CHECKED_DATE} at ${d.store}. Source: ${d.source}. Prices move fast over Black Friday weekend — confirm the live price before you pay.</p>
    <a class="btn" href="${STORES[d.store]}" target="_blank" rel="noopener">View at ${d.store} ↗</a>
  </div>`;
  $('#detail-close').addEventListener('click', () => { writeHash(null); syncFromHash(); });
  detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function fillControls() {
  const cats = ['All', ...new Set(DEALS.map((d) => d.category))];
  const stores = ['All', ...Object.keys(STORES)];
  $('#filter-category').innerHTML = cats.map((c) => `<option${c === state.category ? ' selected' : ''}>${c}</option>`).join('');
  $('#filter-store').innerHTML = stores.map((s) => `<option${s === state.store ? ' selected' : ''}>${s}</option>`).join('');
  $('#filter-discount').value = String(state.minDiscount);
  $('#sort-by').value = state.sort;
  $('#search').value = state.q;
}

function bindControls() {
  $('#search').addEventListener('input', (e) => { state.q = e.target.value; writeHash(null); render(); });
  $('#filter-category').addEventListener('change', (e) => { state.category = e.target.value; writeHash(null); render(); });
  $('#filter-store').addEventListener('change', (e) => { state.store = e.target.value; writeHash(null); render(); });
  $('#filter-discount').addEventListener('change', (e) => { state.minDiscount = Number(e.target.value); writeHash(null); render(); });
  $('#sort-by').addEventListener('change', (e) => { state.sort = e.target.value; writeHash(null); render(); });
  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-detail]');
    if (btn) { writeHash(btn.dataset.detail); syncFromHash(); }
  });
}

function renderStats() {
  const avg = Math.round(DEALS.reduce((s, d) => s + discountPct(d), 0) / DEALS.length);
  const biggest = DEALS.reduce((a, b) => (savedAmount(b) > savedAmount(a) ? b : a));
  const newLows = DEALS.filter((d) => d.signal === 'new-low').length;
  $('#stat-deals').textContent = DEALS.length;
  $('#stat-avg').textContent = avg + '%';
  $('#stat-biggest').textContent = money(savedAmount(biggest));
  $('#stat-newlows').textContent = newLows;
}

function syncFromHash() {
  const dealId = readHash();
  fillControls();
  render();
  renderDetail(dealId);
}

window.addEventListener('hashchange', syncFromHash);
renderStats();
bindControls();
syncFromHash();
