/**
 * Bon Fragance — main.js
 * Catálogo (4/3/2/1), barra de filtros sticky horizontal con desplegables (single/multi),
 * buscador con dropdown (debounce 200ms + teclado), lightbox y carrito con precios por volumen.
 */

'use strict';

let cart = JSON.parse(localStorage.getItem('bf_cart')) || [];
let allProducts = [];
let filteredProducts = [];
let currentDisplayCount = 0;
const INITIAL_LOAD = 12;
const SCROLL_LOAD = 8;
const WHATSAPP_NUMBER = '573163358519';

let activeFilters = {
  search: '',
  category: '',
  family: '',
  size: '',
  occasion: '',
  intensity: '',
  notas: []
};

const FILTER_GROUPS = [
  { key: 'category', label: 'Categoría', multi: false },
  { key: 'family', label: 'Perfil Olfativo', multi: false },
  { key: 'size', label: 'Tamaño', multi: false },
  { key: 'occasion', label: 'Ocasión', multi: false },
  { key: 'intensity', label: 'Intensidad', multi: false },
  { key: 'notas', label: 'Notas Olfativas', multi: true, max: 3 }
];

let filterUIState = {
  openDropdown: null,
  search: { category: '', family: '', size: '', occasion: '', intensity: '', notas: '' },
  showAll: { category: false, family: false, size: false, occasion: false, intensity: false, notas: false },
  options: { category: [], family: [], size: [], occasion: [], intensity: [], notas: [] }
};

const NOTE_GROUPS = [
  { key: 'Cítricas', words: ['bergamota', 'limón', 'limon', 'lima', 'mandarina', 'naranja', 'naranja amarga', 'pomelo', 'citrico', 'cítrico', 'yuzu'] },
  { key: 'Florales', words: ['rosa', 'rosa silvestre', 'jazmín', 'jazmin', 'violeta', 'iris', 'freesia', 'magnolia', 'amapola', 'flor de loto', 'loto', 'flor de saúco', 'nenúfar', 'neroli', 'osmanto', 'ylang', 'lirio', 'peonía', 'nardo', 'aldehídos'] },
  { key: 'Amaderadas', words: ['cedro', 'sándalo', 'sandalo', 'vetiver', 'oud', 'madera', 'guayaco', 'abedul', 'musgo', 'bambú', 'pachulí', 'cobaña'] },
  { key: 'Orientales', words: ['ámbar', 'ambar', 'vainilla', 'incienso', 'cuero', 'tonka', 'almizcle', 'almizcle marino', 'almizcle negro', 'miel', 'café', 'cafe', 'canela', 'cardamomo', 'especias', 'pimienta', 'jengibre', 'tabaco', 'caramelo', 'cacao', 'pralinés', 'algodón de azúcar', 'cupcake'] },
  { key: 'Frutales', words: ['frambuesa', 'pera', 'manzana', 'kiwi', 'lichi', 'litchi', 'ciruela', 'durazno', 'frutos del bosque', 'granada', 'grosella', 'higo', 'maracuyá', 'melón', 'mora', 'piña', 'sandia', 'sandía', 'coco', 'vino tinto'] },
  { key: 'Aromáticas', words: ['lavanda', 'menta', 'salvia', 'enebro', 'laurel', 'té verde', 'te verde', 'marino', 'sal marina'] }
];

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

function getNoteCategory(note) {
  const lower = String(note || '').toLowerCase().trim();
  for (const g of NOTE_GROUPS) {
    if (g.words.includes(lower)) return g.key;
  }
  return 'Otras';
}

function getLineSubtotal(quantity, product) {
  const qty = Math.max(1, Number(quantity) || 1);
  const base = Number(product.price) || 0;

  if (qty === 2 && product.price_2 !== null && product.price_2 !== undefined && Number(product.price_2) > 0) {
    return Number(product.price_2);
  }
  if (qty === 3 && product.price_3 !== null && product.price_3 !== undefined && Number(product.price_3) > 0) {
    return Number(product.price_3);
  }
  if (qty >= 4) {
    const unitTiers = [
      { min: 30, val: product.price_30 },
      { min: 12, val: product.price_12 },
      { min: 6, val: product.price_6 },
      { min: 4, val: product.price_4 }
    ];
    for (const t of unitTiers) {
      if (qty >= t.min && t.val !== null && t.val !== undefined && Number(t.val) > 0) {
        return qty * Number(t.val);
      }
    }
  }
  return qty * base;
}

function getEffectiveUnitPrice(quantity, product) {
  const qty = Math.max(1, Number(quantity) || 1);
  const subtotal = getLineSubtotal(qty, product);
  return Math.round(subtotal / qty);
}

function getGroupMaxTierPrice(items, field) {
  let maxVal = 0;
  for (const item of items) {
    const val = item[field] !== null && item[field] !== undefined ? Number(item[field]) : 0;
    if (!Number.isNaN(val) && val > maxVal) {
      maxVal = val;
    }
  }
  return maxVal;
}

function getGroupProgressText(totalQty) {
  if (totalQty <= 1) return 'Agrega 1 más para el precio de 2';
  if (totalQty === 2) return 'Agrega 1 más para el precio de 3';
  if (totalQty === 3) return 'Agrega 1 más para el precio de 4';
  if (totalQty <= 5) return `Agrega ${6 - totalQty} más para el precio de 6`;
  if (totalQty <= 11) return `Agrega ${12 - totalQty} más para el precio de 12`;
  if (totalQty <= 29) return `Agrega ${30 - totalQty} más para el precio de 30`;
  return 'Ya tienes el mejor precio por cantidad';
}

function calculateGroupedCart(cartItems) {
  const groupMap = new Map();

  for (const rawItem of (cartItems || [])) {
    const qty = Math.max(1, Number(rawItem.quantity) || 1);
    const unitPrice = Math.round(Number(rawItem.price) || 0);
    if (!groupMap.has(unitPrice)) {
      groupMap.set(unitPrice, []);
    }
    groupMap.get(unitPrice).push({ item: rawItem, qty });
  }

  const groups = [];
  let totalCount = 0;
  let totalSavings = 0;
  let finalTotal = 0;

  for (const [unitPrice, entries] of groupMap.entries()) {
    const rawItems = entries.map(e => e.item);
    const totalQty = entries.reduce((sum, e) => sum + e.qty, 0);
    const regularTotal = unitPrice * totalQty;

    let groupTotal = regularTotal;
    if (totalQty === 1) {
      groupTotal = unitPrice;
    } else if (totalQty === 2) {
      const maxP2 = getGroupMaxTierPrice(rawItems, 'price_2');
      groupTotal = maxP2 > 0 ? maxP2 : regularTotal;
    } else if (totalQty === 3) {
      const maxP3 = getGroupMaxTierPrice(rawItems, 'price_3');
      groupTotal = maxP3 > 0 ? maxP3 : regularTotal;
    } else if (totalQty >= 4 && totalQty <= 5) {
      const maxP4 = getGroupMaxTierPrice(rawItems, 'price_4');
      groupTotal = maxP4 > 0 ? maxP4 * totalQty : regularTotal;
    } else if (totalQty >= 6 && totalQty <= 11) {
      const maxP6 = getGroupMaxTierPrice(rawItems, 'price_6');
      groupTotal = maxP6 > 0 ? maxP6 * totalQty : regularTotal;
    } else if (totalQty >= 12 && totalQty <= 29) {
      const maxP12 = getGroupMaxTierPrice(rawItems, 'price_12');
      groupTotal = maxP12 > 0 ? maxP12 * totalQty : regularTotal;
    } else if (totalQty >= 30) {
      const maxP30 = getGroupMaxTierPrice(rawItems, 'price_30');
      groupTotal = maxP30 > 0 ? maxP30 * totalQty : regularTotal;
    }

    // Reparto proporcional exacto con ajuste en la última referencia
    const weights = entries.map(e => unitPrice * e.qty);
    const sumWeights = weights.reduce((sum, w) => sum + w, 0);
    let allocated = 0;

    const groupEntries = entries.map((e, idx) => {
      let subtotal = 0;
      if (sumWeights > 0 && groupTotal > 0) {
        if (idx === entries.length - 1) {
          subtotal = groupTotal - allocated;
        } else {
          subtotal = Math.round((groupTotal * weights[idx]) / sumWeights);
          allocated += subtotal;
        }
      }
      return {
        item: e.item,
        qty: e.qty,
        subtotal,
        effectiveUnitPrice: Math.round(subtotal / e.qty)
      };
    });

    const groupSavings = totalQty > 1 ? Math.max(0, regularTotal - groupTotal) : 0;

    groups.push({
      unitPrice,
      totalQty,
      regularTotal,
      groupTotal,
      groupSavings,
      progressText: getGroupProgressText(totalQty),
      items: groupEntries
    });

    totalCount += totalQty;
    totalSavings += groupSavings;
    finalTotal += groupTotal;
  }

  return {
    groups,
    totalCount,
    totalSavings: Math.max(0, totalSavings),
    finalTotal
  };
}

function formatCOP(amount) {
  return `$${(Number(amount) || 0).toLocaleString('es-CO')}`;
}

function normalizeProduct(p) {
  const notes = parseNotesField(p.notes);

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
    notes,
    images
  };
}

function matchesSearchQuery(p, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const matchName = (p.name || '').toLowerCase().includes(q);
  const matchBrand = (p.brand || '').toLowerCase().includes(q);
  const matchNotes = (p.notes || []).join(' ').toLowerCase().includes(q);
  return matchName || matchBrand || matchNotes;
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
      activeFilters = { search: '', category: '', family: '', size: '', occasion: '', intensity: '', notas: [] };
      Object.keys(filterUIState.search).forEach(k => { filterUIState.search[k] = ''; });
      filterUIState.openDropdown = null;
      const sDesktop = document.getElementById('search-input');
      const sMobile = document.getElementById('search-input-mobile');
      if (sDesktop) sDesktop.value = '';
      if (sMobile) sMobile.value = '';
      renderDesktopFilterBar();
      renderMobileChipFilters();
      applyFiltersAndRender();
    };

    ['reset-filters', 'clear-chips-btn', 'empty-reset-btn', 'mobile-reset-btn'].forEach(id => {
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

// ── Search with 200ms Debounce, Dropdown & Keyboard Nav ───────────────────────

function initSearch() {
  const pairs = [
    { input: document.getElementById('search-input'), dropdown: document.getElementById('search-dropdown'), box: document.getElementById('search-box-desktop') },
    { input: document.getElementById('search-input-mobile'), dropdown: document.getElementById('search-dropdown-mobile'), box: document.getElementById('search-box-mobile') }
  ].filter(p => p.input && p.dropdown);

  let debounceTimer = null;

  const hideAllDropdowns = () => {
    pairs.forEach(p => p.dropdown.classList.add('hidden'));
  };

  const renderDropdown = (pair, query) => {
    const q = query.trim();
    if (!q) {
      pair.dropdown.classList.add('hidden');
      pair.dropdown.innerHTML = '';
      return;
    }

    const matches = allProducts.filter(p => matchesSearchQuery(p, q));
    const topMatches = matches.slice(0, 6);
    pair.activeIndex = -1;

    if (matches.length === 0) {
      pair.dropdown.innerHTML = `
        <div class="p-4 text-center text-xs text-gray-500">
          No se encontraron fragancias para "${escHtml(q)}".
        </div>
      `;
      pair.dropdown.classList.remove('hidden');
      return;
    }

    pair.dropdown.innerHTML = `
      <div class="divide-y divide-gray-100">
        ${topMatches.map((p, idx) => {
          const thumb = p.image || (p.images[0] && p.images[0].url) || '/logos/Bon Fragance cuadrado oscuro.png';
          return `
            <button type="button" data-idx="${idx}" data-id="${escHtml(p.id)}" class="search-suggestion w-full flex items-center gap-3 p-3 text-left hover:bg-bf-vapor transition-colors">
              <div class="w-10 h-10 bg-bf-vapor flex-shrink-0 flex items-center justify-center p-1">
                <img src="${escHtml(thumb)}" alt="${escHtml(p.name)}" class="w-full h-full object-contain mix-blend-multiply" onerror="this.src='/logos/Bon Fragance cuadrado oscuro.png'"/>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-[10px] font-display uppercase tracking-widest opacity-60 truncate">${escHtml(p.brand)}</p>
                <p class="text-xs font-semibold uppercase tracking-wider truncate">${escHtml(p.name)}</p>
              </div>
              <span class="text-xs font-semibold text-bf-red whitespace-nowrap">${formatCOP(p.price)}</span>
            </button>
          `;
        }).join('')}
      </div>
      <button type="button" class="search-view-all w-full py-2.5 px-3 bg-bf-vapor border-t border-gray-200 text-[10px] uppercase tracking-widest font-semibold text-center hover:bg-gray-100 transition-colors">
        Ver todos los resultados (${matches.length})
      </button>
    `;

    pair.dropdown.querySelectorAll('.search-suggestion').forEach(btn => {
      btn.addEventListener('click', () => {
        const prod = allProducts.find(x => x.id === btn.dataset.id);
        hideAllDropdowns();
        if (prod) window.openLightbox(prod);
      });
    });

    const viewAllBtn = pair.dropdown.querySelector('.search-view-all');
    if (viewAllBtn) {
      viewAllBtn.addEventListener('click', () => {
        hideAllDropdowns();
        const cat = document.getElementById('catalogo');
        if (cat) cat.scrollIntoView({ behavior: 'smooth' });
      });
    }

    pair.dropdown.classList.remove('hidden');
  };

  pairs.forEach(pair => {
    pair.activeIndex = -1;

    pair.input.addEventListener('input', e => {
      const val = e.target.value;
      pairs.forEach(other => {
        if (other !== pair) other.input.value = val;
      });
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        activeFilters.search = val.trim();
        applyFiltersAndRender();
        renderDropdown(pair, val);
      }, 200);
    });

    pair.input.addEventListener('focus', () => {
      if (pair.input.value.trim()) renderDropdown(pair, pair.input.value);
    });

    pair.input.addEventListener('keydown', e => {
      const items = Array.from(pair.dropdown.querySelectorAll('.search-suggestion'));
      if (e.key === 'Escape') {
        hideAllDropdowns();
        return;
      }
      if (pair.dropdown.classList.contains('hidden') || items.length === 0) {
        if (e.key === 'Enter') {
          e.preventDefault();
          const cat = document.getElementById('catalogo');
          if (cat) cat.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        pair.activeIndex = (pair.activeIndex + 1) % items.length;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        pair.activeIndex = (pair.activeIndex - 1 + items.length) % items.length;
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (pair.activeIndex >= 0 && items[pair.activeIndex]) {
          items[pair.activeIndex].click();
        } else {
          hideAllDropdowns();
          const cat = document.getElementById('catalogo');
          if (cat) cat.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      } else {
        return;
      }

      items.forEach((el, idx) => {
        el.classList.toggle('bg-bf-vapor', idx === pair.activeIndex);
      });
      if (items[pair.activeIndex]) items[pair.activeIndex].scrollIntoView({ block: 'nearest' });
    });
  });

  document.addEventListener('click', e => {
    const clickedInside = pairs.some(p => p.box && p.box.contains(e.target));
    if (!clickedInside) hideAllDropdowns();
  });
}

// ── Filters (Top Sticky Horizontal Dropdowns on Desktop + Drawer on Mobile) ──

function initFilters() {
  const sets = { category: new Set(), family: new Set(), size: new Set(), occasion: new Set(), intensity: new Set(), notas: new Set() };

  allProducts.forEach(p => {
    ['category', 'family', 'size', 'occasion', 'intensity'].forEach(field => {
      const val = p[field] ? String(p[field]).trim() : '';
      if (val && val !== 'Otro') sets[field].add(val);
    });
    (p.notes || []).forEach(n => { if (n) sets.notas.add(n.trim()); });
  });

  Object.keys(sets).forEach(k => {
    filterUIState.options[k] = Array.from(sets[k]).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  });

  renderDesktopFilterBar();
  renderMobileChipFilters();

  document.addEventListener('click', e => {
    const bar = document.getElementById('desktop-filter-bar');
    if (bar && !bar.contains(e.target) && filterUIState.openDropdown) {
      filterUIState.openDropdown = null;
      renderDesktopFilterBar();
    }
  });
}

function buildGroupOptionsHTML(group) {
  const q = filterUIState.search[group.key].toLowerCase();
  const allOpts = filterUIState.options[group.key] || [];
  const matching = allOpts.filter(v => !q || v.toLowerCase().includes(q));
  const shouldTruncate = !q && !filterUIState.showAll[group.key] && matching.length > 8;

  let optionsHtml = '';

  if (group.key === 'notas') {
    const groupOrder = ['Cítricas', 'Florales', 'Amaderadas', 'Orientales', 'Frutales', 'Aromáticas', 'Otras'];
    const grouped = new Map();
    groupOrder.forEach(g => grouped.set(g, []));
    matching.forEach(n => grouped.get(getNoteCategory(n)).push(n));

    let remaining = shouldTruncate ? 8 : Infinity;
    const maxReached = activeFilters.notas.length >= 3;

    for (const groupName of groupOrder) {
      const items = grouped.get(groupName);
      if (!items || items.length === 0) continue;
      if (remaining <= 0) break;

      const slice = items.slice(0, remaining);
      remaining -= slice.length;

      optionsHtml += `
        <div class="mb-2 last:mb-0">
          <p class="text-[9px] uppercase tracking-widest font-bold opacity-45 mb-1">${escHtml(groupName)}</p>
          <div class="flex flex-col gap-1">
            ${slice.map(n => {
              const isSelected = activeFilters.notas.includes(n);
              const isDisabled = maxReached && !isSelected;
              return `
                <label class="flex items-center gap-2 py-0.5 text-[11px] ${isDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:opacity-75'}">
                  <input type="checkbox" value="${escHtml(n)}" ${isSelected ? 'checked' : ''} ${isDisabled ? 'disabled' : ''} class="filter-opt-multi accent-bf-black" data-key="notas">
                  <span>${escHtml(n)}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }
  } else {
    const visible = shouldTruncate ? matching.slice(0, 8) : matching;
    optionsHtml = visible.map(val => {
      const isSelected = activeFilters[group.key] === val;
      return `
        <button type="button" data-key="${group.key}" data-val="${escHtml(val)}" class="filter-opt-single w-full text-left px-2 py-1.5 text-[11px] tracking-wider flex items-center justify-between transition-colors ${isSelected ? 'bg-bf-black text-bf-white font-semibold' : 'hover:bg-bf-vapor text-bf-black'}">
          <span class="truncate">${escHtml(val)}</span>
          ${isSelected ? '<span class="text-[10px] ml-2">✓</span>' : ''}
        </button>
      `;
    }).join('');
  }

  const toggleHtml = (!q && matching.length > 8)
    ? `<button type="button" data-toggle="${group.key}" class="filter-toggle-more mt-2 text-[10px] uppercase tracking-widest font-semibold text-bf-red hover:opacity-70">${filterUIState.showAll[group.key] ? 'Ver menos' : `Ver más (${matching.length - 8})`}</button>`
    : '';

  return `
    ${group.key === 'notas' ? `<div class="flex justify-between items-center mb-2 text-[10px] uppercase tracking-widest"><span class="opacity-50">Máximo 3</span><span class="font-bold ${activeFilters.notas.length >= 3 ? 'text-bf-red' : 'text-bf-black'}">${activeFilters.notas.length}/3</span></div>` : ''}
    <input type="search" data-search="${group.key}" value="${escHtml(filterUIState.search[group.key])}" placeholder="Buscar ${escHtml(group.label.toLowerCase())}..." class="filter-inner-search w-full border border-gray-200 rounded-lg px-2.5 py-1.5 mb-2.5 text-[11px] tracking-wider outline-none focus:border-bf-black bg-transparent" />
    <div class="max-h-56 overflow-y-auto pr-1">
      ${optionsHtml || '<p class="text-[10px] opacity-50 py-1">Sin coincidencias</p>'}
    </div>
    ${toggleHtml}
  `;
}

function bindGroupInteractions(container, isDesktop) {
  container.querySelectorAll('.filter-inner-search').forEach(inp => {
    inp.addEventListener('click', e => e.stopPropagation());
    inp.addEventListener('input', e => {
      const key = inp.dataset.search;
      filterUIState.search[key] = e.target.value;
      const pos = e.target.selectionStart;
      if (isDesktop) {
        renderDesktopFilterBar();
        const ref = document.querySelector(`#desktop-filter-bar .filter-inner-search[data-search="${key}"]`);
        if (ref) { ref.focus(); ref.setSelectionRange(pos, pos); }
      } else {
        renderMobileFilterGroups();
        const ref = document.querySelector(`#mobile-filter-groups .filter-inner-search[data-search="${key}"]`);
        if (ref) { ref.focus(); ref.setSelectionRange(pos, pos); }
      }
    });
  });

  container.querySelectorAll('.filter-toggle-more').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const key = btn.dataset.toggle;
      filterUIState.showAll[key] = !filterUIState.showAll[key];
      renderDesktopFilterBar();
      renderMobileFilterGroups();
    });
  });

  container.querySelectorAll('.filter-opt-single').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const key = btn.dataset.key;
      const val = btn.dataset.val;
      activeFilters[key] = activeFilters[key] === val ? '' : val;
      if (isDesktop) filterUIState.openDropdown = null;
      renderDesktopFilterBar();
      renderMobileChipFilters();
      applyFiltersAndRender();
    });
  });

  container.querySelectorAll('.filter-opt-multi').forEach(cb => {
    cb.addEventListener('click', e => e.stopPropagation());
    cb.addEventListener('change', e => {
      const val = cb.value;
      if (e.target.checked) {
        if (activeFilters.notas.length < 3 && !activeFilters.notas.includes(val)) {
          activeFilters.notas.push(val);
        } else {
          e.target.checked = false;
        }
      } else {
        activeFilters.notas = activeFilters.notas.filter(n => n !== val);
      }
      renderDesktopFilterBar();
      renderMobileChipFilters();
      applyFiltersAndRender();
    });
  });
}

function renderDesktopFilterBar() {
  const bar = document.getElementById('desktop-filter-bar');
  if (!bar) return;

  bar.innerHTML = FILTER_GROUPS.map(group => {
    const isOpen = filterUIState.openDropdown === group.key;
    const activeVal = group.multi ? activeFilters.notas.length : activeFilters[group.key];
    const hasActive = group.multi ? activeVal > 0 : Boolean(activeVal);
    const badgeText = group.multi ? (hasActive ? `${activeVal}/3` : '') : (hasActive ? activeVal : '');

    return `
      <div class="relative">
        <button type="button" data-dd-toggle="${group.key}" class="dd-btn inline-flex items-center gap-2 px-4 py-2 border rounded-full text-[10px] uppercase tracking-widest font-semibold transition-colors ${hasActive || isOpen ? 'border-bf-black bg-bf-black text-bf-white' : 'border-gray-200 bg-bf-white text-bf-black hover:border-bf-black'}">
          <span>${escHtml(group.label)}</span>
          ${badgeText ? `<span class="text-[9px] opacity-80 max-w-[90px] truncate">(${escHtml(badgeText)})</span>` : ''}
          <svg class="w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
        </button>
        ${isOpen ? `
          <div class="absolute left-0 top-full mt-2 w-64 bg-bf-white border border-gray-200 rounded-2xl shadow-2xl p-4 z-40">
            ${buildGroupOptionsHTML(group)}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  bar.querySelectorAll('.dd-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const key = btn.dataset.ddToggle;
      filterUIState.openDropdown = filterUIState.openDropdown === key ? null : key;
      renderDesktopFilterBar();
    });
  });

  bindGroupInteractions(bar, true);
}

function renderMobileChipFilters() {
  const container = document.getElementById('mobile-chip-filters');
  if (!container) return;

  const genderPreferred = ['Hombres', 'Mujeres', 'Unisex'];
  const existingCats = filterUIState.options.category || [];
  const genderOpts = [
    ...genderPreferred,
    ...existingCats.filter(c => !genderPreferred.includes(c))
  ];

  const mobileGroups = [
    { key: 'category', label: 'Género', options: genderOpts },
    { key: 'intensity', label: 'Intensidad', options: filterUIState.options.intensity || [] },
    { key: 'family', label: 'Familia olfativa', options: filterUIState.options.family || [] }
  ];

  container.innerHTML = mobileGroups
    .filter(g => g.options.length > 0)
    .map(g => `
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-widest opacity-60 mb-1.5">${escHtml(g.label)}</p>
        <div class="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          ${g.options.map(val => {
            const isActive = activeFilters[g.key] === val;
            return `
              <button type="button" data-mchip-key="${g.key}" data-mchip-val="${escHtml(val)}" class="mobile-chip shrink-0 px-4 py-2 text-[11px] uppercase tracking-wider font-semibold rounded-full border transition-colors whitespace-nowrap ${isActive ? 'bg-bf-black text-bf-white border-bf-black' : 'bg-bf-white text-bf-black border-gray-200 hover:border-bf-black'}">
                ${escHtml(val)}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `).join('');

  container.querySelectorAll('.mobile-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.mchipKey;
      const val = btn.dataset.mchipVal;
      activeFilters[key] = activeFilters[key] === val ? '' : val;
      renderDesktopFilterBar();
      renderMobileChipFilters();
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
  FILTER_GROUPS.filter(g => !g.multi).forEach(g => {
    if (activeFilters[g.key]) {
      chips.push({ key: g.key, value: activeFilters[g.key], label: `${g.label}: ${activeFilters[g.key]}` });
    }
  });
  activeFilters.notas.forEach(n => chips.push({ key: 'notas', value: n, label: `Nota: ${n}` }));

  if (chips.length === 0) {
    bar.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  bar.classList.remove('hidden');
  container.innerHTML = chips.map(c => `
    <button type="button" data-chip-key="${escHtml(c.key)}" data-chip-val="${escHtml(c.value)}" class="inline-flex items-center gap-1.5 bg-bf-vapor border border-gray-200 rounded-full px-3.5 py-1.5 text-[10px] uppercase tracking-widest hover:border-bf-black transition-colors">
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
      } else if (key === 'notas') {
        activeFilters.notas = activeFilters.notas.filter(v => v !== val);
      } else {
        activeFilters[key] = '';
      }
      renderDesktopFilterBar();
      renderMobileChipFilters();
      applyFiltersAndRender();
    });
  });
}

function applyFiltersAndRender() {
  filteredProducts = allProducts.filter(p => {
    if (!p.is_visible) return false;
    if (activeFilters.search && !matchesSearchQuery(p, activeFilters.search)) return false;
    if (activeFilters.category && activeFilters.category !== p.category) return false;
    if (activeFilters.family && activeFilters.family !== p.family) return false;
    if (activeFilters.size && activeFilters.size !== p.size) return false;
    if (activeFilters.occasion && activeFilters.occasion !== p.occasion) return false;
    if (activeFilters.intensity && activeFilters.intensity !== p.intensity) return false;
    if (activeFilters.notas.length > 0) {
      const pNotes = p.notes || [];
      if (!pNotes.some(n => activeFilters.notas.includes(n))) return false;
    }
    return true;
  });

  currentDisplayCount = 0;
  const grid = document.getElementById('shop-grid');
  const emptyState = document.getElementById('empty-state');
  if (grid) grid.innerHTML = '';

  const totalFound = filteredProducts.length;
  ['product-count', 'mobile-filter-count'].forEach(id => {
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
    card.className = 'group flex flex-col border border-gray-100 bg-bf-white rounded-2xl overflow-hidden min-w-0 fade-in';
    const hasCompare = prod.compare_at_price && prod.compare_at_price > prod.price;
    const hasVolume = prod.price_2 && prod.price_2 > 0;
    const imgSrc = prod.image || (prod.images[0] && prod.images[0].url) || '/logos/Bon Fragance cuadrado oscuro.png';

    card.innerHTML = `
      <div class="relative w-full aspect-square overflow-hidden bg-bf-vapor flex items-center justify-center p-2.5 sm:p-4 pb-11 sm:pb-12 cursor-pointer view-trigger" data-id="${escHtml(prod.id)}">
        <img src="${escHtml(imgSrc)}" alt="${escHtml(prod.brand)} ${escHtml(prod.name)}" class="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-500 ease-out" onerror="this.src='/logos/Bon Fragance cuadrado oscuro.png'" />
        ${prod.is_out_of_stock ? '<span class="absolute top-2 left-2 bg-bf-black text-bf-white text-[9px] uppercase tracking-widest font-semibold px-2 py-0.5 rounded-full z-10">Agotado</span>' : ''}

        <!-- Botones sobre la foto en la parte inferior con degradado oscuro suave -->
        <div class="absolute inset-x-0 bottom-0 p-2 pt-6 bg-gradient-to-t from-black/75 via-black/40 to-transparent z-20 opacity-100 translate-y-0 md:opacity-0 md:translate-y-2 md:group-hover:opacity-100 md:group-hover:translate-y-0 transition-all duration-200">
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" class="bg-bf-white/95 text-bf-black py-1.5 sm:py-2 rounded-xl text-[9px] sm:text-[10px] tracking-widest uppercase font-semibold hover:bg-bf-white transition-colors view-trigger" data-id="${escHtml(prod.id)}">
              Ver
            </button>
            ${prod.is_out_of_stock
              ? `<button type="button" disabled class="bg-gray-300/90 text-gray-700 py-1.5 sm:py-2 rounded-xl text-[9px] sm:text-[10px] tracking-widest uppercase font-semibold cursor-not-allowed">Agotado</button>`
              : `<button type="button" class="bg-bf-red text-bf-white py-1.5 sm:py-2 rounded-xl text-[9px] sm:text-[10px] tracking-widest uppercase font-semibold hover:bg-bf-red-light transition-colors add-to-cart" data-id="${escHtml(prod.id)}">Agregar</button>`
            }
          </div>
        </div>
      </div>
      <div class="p-2.5 sm:p-3 flex-1 flex flex-col justify-between text-center min-w-0">
        <div>
          <p class="font-display tracking-[0.1em] text-[10px] sm:text-[11px] uppercase text-bf-black truncate">${escHtml(prod.brand)}</p>
          <h3 class="font-sans text-[11px] sm:text-xs font-semibold tracking-wider mt-0.5 uppercase line-clamp-2 min-h-[28px] sm:min-h-[30px] cursor-pointer hover:opacity-70 view-trigger" data-id="${escHtml(prod.id)}">${escHtml(prod.name)}</h3>
          <div class="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
            ${hasCompare ? `<span class="text-[10px] sm:text-[11px] text-gray-400 line-through">${formatCOP(prod.compare_at_price)}</span>` : ''}
            <span class="text-xs sm:text-sm font-semibold tracking-wider text-bf-red">${formatCOP(prod.price)}</span>
          </div>
          ${hasVolume ? '<p class="text-[9px] uppercase tracking-wider text-bf-gold font-semibold mt-1">Lleva 2 y paga menos</p>' : '<p class="text-[9px] mt-1 opacity-0 select-none">-</p>'}
        </div>
      </div>
    `;
    grid.appendChild(card);
  });

  grid.querySelectorAll('.view-trigger:not(.bound)').forEach(el => {
    el.classList.add('bound');
    el.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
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

  const displayNotes = (product.notes || []).slice(0, 3);

  const qtyOptions = [
    { qty: 1, title: '1 unidad', priceText: formatCOP(product.price), available: (Number(product.price) || 0) > 0 },
    { qty: 2, title: '2 unidades', priceText: formatCOP(product.price_2), available: product.price_2 !== null && product.price_2 !== undefined && Number(product.price_2) > 0 },
    { qty: 3, title: '3 unidades', priceText: formatCOP(product.price_3), available: product.price_3 !== null && product.price_3 !== undefined && Number(product.price_3) > 0 },
    { qty: 4, title: 'Desde 4', priceText: `${formatCOP(product.price_4)} c/u`, available: product.price_4 !== null && product.price_4 !== undefined && Number(product.price_4) > 0 },
    { qty: 12, title: 'Desde 12', priceText: `${formatCOP(product.price_12)} c/u`, available: product.price_12 !== null && product.price_12 !== undefined && Number(product.price_12) > 0 },
    { qty: 30, title: 'Desde 30', priceText: `${formatCOP(product.price_30)} c/u`, available: product.price_30 !== null && product.price_30 !== undefined && Number(product.price_30) > 0 }
  ].filter(o => o.available);

  const hasCompare = product.compare_at_price && product.compare_at_price > product.price;
  const waMsg = encodeURIComponent(`¡Hola! Quisiera consultar disponibilidad de ${product.brand} - ${product.name} (${product.size || ''}).`);

  content.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10 w-full max-w-full">
      <!-- Galería -->
      <div class="space-y-3 min-w-0">
        <div class="aspect-square bg-bf-vapor rounded-2xl flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
          <img id="lb-main-img" src="${escHtml(images[0].url)}" alt="${escHtml(product.brand)} ${escHtml(product.name)}" class="w-full h-full object-contain mix-blend-multiply" onerror="this.src='/logos/Bon Fragance cuadrado oscuro.png'" />
          ${product.is_out_of_stock ? '<span class="absolute top-3 left-3 bg-bf-black text-bf-white text-[10px] uppercase tracking-widest font-semibold px-3 py-1 rounded-full">Agotado</span>' : ''}
        </div>
        ${images.length > 1 ? `
          <div class="grid grid-cols-5 gap-2">
            ${images.map((img, idx) => `
              <button type="button" class="lb-thumb aspect-square bg-bf-vapor rounded-xl border ${idx === 0 ? 'border-bf-black' : 'border-gray-200'} p-1.5 hover:border-bf-black transition-colors" data-url="${escHtml(img.url)}">
                <img src="${escHtml(img.url)}" alt="${escHtml(img.alt_text || product.name)}" class="w-full h-full object-contain mix-blend-multiply" />
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Detalle -->
      <div class="flex flex-col justify-between space-y-5 min-w-0">
        <div>
          <p class="font-display text-xs tracking-[0.2em] uppercase opacity-60">${escHtml(product.brand)}</p>
          <h2 class="font-display text-xl sm:text-2xl md:text-3xl tracking-widest uppercase mt-1 leading-tight break-words">${escHtml(product.name)}</h2>

          <div class="mt-2.5 flex items-baseline gap-3">
            <span id="lb-unit-price" class="text-2xl font-light tracking-widest text-bf-red">${formatCOP(product.price)}</span>
            ${hasCompare ? `<span class="text-sm text-gray-400 line-through">${formatCOP(product.compare_at_price)}</span>` : ''}
          </div>
          <p class="text-[11px] uppercase tracking-widest opacity-60 mt-1">
            Subtotal: <span id="lb-subtotal" class="font-semibold text-bf-black">${formatCOP(product.price)}</span>
            <span id="lb-savings-line" class="hidden ml-2 text-bf-red font-semibold"></span>
          </p>

          ${product.description ? `<p class="text-xs md:text-sm leading-relaxed opacity-80 mt-3">${escHtml(product.description)}</p>` : ''}

          <!-- Ficha técnica -->
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 border-y border-gray-100 py-4 my-4 text-[10px] uppercase tracking-widest">
            <div><span class="block opacity-40 mb-0.5">Tamaño</span><span class="font-semibold">${escHtml(product.size || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Tipo</span><span class="font-semibold">${escHtml(product.type || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Categoría</span><span class="font-semibold">${escHtml(product.category || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Ocasión</span><span class="font-semibold">${escHtml(product.occasion || '-')}</span></div>
            <div><span class="block opacity-40 mb-0.5">Intensidad</span><span class="font-semibold">${escHtml(product.intensity || '-')}</span></div>
          </div>

          <!-- Perfil Olfativo y Notas Olfativas -->
          <div class="space-y-3 mb-5">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-[0.2em] opacity-50 mb-1">Perfil Olfativo</p>
              <p class="text-xs font-semibold uppercase tracking-widest">${escHtml(product.family || '-')}</p>
            </div>
            ${displayNotes.length > 0 ? `
              <div>
                <p class="text-[10px] font-bold uppercase tracking-[0.2em] opacity-50 mb-1.5">Notas Olfativas</p>
                <div class="flex flex-wrap gap-1.5">
                  ${displayNotes.map(n => `<span class="bg-bf-vapor border border-gray-200 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest rounded-full text-gray-700">${escHtml(n)}</span>`).join('')}
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Elige tu cantidad (grilla de 2 columnas con botones seleccionables) -->
          ${!product.is_out_of_stock && qtyOptions.length > 0 ? `
            <div class="bg-bf-vapor border border-gray-100 rounded-2xl p-3.5 sm:p-4 mb-4">
              <p class="text-[10px] font-bold uppercase tracking-[0.2em] mb-2.5">Elige tu cantidad</p>
              <div class="grid grid-cols-2 gap-2.5" id="lb-qty-options">
                ${qtyOptions.map(opt => `
                  <button type="button" data-tier-qty="${opt.qty}" class="lb-qty-opt rounded-xl border p-2.5 sm:p-3 text-left transition-all ${opt.qty === 1 ? 'border-bf-red bg-bf-red/5' : 'border-gray-200 bg-bf-white hover:border-bf-black'}">
                    <span class="block text-[10px] uppercase tracking-wider font-semibold text-gray-600">${escHtml(opt.title)}</span>
                    <span class="block text-xs sm:text-sm font-bold tracking-wider text-bf-black mt-0.5">${escHtml(opt.priceText)}</span>
                  </button>
                `).join('')}
              </div>
              <p class="text-[10px] tracking-wider opacity-70 mt-3">Combina referencias de la misma tarifa para alcanzar el descuento.</p>
            </div>
          ` : ''}
        </div>

        <!-- Acción compra / Agotado -->
        <div class="sticky bottom-0 bg-bf-white pt-3 pb-1 border-t border-gray-100 md:border-0 md:pt-0 md:static z-20">
          ${product.is_out_of_stock ? `
            <div class="space-y-2.5">
              <p class="text-xs uppercase tracking-widest font-semibold text-bf-red">Producto actualmente agotado</p>
              <a href="https://wa.me/${WHATSAPP_NUMBER}?text=${waMsg}" target="_blank" class="block w-full text-center bg-bf-black text-bf-white py-3.5 rounded-xl text-xs tracking-[0.2em] uppercase font-semibold hover:bg-gray-800 transition-colors">
                Consultar por WhatsApp
              </a>
            </div>
          ` : `
            <div class="flex items-center gap-2.5">
              <div class="flex items-center border border-gray-300 rounded-xl overflow-hidden bg-bf-white">
                <button type="button" id="lb-qty-minus" aria-label="Disminuir cantidad" class="w-9 h-11 text-base hover:bg-gray-100 transition-colors">-</button>
                <span id="lb-qty-val" class="w-9 text-center text-xs font-semibold">1</span>
                <button type="button" id="lb-qty-plus" aria-label="Aumentar cantidad" class="w-9 h-11 text-base hover:bg-gray-100 transition-colors">+</button>
              </div>
              <button type="button" id="lb-add-cart" class="flex-1 bg-bf-red text-bf-white py-3.5 px-3 rounded-xl text-[11px] tracking-[0.1em] uppercase font-semibold hover:bg-bf-red-light transition-colors shadow-md">
                Agregar 1 · Total ${formatCOP(product.price)}
              </button>
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  content.querySelectorAll('.lb-thumb').forEach(btn => {
    btn.addEventListener('click', () => {
      const mainImg = document.getElementById('lb-main-img');
      if (mainImg) mainImg.src = btn.dataset.url;
      content.querySelectorAll('.lb-thumb').forEach(b => b.classList.replace('border-bf-black', 'border-gray-200'));
      btn.classList.replace('border-gray-200', 'border-bf-black');
    });
  });

  let lbQty = 1;
  const qtyEl = document.getElementById('lb-qty-val');
  const unitPriceEl = document.getElementById('lb-unit-price');
  const subtotalEl = document.getElementById('lb-subtotal');
  const savingsLineEl = document.getElementById('lb-savings-line');
  const minusBtn = document.getElementById('lb-qty-minus');
  const plusBtn = document.getElementById('lb-qty-plus');
  const addBtn = document.getElementById('lb-add-cart');
  const tierButtons = Array.from(content.querySelectorAll('.lb-qty-opt'));

  const getActiveTierForQty = (qty) => {
    if (qty >= 30) return 30;
    if (qty >= 12) return 12;
    if (qty >= 4) return 4;
    return qty;
  };

  const updateLightboxPricing = () => {
    const subtotal = getLineSubtotal(lbQty, product);
    const unitPrice = getEffectiveUnitPrice(lbQty, product);
    const lineSavings = Math.max(0, (lbQty * (Number(product.price) || 0)) - subtotal);
    const unitSavings = Math.round(lineSavings / lbQty);

    if (qtyEl) qtyEl.textContent = lbQty;
    if (unitPriceEl) {
      if (lbQty >= 4) unitPriceEl.textContent = `${formatCOP(unitPrice)} c/u`;
      else if (lbQty === 2 || lbQty === 3) unitPriceEl.textContent = formatCOP(subtotal);
      else unitPriceEl.textContent = formatCOP(unitPrice);
    }
    if (subtotalEl) subtotalEl.textContent = formatCOP(subtotal);
    if (savingsLineEl) {
      if (unitSavings > 0) {
        savingsLineEl.textContent = `· Ahorras ${formatCOP(unitSavings)} c/u`;
        savingsLineEl.classList.remove('hidden');
      } else {
        savingsLineEl.classList.add('hidden');
      }
    }
    if (addBtn) {
      if (lbQty >= 4) {
        addBtn.textContent = `Agregar ${lbQty} · ${formatCOP(unitPrice)} c/u · Total ${formatCOP(subtotal)}`;
      } else {
        addBtn.textContent = `Agregar ${lbQty} · Total ${formatCOP(subtotal)}`;
      }
    }

    const activeTier = getActiveTierForQty(lbQty);
    tierButtons.forEach(btn => {
      const tQty = Number(btn.dataset.tierQty);
      const isActive = tQty === activeTier;
      btn.classList.toggle('border-bf-red', isActive);
      btn.classList.toggle('bg-bf-red/5', isActive);
      btn.classList.toggle('border-gray-200', !isActive);
      btn.classList.toggle('bg-bf-white', !isActive);
    });
  };

  tierButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      lbQty = Number(btn.dataset.tierQty) || 1;
      updateLightboxPricing();
    });
  });

  if (minusBtn) minusBtn.addEventListener('click', () => { if (lbQty > 1) { lbQty--; updateLightboxPricing(); } });
  if (plusBtn) plusBtn.addEventListener('click', () => { if (lbQty < 99) { lbQty++; updateLightboxPricing(); } });
  if (addBtn) addBtn.addEventListener('click', () => {
    window.addToCart(product, lbQty);
    window.closeLightbox();
  });
  updateLightboxPricing();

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
  const cartToggleBtn = document.getElementById('cart-toggle');
  const itemsContainer = document.getElementById('cart-items');
  const totalEl = document.getElementById('cart-total');
  const savingsRow = document.getElementById('cart-savings-row');
  const savingsEl = document.getElementById('cart-savings');

  const summary = calculateGroupedCart(cart);

  if (cartToggleBtn) {
    cartToggleBtn.textContent = summary.totalCount > 0 ? `Carrito · ${summary.totalCount} · ${formatCOP(summary.finalTotal)}` : 'Carrito';
  }

  if (!itemsContainer || !totalEl) return;

  itemsContainer.innerHTML = '';

  if (cart.length === 0) {
    itemsContainer.innerHTML = `
      <div class="flex flex-col items-center justify-center h-full text-center py-12 opacity-50">
        <p class="text-xs tracking-widest uppercase mb-2">Tu carrito está vacío</p>
        <p class="text-[11px] tracking-wider">Explora nuestras fragancias para comenzar.</p>
      </div>
    `;
  } else {
    summary.groups.forEach(group => {
      const groupWrap = document.createElement('div');
      groupWrap.className = 'border border-gray-200 rounded-2xl p-3.5 mb-4 bg-white space-y-3 fade-in';

      const unitLabel = group.totalQty === 1 ? 'unidad' : 'unidades';
      const discountHtml = group.totalQty > 1 && group.groupSavings > 0
        ? `<p class="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">Descuento por cantidad aplicado: ahorras ${formatCOP(group.groupSavings)} en este grupo.</p>`
        : '';

      groupWrap.innerHTML = `
        <div class="border-b border-gray-100 pb-2.5 space-y-1.5">
          <p class="text-xs font-semibold text-bf-black leading-snug">Precio unitario ${formatCOP(group.unitPrice)} — llevas ${group.totalQty} ${unitLabel}. Combina referencias diferentes de este mismo precio para completar el descuento por cantidad.</p>
          <p class="text-[11px] font-medium text-bf-red">${escHtml(group.progressText)}</p>
          ${discountHtml}
        </div>
        <div class="space-y-3 group-items-list"></div>
      `;

      const listEl = groupWrap.querySelector('.group-items-list');

      group.items.forEach(({ item, qty, subtotal, effectiveUnitPrice }) => {
        const el = document.createElement('div');
        el.className = 'flex gap-3 items-center border-b border-gray-100 last:border-b-0 pb-3 last:pb-0';
        el.innerHTML = `
          <div class="w-16 h-16 bg-bf-vapor rounded-lg flex-shrink-0 flex items-center justify-center p-1.5">
            <img src="${escHtml(item.image || '/logos/Bon Fragance cuadrado oscuro.png')}" alt="${escHtml(item.name)}" class="w-full h-full object-contain mix-blend-multiply" onerror="this.src='/logos/Bon Fragance cuadrado oscuro.png'"/>
          </div>
          <div class="flex-1 min-w-0">
            <h4 class="font-display text-xs uppercase tracking-widest truncate">${escHtml(item.brand)}</h4>
            <p class="text-[11px] opacity-70 tracking-wider uppercase truncate">${escHtml(item.name)} (${escHtml(item.size || '')})</p>
            <p class="text-[11px] text-gray-500 mt-0.5">Unitario aplicado: <span class="font-semibold text-bf-black">${formatCOP(effectiveUnitPrice)}</span></p>
            <div class="flex items-center justify-between mt-2">
              <div class="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                <button type="button" class="w-6 h-6 text-xs hover:bg-gray-100 qty-dec" data-id="${escHtml(item.id)}" aria-label="Disminuir cantidad">-</button>
                <span class="w-7 text-center text-xs font-semibold">${qty}</span>
                <button type="button" class="w-6 h-6 text-xs hover:bg-gray-100 qty-inc" data-id="${escHtml(item.id)}" aria-label="Aumentar cantidad">+</button>
              </div>
              <p class="text-xs font-semibold tracking-widest text-bf-red">${formatCOP(subtotal)}</p>
            </div>
          </div>
          <button type="button" class="text-gray-400 hover:text-bf-black transition-colors p-1.5 remove-item" data-id="${escHtml(item.id)}" aria-label="Eliminar producto">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        `;
        listEl.appendChild(el);
      });

      itemsContainer.appendChild(groupWrap);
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

  const savings = Math.max(0, summary.totalSavings);
  if (savingsRow && savingsEl) {
    if (savings > 0) {
      savingsRow.classList.remove('hidden');
      savingsEl.textContent = formatCOP(savings);
    } else {
      savingsRow.classList.add('hidden');
    }
  }

  totalEl.textContent = formatCOP(summary.finalTotal);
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
    <div class="bg-white w-full max-w-sm p-8 rounded-2xl shadow-2xl relative">
      <button onclick="document.getElementById('checkout-modal').remove()" aria-label="Cerrar checkout" class="absolute top-4 right-4 text-gray-400 hover:text-black">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
      </button>
      <h3 class="font-display tracking-[0.2em] font-bold uppercase text-lg mb-2">Datos de Envío</h3>
      <p class="text-xs tracking-widest opacity-60 mb-6 font-sans">Necesitamos estos datos para generar tu pedido y enviarlo por WhatsApp.</p>

      <div class="space-y-6 mb-8">
        <div>
          <label class="block text-[10px] uppercase tracking-[0.1em] font-bold opacity-50 mb-1">Nombre y Apellido</label>
          <input type="text" id="chk-name" class="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-black text-sm" placeholder="Ej. Camila Giraldo" />
        </div>
        <div>
          <label class="block text-[10px] uppercase tracking-[0.1em] font-bold opacity-50 mb-1">WhatsApp</label>
          <input type="tel" id="chk-phone" class="w-full border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-black text-sm" placeholder="Ej. 3001234567" />
        </div>
      </div>

      <button id="chk-submit" class="w-full bg-bf-black text-white rounded-xl text-[11px] font-bold tracking-[0.2em] uppercase py-4 hover:bg-gray-800 transition-colors shadow-lg">Confirmar y Enviar</button>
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

    const summary = calculateGroupedCart(cart);
    const checkoutItems = [];
    const checkoutGroups = summary.groups.map(g => ({
      unitPrice: g.unitPrice,
      totalQty: g.totalQty,
      groupTotal: g.groupTotal,
      groupSavings: g.groupSavings,
      items: g.items.map(entry => {
        const payloadItem = {
          id: entry.item.id,
          name: entry.item.name,
          brand: entry.item.brand,
          size: entry.item.size,
          quantity: entry.qty,
          price: entry.effectiveUnitPrice,
          subtotal: entry.subtotal
        };
        checkoutItems.push(payloadItem);
        return payloadItem;
      })
    }));

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: checkoutItems, groups: checkoutGroups, customerName: name, customerPhone: phone })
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
