/**
 * Bon Fragance — main.js
 * Catálogo, búsqueda en vivo, filtros con chips, lightbox multi-imagen y carrito con precios por volumen.
 */

'use strict';

let cart = JSON.parse(localStorage.getItem('bf_cart')) || [];
let allProducts = [];
let filteredProducts = [];
let currentDisplayCount = 0;
const INITIAL_LOAD = 12;
const SCROLL_LOAD = 6;
const WHATSAPP_NUMBER = '573163358519';

let activeFilters = {
  search: '',
  categorias: '',
  familias: [],
  tamanos: '',
  ocasiones: '',
  intensidad: '',
  notas: []
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseNotesField(val) {
  if (Array.isArray(val)) return val.map(n => String(n).trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed.map(n => String(n).trim()).filter(Boolean);
    } catch (e) {
      return val.split(',').map(n => n.trim()).filter(Boolean);
    }
  }
  return [];
}

function getProductAllNotes(p) {
  const combined = [
    ...parseNotesField(p.top_notes),
    ...parseNotesField(p.heart_notes),
    ...parseNotesField(p.base_notes),
    ...parseNotesField(p.notes)
  ];
  return [...new Set(combined)];
}

function getEffectiveUnitPrice(product, qty) {
  const base = Number(product.price) || 0;
  const tiers = [
    { min: 30, val: product.price_30 },
    { min: 12, val: product.price_12 },
    { min: 6, val: product.price_6 },
    { min: 4, val: product.price_4 },
    { min: 3, val: product.price_3 },
    { min: 2, val: product.price_2 }
  ];
  for (const t of tiers) {
    if (qty >= t.min && t.val !== null && t.val !== undefined && Number(t.val) > 0) {
      return Number(t.val);
    }
  }
  return base;
}

function formatCOP(amount) {
  return `$${(Number(amount) || 0).toLocaleString('es-CO')}`;
}

function normalizeProduct(p) {
  const top = parseNotesField(p.top_notes);
  const heart = parseNotesField(p.heart_notes);
  const base = parseNotesField(p.base_notes);
  const legacy = parseNotesField(p.notes);

  let images = Array.isArray(p.images) ? p.images.filter(i => i && i.url) : [];
  if (images.length === 0 && p.image) {
    images = [{ id: null, url: p.image, alt_text: `${p.brand} ${p.name}`, is_primary: true }];
  }

  return {
    ...p,
    price: Number(p.price) || 0,
    compare_at_price: p.compare_at_price ? Number(p.compare_at_price) : null,
    price_2: p.price_2 ? Number(p.price_2) : null,
    price_3: p.price_3 ? Number(p.price_3) : null,
    price_4: p.price_4 ? Number(p.price_4) : null,
    price_6: p.price_6 ? Number(p.price_6) : null,
    price_12: p.price_12 ? Number(p.price_12) : null,
    price_30: p.price_30 ? Number(p.price_30) : null,
    is_visible: p.is_visible !== undefined ? !!p.is_visible : p.isActive !== false,
    is_out_of_stock: !!p.is_out_of_stock,
    top_notes: top,
    heart_notes: heart,
    base_notes: base,
    notes: legacy,
    images
  };
}

// ── Fetch from API ────────────────────────────────────────────────────────────

async function fetchCatalog() {
  try {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error('API error ' + res.status);
    const json = await res.json();
    return (json.data || [])
      .map(normalizeProduct)
      .filter(p => p.is_visible && p.isActive !== false);
  } catch (e) {
    console.error('Error cargando catálogo:', e);
    return [];
  }
}

// ── Init ──────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  initUI();
  updateCartUI();

  if (document.getElementById('shop-grid')) {
    allProducts = await fetchCatalog();
    filteredProducts = [...allProducts];
    initFilters();
    initSearch();
    applyFiltersAndRender();

    window.addEventListener('scroll', () => {
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
      if (scrollTop + clientHeight >= scrollHeight - 350) loadMoreProducts();
    });

    const resetAll = () => {
      activeFilters = {
        search: '',
        categorias: '',
        familias: [],
        tamanos: '',
        ocasiones: '',
        intensidad: '',
        notas: []
      };
      ['filter-categorias', 'filter-tamanos', 'filter-ocasiones', 'filter-intensidad'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      document.querySelectorAll('.filter-cb').forEach(cb => { cb.checked = false; });
      const sDesktop = document.getElementById('search-input');
      const sMobile = document.getElementById('search-input-mobile');
      if (sDesktop) sDesktop.value = '';
      if (sMobile) sMobile.value = '';
      applyFiltersAndRender();
    };

    ['reset-filters', 'clear-chips-btn', 'empty-reset-btn'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', resetAll);
    });
  }

  // Fallback compatibility for standalone /producto?id=...
  if (document.getElementById('product-detail-view')) {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id') || window.location.pathname.split('/producto/')[1];
    if (id) {
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`);
        const json = await res.json();
        if (json.success && json.data) {
          allProducts = await fetchCatalog();
          renderStandaloneDetail(normalizeProduct(json.data));
        }
      } catch (e) {
        console.error('Error cargando producto:', e);
      }
    }
  }
});

// ── Search ────────────────────────────────────────────────────────────────────

function initSearch() {
  const sDesktop = document.getElementById('search-input');
  const sMobile = document.getElementById('search-input-mobile');

  const handleSearch = (val, source) => {
    activeFilters.search = val.trim();
    if (source !== sDesktop && sDesktop) sDesktop.value = val;
    if (source !== sMobile && sMobile) sMobile.value = val;
    applyFiltersAndRender();
  };

  if (sDesktop) sDesktop.addEventListener('input', e => handleSearch(e.target.value, sDesktop));
  if (sMobile) sMobile.addEventListener('input', e => handleSearch(e.target.value, sMobile));
}

// ── Filters ───────────────────────────────────────────────────────────────────

function initFilters() {
  const catSet = new Set();
  const famSet = new Set();
  const sizeSet = new Set();
  const occSet = new Set();
  const intSet = new Set();
  const notesSet = new Set();

  allProducts.forEach(p => {
    if (p.category) catSet.add(p.category);
    if (p.family) famSet.add(p.family);
    if (p.size) sizeSet.add(p.size);
    if (p.occasion) occSet.add(p.occasion);
    if (p.intensity) intSet.add(p.intensity);
    getProductAllNotes(p).forEach(n => notesSet.add(n));
  });

  const populateSelect = (set, elmId) => {
    const el = document.getElementById(elmId);
    if (!el) return;
    Array.from(set).sort().forEach(val => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.text = val;
      el.appendChild(opt);
    });
  };

  populateSelect(catSet, 'filter-categorias');
  populateSelect(sizeSet, 'filter-tamanos');
  populateSelect(occSet, 'filter-ocasiones');
  populateSelect(intSet, 'filter-intensidad');

  const generateCheckbox = (val, filterType, containerId) => {
    if (!val || val === 'Otro') return;
    const container = document.getElementById(containerId);
    if (!container) return;
    const label = document.createElement('label');
    label.className = 'flex items-center gap-2 cursor-pointer transition-colors hover:opacity-70';
    label.innerHTML = `<input type="checkbox" value="${escHtml(val)}" class="filter-cb accent-bf-black" data-type="${filterType}"> <span>${escHtml(val)}</span>`;
    container.appendChild(label);
  };

  Array.from(famSet).sort().forEach(f => generateCheckbox(f, 'familias', 'filter-familias'));
  Array.from(notesSet).sort().forEach(n => generateCheckbox(n, 'notas', 'filter-notas'));

  const bindSelect = (id, stateKey) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', e => {
      activeFilters[stateKey] = e.target.value;
      applyFiltersAndRender();
    });
  };
  bindSelect('filter-categorias', 'categorias');
  bindSelect('filter-tamanos', 'tamanos');
  bindSelect('filter-ocasiones', 'ocasiones');
  bindSelect('filter-intensidad', 'intensidad');

  document.querySelectorAll('.filter-cb').forEach(cb => {
    cb.addEventListener('change', e => {
      const type = e.target.dataset.type;
      if (e.target.checked) {
        if (!activeFilters[type].includes(e.target.value)) activeFilters[type].push(e.target.value);
      } else {
        activeFilters[type] = activeFilters[type].filter(v => v !== e.target.value);
      }
      applyFiltersAndRender();
    });
  });
}

function renderActiveFilterChips() {
  const bar = document.getElementById('active-filters-bar');
  const container = document.getElementById('active-filters-chips');
  if (!bar || !container) return;

  const chips = [];
  if (activeFilters.search) chips.push({ key: 'search', value: activeFilters.search, label: `Búsqueda: "${activeFilters.search}"` });
  if (activeFilters.categorias) chips.push({ key: 'categorias', value: activeFilters.categorias, label: `Categoría: ${activeFilters.categorias}` });
  if (activeFilters.tamanos) chips.push({ key: 'tamanos', value: activeFilters.tamanos, label: `Tamaño: ${activeFilters.tamanos}` });
  if (activeFilters.ocasiones) chips.push({ key: 'ocasiones', value: activeFilters.ocasiones, label: `Ocasión: ${activeFilters.ocasiones}` });
  if (activeFilters.intensidad) chips.push({ key: 'intensidad', value: activeFilters.intensidad, label: `Intensidad: ${activeFilters.intensidad}` });
  activeFilters.familias.forEach(f => chips.push({ key: 'familias', value: f, label: `Perfil: ${f}` }));
  activeFilters.notas.forEach(n => chips.push({ key: 'notas', value: n, label: `Nota: ${n}` }));

  if (chips.length === 0) {
    bar.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  bar.classList.remove('hidden');
  container.innerHTML = chips.map(c => `
    <button type="button" data-chip-key="${escHtml(c.key)}" data-chip-val="${escHtml(c.value)}" class="inline-flex items-center gap-1.5 bg-bf-vapor border border-gray-200 px-3 py-1.5 text-[10px] uppercase tracking-widest hover:border-bf-black transition-colors">
      <span>${escHtml(c.label)}</span>
      <span class="font-bold text-xs leading-none">&times;</span>
    </button>
  `).join('');

  container.querySelectorAll('button[data-chip-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.chipKey;
      const val = btn.dataset.chipVal;
      if (key === 'search') {
        activeFilters.search = '';
        const sD = document.getElementById('search-input');
        const sM = document.getElementById('search-input-mobile');
        if (sD) sD.value = '';
        if (sM) sM.value = '';
      } else if (key === 'familias' || key === 'notas') {
        activeFilters[key] = activeFilters[key].filter(v => v !== val);
        const cb = document.querySelector(`.filter-cb[data-type="${key}"][value="${CSS.escape(val)}"]`);
        if (cb) cb.checked = false;
      } else {
        activeFilters[key] = '';
        const selectMap = { categorias: 'filter-categorias', tamanos: 'filter-tamanos', ocasiones: 'filter-ocasiones', intensidad: 'filter-intensidad' };
        const sel = document.getElementById(selectMap[key]);
        if (sel) sel.value = '';
      }
      applyFiltersAndRender();
    });
  });
}

function applyFiltersAndRender() {
  const q = activeFilters.search.toLowerCase();

  filteredProducts = allProducts.filter(p => {
    if (!p.is_visible) return false;
    if (q) {
      const allNotes = getProductAllNotes(p).join(' ').toLowerCase();
      const matchName = (p.name || '').toLowerCase().includes(q);
      const matchBrand = (p.brand || '').toLowerCase().includes(q);
      const matchNotes = allNotes.includes(q);
      if (!matchName && !matchBrand && !matchNotes) return false;
    }
    if (activeFilters.categorias && activeFilters.categorias !== p.category) return false;
    if (activeFilters.tamanos && activeFilters.tamanos !== p.size) return false;
    if (activeFilters.ocasiones && activeFilters.ocasiones !== p.occasion) return false;
    if (activeFilters.intensidad && activeFilters.intensidad !== p.intensity) return false;
    if (activeFilters.familias.length > 0 && !activeFilters.familias.includes(p.family)) return false;
    if (activeFilters.notas.length > 0) {
      const pNotes = getProductAllNotes(p);
      if (!pNotes.some(n => activeFilters.notas.includes(n))) return false;
    }
    return true;
  });

  currentDisplayCount = 0;
  const grid = document.getElementById('shop-grid');
  const emptyState = document.getElementById('empty-state');
  if (grid) grid.innerHTML = '';

  const totalFound = filteredProducts.length;
  ['product-count', 'mobile-filter-count', 'mobile-header-count'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = totalFound;
  });

  renderActiveFilterChips();

  if (totalFound === 0) {
    if (grid) grid.classList.add('hidden');
    if (emptyState) emptyState.classList.remove('hidden');
    return;
  }

  if (grid) grid.classList.remove('hidden');
  if (emptyState) emptyState.classList.add('hidden');
  loadMoreProducts();
}

function loadMoreProducts() {
  const grid = document.getElementById('shop-grid');
  if (!grid || currentDisplayCount >= filteredProducts.length) return;

  const limit = currentDisplayCount === 0 ? INITIAL_LOAD : SCROLL_LOAD;
  const nextBatch = filteredProducts.slice(currentDisplayCount, currentDisplayCount + limit);
  currentDisplayCount += nextBatch.length;

  nextBatch.forEach(prod => {
    const card = document.createElement('article');
    card.className = 'group flex flex-col border border-gray-100 bg-bf-white fade-in';
    const hasCompare = prod.compare_at_price && prod.compare_at_price > prod.price;
    const hasVolume = prod.price_2 && prod.price_2 > 0;
    const imgSrc = prod.image || (prod.images[0] && prod.images[0].url) || '/logos/Bon Fragance cuadrado oscuro.png';

    card.innerHTML = `
      <div class="relative w-full aspect-square overflow-hidden bg-bf-vapor flex items-center justify-center p-5 cursor-pointer view-trigger" data-id="${escHtml(prod.id)}">
        <img src="${escHtml(imgSrc)}" alt="${escHtml(prod.brand)} ${escHtml(prod.name)}" class="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-500 ease-out" onerror="this.src='/logos/Bon Fragance cuadrado oscuro.png'" />
        ${prod.is_out_of_stock ? '<span class="absolute top-3 left-3 bg-bf-black text-bf-white text-[9px] uppercase tracking-widest font-semibold px-2.5 py-1">Agotado</span>' : ''}
      </div>
      <div class="p-4 flex-1 flex flex-col justify-between text-center">
        <div>
          <p class="font-display tracking-[0.12em] text-xs uppercase text-bf-black truncate">${escHtml(prod.brand)}</p>
          <h3 class="font-sans text-xs font-semibold tracking-widest mt-1 uppercase line-clamp-2 min-h-[32px] cursor-pointer hover:opacity-70 view-trigger" data-id="${escHtml(prod.id)}">${escHtml(prod.name)}</h3>
          <p class="text-[10px] uppercase tracking-widest opacity-50 mt-1">${escHtml(prod.size || '')} ${prod.type ? '· ' + escHtml(prod.type) : ''}</p>
          <div class="mt-2 flex items-center justify-center gap-2">
            ${hasCompare ? `<span class="text-xs text-gray-400 line-through">${formatCOP(prod.compare_at_price)}</span>` : ''}
            <span class="text-sm font-semibold tracking-widest text-bf-red">${formatCOP(prod.price)}</span>
          </div>
          ${hasVolume ? '<p class="text-[10px] uppercase tracking-widest text-bf-gold font-semibold mt-1">Lleva 2 y paga menos</p>' : '<p class="text-[10px] mt-1 opacity-0 select-none">-</p>'}
        </div>
        <div class="grid grid-cols-2 gap-2 mt-4">
          <button type="button" class="border border-bf-black text-bf-black py-2.5 text-[10px] tracking-widest uppercase font-semibold hover:bg-bf-black hover:text-bf-white transition-colors view-trigger" data-id="${escHtml(prod.id)}">
            Ver
          </button>
          ${prod.is_out_of_stock
            ? `<button type="button" disabled class="bg-gray-200 text-gray-500 py-2.5 text-[10px] tracking-widest uppercase font-semibold cursor-not-allowed">Agotado</button>`
            : `<button type="button" class="bg-bf-red text-bf-white py-2.5 text-[10px] tracking-widest uppercase font-semibold hover:bg-bf-red-light transition-colors add-to-cart" data-id="${escHtml(prod.id)}">Agregar</button>`
          }
        </div>
      </div>
    `;
    grid.appendChild(card);
  });

  grid.querySelectorAll('.view-trigger:not(.bound)').forEach(el => {
    el.classList.add('bound');
    el.addEventListener('click', e => {
      e.preventDefault();
      const prod = allProducts.find(p => p.id === el.dataset.id);
      if (prod) window.openLightbox(prod);
    });
  });

  grid.querySelectorAll('.add-to-cart:not(.bound)').forEach(btn => {
    btn.classList.add('bound');
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const prod = allProducts.find(p => p.id === btn.dataset.id);
      if (prod && !prod.is_out_of_stock) window.addToCart(prod, 1);
    });
  });
}

// ── Lightbox ──────────────────────────────────────────────────────────────────

window.openLightbox = function (product) {
  const modal = document.getElementById('product-lightbox');
  const content = document.getElementById('lightbox-content');
  if (!modal || !content) return;

  const images = product.images && product.images.length > 0
    ? product.images
    : [{ url: product.image || '/logos/Bon Fragance cuadrado oscuro.png', alt_text: product.name, is_primary: true }];

  const topNotes = product.top_notes.length > 0 ? product.top_notes : [];
  const heartNotes = product.heart_notes.length > 0 ? product.heart_notes : (topNotes.length === 0 && product.notes.length > 0 ? product.notes : []);
  const baseNotes = product.base_notes.length > 0 ? product.base_notes : [];

  const volumeRows = [
    { qty: 1, price: product.price },
    { qty: 2, price: product.price_2 },
    { qty: 3, price: product.price_3 },
    { qty: 4, price: product.price_4 },
    { qty: 6, price: product.price_6 },
    { qty: 12, price: product.price_12 },
    { qty: 30, price: product.price_30 }
  ].filter(r => r.price !== null && r.price !== undefined && Number(r.price) > 0);

  const hasCompare = product.compare_at_price && product.compare_at_price > product.price;
  const waMsg = encodeURIComponent(`¡Hola! Quisiera consultar disponibilidad de ${product.brand} - ${product.name} (${product.size || ''}).`);

  content.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
      <!-- Galería -->
      <div class="space-y-3">
        <div class="aspect-square bg-bf-vapor flex items-center justify-center p-6 relative">
          <img id="lb-main-img" src="${escHtml(images[0].url)}" alt="${escHtml(product.brand)} ${escHtml(product.name)}" class="w-full h-full object-contain mix-blend-multiply" onerror="this.src='/logos/Bon Fragance cuadrado oscuro.png'" />
          ${product.is_out_of_stock ? '<span class="absolute top-4 left-4 bg-bf-black text-bf-white text-[10px] uppercase tracking-widest font-semibold px-3 py-1">Agotado</span>' : ''}
        </div>
        ${images.length > 1 ? `
          <div class="grid grid-cols-5 gap-2">
            ${images.map((img, idx) => `
              <button type="button" class="lb-thumb aspect-square bg-bf-vapor border ${idx === 0 ? 'border-bf-black' : 'border-gray-200'} p-1.5 hover:border-bf-black transition-colors" data-url="${escHtml(img.url)}">
                <img src="${escHtml(img.url)}" alt="${escHtml(img.alt_text || product.name)}" class="w-full h-full object-contain mix-blend-multiply" />
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Detalle -->
      <div class="flex flex-col justify-between space-y-6">
        <div>
          <p class="font-display text-xs tracking-[0.2em] uppercase opacity-60">${escHtml(product.brand)}</p>
          <h2 class="font-display text-2xl md:text-4xl tracking-widest uppercase mt-1 leading-tight">${escHtml(product.name)}</h2>

          <div class="mt-3 flex items-baseline gap-3">
            <span class="text-2xl font-light tracking-widest text-bf-red">${formatCOP(product.price)}</span>
            ${hasCompare ? `<span class="text-sm text-gray-400 line-through">${formatCOP(product.compare_at_price)}</span>` : ''}
          </div>

          ${product.description ? `<p class="text-xs md:text-sm leading-relaxed opacity-80 mt-4">${escHtml(product.description)}</p>` : ''}

          <!-- Ficha técnica -->
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-4 border-y border-gray-100 py-5 my-5 text-[10px] uppercase tracking-widest">
            <div><span class="block opacity-40 mb-0.5">Tamaño</span><span class="font-semibold">${escHtml(product.size || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Tipo</span><span class="font-semibold">${escHtml(product.type || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Categoría</span><span class="font-semibold">${escHtml(product.category || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Ocasión</span><span class="font-semibold">${escHtml(product.occasion || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Intensidad</span><span class="font-semibold">${escHtml(product.intensity || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Familia</span><span class="font-semibold">${escHtml(product.family || '-')}</span></div>
          </div>

          <!-- Pirámide olfativa -->
          <div class="space-y-3 mb-6">
            <p class="text-[10px] font-bold uppercase tracking-[0.2em] opacity-50">Pirámide Olfativa</p>
            ${topNotes.length > 0 ? `<div class="text-xs"><span class="text-[10px] uppercase tracking-widest opacity-50 mr-2">Salida:</span>${topNotes.map(n => `<span class="inline-block bg-bf-vapor border border-gray-100 px-2.5 py-1 text-[10px] uppercase tracking-wider mr-1 mb-1">${escHtml(n)}</span>`).join('')}</div>` : ''}
            ${heartNotes.length > 0 ? `<div class="text-xs"><span class="text-[10px] uppercase tracking-widest opacity-50 mr-2">Corazón:</span>${heartNotes.map(n => `<span class="inline-block bg-bf-vapor border border-gray-100 px-2.5 py-1 text-[10px] uppercase tracking-wider mr-1 mb-1">${escHtml(n)}</span>`).join('')}</div>` : ''}
            ${baseNotes.length > 0 ? `<div class="text-xs"><span class="text-[10px] uppercase tracking-widest opacity-50 mr-2">Fondo:</span>${baseNotes.map(n => `<span class="inline-block bg-bf-vapor border border-gray-100 px-2.5 py-1 text-[10px] uppercase tracking-wider mr-1 mb-1">${escHtml(n)}</span>`).join('')}</div>` : ''}
          </div>

          <!-- Tabla de precios por volumen -->
          ${volumeRows.length > 0 ? `
            <div class="bg-bf-vapor border border-gray-100 p-4 mb-6">
              <p class="text-[10px] font-bold uppercase tracking-[0.2em] mb-3">Precios por Volumen</p>
              <table class="w-full text-xs">
                <thead>
                  <tr class="border-b border-gray-200 text-[10px] uppercase tracking-widest opacity-60">
                    <th class="text-left pb-2">Cantidad</th>
                    <th class="text-right pb-2">Valor unitario</th>
                  </tr>
                </thead>
                <tbody>
                  ${volumeRows.map(r => `
                    <tr class="border-b border-gray-100 last:border-0">
                      <td class="py-1.5 font-medium">${r.qty === 1 ? '1 unidad' : `${r.qty}+ unidades`}</td>
                      <td class="py-1.5 text-right font-semibold text-bf-red">${formatCOP(r.price)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
              <p class="text-[10px] tracking-wider opacity-70 mt-3">Combina referencias de la misma tarifa para alcanzar el descuento.</p>
            </div>
          ` : ''}
        </div>

        <!-- Acción compra / Agotado -->
        <div>
          ${product.is_out_of_stock ? `
            <div class="space-y-3">
              <p class="text-xs uppercase tracking-widest font-semibold text-bf-red">Producto actualmente agotado</p>
              <a href="https://wa.me/${WHATSAPP_NUMBER}?text=${waMsg}" target="_blank" class="block w-full text-center bg-bf-black text-bf-white py-4 text-xs tracking-[0.2em] uppercase font-semibold hover:bg-gray-800 transition-colors">
                Consultar por WhatsApp
              </a>
            </div>
          ` : `
            <div class="flex items-center gap-3">
              <div class="flex items-center border border-gray-300">
                <button type="button" id="lb-qty-minus" aria-label="Disminuir cantidad" class="w-10 h-12 text-base hover:bg-gray-100 transition-colors">-</button>
                <span id="lb-qty-val" class="w-10 text-center text-xs font-semibold">1</span>
                <button type="button" id="lb-qty-plus" aria-label="Aumentar cantidad" class="w-10 h-12 text-base hover:bg-gray-100 transition-colors">+</button>
              </div>
              <button type="button" id="lb-add-cart" class="flex-1 bg-bf-red text-bf-white py-4 text-xs tracking-[0.2em] uppercase font-semibold hover:bg-bf-red-light transition-colors shadow-md">
                Agregar al carrito
              </button>
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  // Bind thumbnails
  content.querySelectorAll('.lb-thumb').forEach(btn => {
    btn.addEventListener('click', () => {
      const mainImg = document.getElementById('lb-main-img');
      if (mainImg) mainImg.src = btn.dataset.url;
      content.querySelectorAll('.lb-thumb').forEach(b => b.classList.replace('border-bf-black', 'border-gray-200'));
      btn.classList.replace('border-gray-200', 'border-bf-black');
    });
  });

  // Bind qty & add
  let lbQty = 1;
  const qtyEl = document.getElementById('lb-qty-val');
  const minusBtn = document.getElementById('lb-qty-minus');
  const plusBtn = document.getElementById('lb-qty-plus');
  const addBtn = document.getElementById('lb-add-cart');

  if (minusBtn && qtyEl) minusBtn.addEventListener('click', () => { if (lbQty > 1) { lbQty--; qtyEl.textContent = lbQty; } });
  if (plusBtn && qtyEl) plusBtn.addEventListener('click', () => { if (lbQty < 99) { lbQty++; qtyEl.textContent = lbQty; } });
  if (addBtn) addBtn.addEventListener('click', () => {
    window.addToCart(product, lbQty);
    window.closeLightbox();
  });

  modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
};

window.closeLightbox = function () {
  const modal = document.getElementById('product-lightbox');
  if (modal) modal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
};

function renderStandaloneDetail(product) {
  const contentNode = document.getElementById('product-detail-content');
  if (!contentNode) return;
  document.title = `Bon Fragance | ${product.brand} - ${product.name}`;
  contentNode.innerHTML = '<div id="standalone-lb-host"></div>';
  const host = document.getElementById('standalone-lb-host');
  window.openLightbox(product);
  const lbContent = document.getElementById('lightbox-content');
  if (host && lbContent) host.innerHTML = lbContent.innerHTML;
  window.closeLightbox();
}

// ── Cart (with volume pricing & savings) ──────────────────────────────────────

window.addToCart = function (product, qty = 1) {
  if (product.is_out_of_stock) return;
  const addQty = Math.max(1, parseInt(qty, 10) || 1);
  const existing = cart.find(item => item.id === product.id);
  if (existing) {
    existing.quantity = Math.min(99, existing.quantity + addQty);
    // Refresh pricing metadata in case catalog updated
    existing.price = product.price;
    existing.price_2 = product.price_2;
    existing.price_3 = product.price_3;
    existing.price_4 = product.price_4;
    existing.price_6 = product.price_6;
    existing.price_12 = product.price_12;
    existing.price_30 = product.price_30;
  } else {
    cart.push({ ...product, quantity: addQty });
  }
  saveCart();
  updateCartUI();
  window.openCart();
};

window.updateCartQty = function (id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  const nextQty = item.quantity + delta;
  if (nextQty <= 0) {
    window.removeFromCart(id);
    return;
  }
  item.quantity = Math.min(99, nextQty);
  saveCart();
  updateCartUI();
};

window.removeFromCart = function (id) {
  cart = cart.filter(item => item.id !== id);
  saveCart();
  updateCartUI();
};

function saveCart() {
  localStorage.setItem('bf_cart', JSON.stringify(cart));
}

function updateCartUI() {
  const countEl = document.getElementById('cart-count');
  const itemsContainer = document.getElementById('cart-items');
  const totalEl = document.getElementById('cart-total');
  const savingsRow = document.getElementById('cart-savings-row');
  const savingsEl = document.getElementById('cart-savings');
  if (!countEl || !itemsContainer || !totalEl) return;

  let count = 0;
  let regularTotal = 0;
  let finalTotal = 0;
  itemsContainer.innerHTML = '';

  if (cart.length === 0) {
    itemsContainer.innerHTML = `
      <div class="flex flex-col items-center justify-center h-full text-center py-12 opacity-50">
        <p class="text-xs tracking-widest uppercase mb-2">Tu carrito está vacío</p>
        <p class="text-[11px] tracking-wider">Explora nuestras fragancias para comenzar.</p>
      </div>
    `;
  } else {
    cart.forEach(item => {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const unitPrice = getEffectiveUnitPrice(item, qty);
      const lineSubtotal = unitPrice * qty;

      count += qty;
      regularTotal += (Number(item.price) || 0) * qty;
      finalTotal += lineSubtotal;

      const el = document.createElement('div');
      el.className = 'flex gap-4 items-center border-b border-gray-100 pb-4 fade-in';
      el.innerHTML = `
        <div class="w-20 h-20 bg-bf-vapor flex-shrink-0 flex items-center justify-center p-2">
          <img src="${escHtml(item.image || '/logos/Bon Fragance cuadrado oscuro.png')}" alt="${escHtml(item.name)}" class="w-full h-full object-contain mix-blend-multiply" onerror="this.src='/logos/Bon Fragance cuadrado oscuro.png'"/>
        </div>
        <div class="flex-1 min-w-0">
          <h4 class="font-display text-xs uppercase tracking-widest truncate">${escHtml(item.brand)}</h4>
          <p class="text-[11px] opacity-70 tracking-wider uppercase truncate">${escHtml(item.name)} (${escHtml(item.size || '')})</p>
          <p class="text-[11px] text-gray-500 mt-1">Unitario: <span class="font-semibold text-bf-black">${formatCOP(unitPrice)}</span></p>
          <div class="flex items-center justify-between mt-2">
            <div class="flex items-center border border-gray-200">
              <button type="button" class="w-6 h-6 text-xs hover:bg-gray-100 qty-dec" data-id="${escHtml(item.id)}" aria-label="Disminuir cantidad">-</button>
              <span class="w-7 text-center text-xs font-semibold">${qty}</span>
              <button type="button" class="w-6 h-6 text-xs hover:bg-gray-100 qty-inc" data-id="${escHtml(item.id)}" aria-label="Aumentar cantidad">+</button>
            </div>
            <p class="text-xs font-semibold tracking-widest text-bf-red">${formatCOP(lineSubtotal)}</p>
          </div>
        </div>
        <button type="button" class="text-gray-400 hover:text-bf-black transition-colors p-1.5 remove-item" data-id="${escHtml(item.id)}" aria-label="Eliminar producto">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
      `;
      itemsContainer.appendChild(el);
    });

    itemsContainer.querySelectorAll('.qty-dec').forEach(btn => {
      btn.addEventListener('click', () => window.updateCartQty(btn.dataset.id, -1));
    });
    itemsContainer.querySelectorAll('.qty-inc').forEach(btn => {
      btn.addEventListener('click', () => window.updateCartQty(btn.dataset.id, 1));
    });
    itemsContainer.querySelectorAll('.remove-item').forEach(btn => {
      btn.addEventListener('click', () => window.removeFromCart(btn.dataset.id));
    });
  }

  const savings = Math.max(0, regularTotal - finalTotal);
  if (savingsRow && savingsEl) {
    if (savings > 0) {
      savingsRow.classList.remove('hidden');
      savingsEl.textContent = formatCOP(savings);
    } else {
      savingsRow.classList.add('hidden');
    }
  }

  countEl.textContent = count;
  totalEl.textContent = formatCOP(finalTotal);
}

// ── Checkout (WhatsApp) ───────────────────────────────────────────────────────

window.checkoutCart = function () {
  if (cart.length === 0) return alert('El carrito está vacío');

  let modal = document.getElementById('checkout-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'checkout-modal';
  modal.className = 'fixed inset-0 bg-black/60 z-[60] flex flex-col items-center justify-end md:justify-center fade-in px-4 pb-4 md:p-4';
  modal.innerHTML = `
    <div class="bg-white w-full max-w-sm p-8 shadow-2xl relative">
      <button onclick="document.getElementById('checkout-modal').remove()" aria-label="Cerrar checkout" class="absolute top-4 right-4 text-gray-400 hover:text-black">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
      </button>
      <h3 class="font-display tracking-[0.2em] font-bold uppercase text-lg mb-2">Datos de Envío</h3>
      <p class="text-xs tracking-widest opacity-60 mb-6 font-sans">Necesitamos estos datos para generar tu pedido y enviarlo por WhatsApp.</p>

      <div class="space-y-6 mb-8">
        <div>
          <label class="block text-[10px] uppercase tracking-[0.1em] font-bold opacity-50 mb-1">Nombre y Apellido</label>
          <input type="text" id="chk-name" class="w-full border-b border-gray-300 py-2 outline-none focus:border-black text-sm" placeholder="Ej. Camila Giraldo" />
        </div>
        <div>
          <label class="block text-[10px] uppercase tracking-[0.1em] font-bold opacity-50 mb-1">WhatsApp</label>
          <input type="tel" id="chk-phone" class="w-full border-b border-gray-300 py-2 outline-none focus:border-black text-sm" placeholder="Ej. 3001234567" />
        </div>
      </div>

      <button id="chk-submit" class="w-full bg-bf-black text-white text-[11px] font-bold tracking-[0.2em] uppercase py-4 hover:bg-gray-800 transition-colors shadow-lg">Confirmar y Enviar</button>
    </div>
  `;
  document.body.appendChild(modal);

  document.getElementById('chk-submit').addEventListener('click', async () => {
    const name = document.getElementById('chk-name').value.trim();
    const phone = document.getElementById('chk-phone').value.trim();
    if (!name || !phone) return alert('Por favor ingresa tu nombre y teléfono.');

    const btn = document.getElementById('chk-submit');
    btn.innerText = 'PROCESANDO...';
    btn.disabled = true;

    const checkoutItems = cart.map(item => ({
      id: item.id,
      name: item.name,
      brand: item.brand,
      size: item.size,
      quantity: item.quantity,
      price: getEffectiveUnitPrice(item, item.quantity)
    }));

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: checkoutItems, customerName: name, customerPhone: phone })
      });
      const json = await res.json();
      if (json.success && json.whatsappUrl) {
        cart = [];
        saveCart();
        updateCartUI();
        document.getElementById('checkout-modal').remove();
        window.open(json.whatsappUrl, '_blank');
      } else {
        alert(json.error || 'Error al procesar el pedido.');
      }
    } catch (e) {
      console.error('Checkout error:', e);
      alert('Hubo un error al procesar el pedido. Intenta de nuevo.');
    } finally {
      if (document.getElementById('chk-submit')) {
        document.getElementById('chk-submit').innerText = 'Confirmar y Enviar';
        document.getElementById('chk-submit').disabled = false;
      }
    }
  });
};

// ── UI ────────────────────────────────────────────────────────────────────────

function initUI() {
  const header = document.getElementById('main-header');
  const hero = document.getElementById('hero');
  const logo = document.getElementById('logo-img');

  const updateHeaderOnScroll = () => {
    if (!header) return;
    const isSolid = !hero || window.scrollY > 40;
    if (isSolid) {
      header.classList.add('header-solid');
      header.classList.remove('text-bf-white');
      if (logo) logo.src = '/logos/Bon Fragance horizontal oscuro.png';
    } else {
      header.classList.remove('header-solid');
      header.classList.add('text-bf-white');
      if (logo) logo.src = '/logos/Bon Fragance horizontal claro.png';
    }
  };

  if (header) {
    updateHeaderOnScroll();
    window.addEventListener('scroll', updateHeaderOnScroll, { passive: true });
  }

  // Lightbox events
  const lbModal = document.getElementById('product-lightbox');
  const lbClose = document.getElementById('lightbox-close');
  if (lbClose) lbClose.addEventListener('click', window.closeLightbox);
  if (lbModal) {
    lbModal.addEventListener('click', e => {
      if (e.target === lbModal) window.closeLightbox();
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') window.closeLightbox();
  });

  // Cart drawer
  window.openCart = function () {
    const dr = document.getElementById('cart-drawer');
    const ov = document.getElementById('cart-overlay');
    if (!dr || !ov) return;
    dr.classList.remove('translate-x-full');
    ov.classList.remove('hidden');
    setTimeout(() => ov.classList.remove('opacity-0'), 10);
  };

  function closeCart() {
    const dr = document.getElementById('cart-drawer');
    const ov = document.getElementById('cart-overlay');
    if (!dr || !ov) return;
    dr.classList.add('translate-x-full');
    ov.classList.add('opacity-0');
    setTimeout(() => ov.classList.add('hidden'), 300);
  }

  const tg = document.getElementById('cart-toggle');
  const cls = document.getElementById('cart-close');
  const ov = document.getElementById('cart-overlay');
  if (tg) tg.addEventListener('click', window.openCart);
  if (cls) cls.addEventListener('click', closeCart);
  if (ov) ov.addEventListener('click', closeCart);

  // Filters drawer (mobile)
  const filterSidebar = document.getElementById('filters-sidebar');
  const filterOverlay = document.getElementById('filter-overlay');

  window.openFilters = function () {
    if (!filterSidebar || !filterOverlay) return;
    filterSidebar.classList.remove('-translate-x-full');
    filterOverlay.classList.remove('hidden');
    setTimeout(() => filterOverlay.classList.remove('opacity-0'), 10);
  };

  function closeFilters() {
    if (!filterSidebar || !filterOverlay) return;
    filterSidebar.classList.add('-translate-x-full');
    filterOverlay.classList.add('opacity-0');
    setTimeout(() => filterOverlay.classList.add('hidden'), 300);
  }

  const fTg = document.getElementById('filter-toggle');
  const fCls = document.getElementById('filter-close');
  const fBtnM = document.getElementById('apply-filters-mobile');
  if (fTg) fTg.addEventListener('click', window.openFilters);
  if (fCls) fCls.addEventListener('click', closeFilters);
  if (filterOverlay) filterOverlay.addEventListener('click', closeFilters);
  if (fBtnM) fBtnM.addEventListener('click', closeFilters);
}
