/**
 * Bon Fragance — main.js
 * Carga productos desde /api/products en lugar de un JSON estático.
 * Preserva toda la lógica original de filtros, carrito y UI.
 */

'use strict';

let cart = JSON.parse(localStorage.getItem('bf_cart')) || [];
let allProducts = [];
let filteredProducts = [];
let currentDisplayCount = 0;
const INITIAL_LOAD = 12;
const SCROLL_LOAD = 6;

let activeFilters = {
  categorias: '', marca: '', familias: [], ocasiones: '', intensidad: '',
  priceMin: 0, priceMax: 2500000, tamanos: '', clima: '', notas: [], popularidad: [], tipo: ''
};

// ── Fetch from API ────────────────────────────────────────────────────────────

async function fetchCatalog(featured = false) {
  try {
    const url = featured ? '/api/products?featured=true' : '/api/products';
    const res = await fetch(url);
    if (!res.ok) throw new Error('API error ' + res.status);
    const json = await res.json();
    // Parse notes from JSON string if necessary
    return json.data.map(p => ({
      ...p,
      notes: typeof p.notes === 'string' ? JSON.parse(p.notes || '[]') : (p.notes || [])
    }));
  } catch (e) {
    console.error('Error cargando catálogo:', e);
    return [];
  }
}

// ── Init ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  initUI();
  updateCartUI();

  // Landing page — load featured only (faster)
  if (document.getElementById('featured-grid')) {
    const featured = await fetchCatalog(true);
    allProducts = featured;
    renderFeaturedProducts(featured);
  }

  // Shop page — load all
  if (document.getElementById('shop-grid')) {
    allProducts = await fetchCatalog();
    // Shuffle products randomly each visit
    for (let i = allProducts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allProducts[i], allProducts[j]] = [allProducts[j], allProducts[i]];
    }
    filteredProducts = [...allProducts];
    initFilters();
    applyFiltersAndRender();

    window.addEventListener('scroll', () => {
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
      if (scrollTop + clientHeight >= scrollHeight - 300) loadMoreProducts();
    });

    const resetBtn = document.getElementById('reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const selects = ['filter-marca', 'filter-intensidad', 'filter-tipo', 'filter-categorias', 'filter-tamanos', 'filter-ocasiones', 'filter-clima'];
        selects.forEach(s => { const el = document.getElementById(s); if (el) el.value = ''; });
        document.querySelectorAll('.filter-cb').forEach(cb => cb.checked = false);
        const pMin = document.getElementById('price-slider-min');
        const pMax = document.getElementById('price-slider-max');
        if (pMin) pMin.value = pMin.min;
        if (pMax) pMax.value = pMax.max;
        activeFilters = {
          categorias: '', marca: '', familias: [], ocasiones: '', intensidad: '',
          priceMin: pMin ? parseInt(pMin.min) : 0,
          priceMax: pMax ? parseInt(pMax.max) : 2500000,
          tamanos: '', clima: '', notas: [], popularidad: [], tipo: ''
        };
        if (pMin) pMin.dispatchEvent(new Event('input'));
        if (pMax) pMax.dispatchEvent(new Event('input'));
        applyFiltersAndRender();
      });
    }
  }

  // Product detail page
  if (document.getElementById('product-detail-view')) {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id) {
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`);
        const json = await res.json();
        if (json.success) {
          // Also fetch all for similar products
          allProducts = await fetchCatalog();
          const product = {
            ...json.data,
            notes: typeof json.data.notes === 'string' ? JSON.parse(json.data.notes || '[]') : (json.data.notes || [])
          };
          renderProductDetail(product);
        } else {
          document.getElementById('product-detail-content').innerHTML =
            '<div class="text-center py-32"><h1 class="text-xl font-display uppercase tracking-widest opacity-50">Producto no encontrado</h1><a href="/shop" class="mt-8 text-xs underline uppercase tracking-widest block hover:text-gray-500">Volver al catálogo</a></div>';
        }
      } catch (e) {
        console.error('Error cargando producto:', e);
      }
    }
  }
});

// ── Filters ───────────────────────────────────────────────────────────────────

function initFilters() {
  const catSet = new Set(), brandSet = new Set(), famSet = new Set(), occSet = new Set(), intSet = new Set();
  const sizeSet = new Set(), weaSet = new Set(), popSet = new Set(), typeSet = new Set(), notesSet = new Set();

  allProducts.forEach(p => {
    if (p.category) catSet.add(p.category);
    if (p.brand) brandSet.add(p.brand);
    if (p.family) famSet.add(p.family);
    if (p.occasion) occSet.add(p.occasion);
    if (p.intensity) intSet.add(p.intensity);
    if (p.size) sizeSet.add(p.size);
    if (p.weather) weaSet.add(p.weather);
    if (p.popularity) popSet.add(p.popularity);
    if (p.type) typeSet.add(p.type);
    if (p.notes) (Array.isArray(p.notes) ? p.notes : [p.notes]).forEach(n => notesSet.add(n));
  });

  const populateSelect = (set, elmId) => {
    const el = document.getElementById(elmId);
    if (!el) return;
    Array.from(set).sort().forEach(val => {
      const opt = document.createElement('option');
      opt.value = val; opt.text = val;
      el.appendChild(opt);
    });
  };

  populateSelect(catSet, 'filter-categorias');
  populateSelect(sizeSet, 'filter-tamanos');
  populateSelect(occSet, 'filter-ocasiones');
  populateSelect(weaSet, 'filter-clima');
  populateSelect(brandSet, 'filter-marca');
  populateSelect(intSet, 'filter-intensidad');
  populateSelect(typeSet, 'filter-tipo');

  const generateCheckbox = (val, filterType, containerId) => {
    if (!val || val === 'Otro') return;
    const container = document.getElementById(containerId);
    if (!container) return;
    const label = document.createElement('label');
    label.className = 'flex items-center gap-2 cursor-pointer transition-colors hover:opacity-70';
    label.innerHTML = `<input type="checkbox" value="${val}" class="filter-cb accent-bf-black" data-type="${filterType}"> <span>${val}</span>`;
    container.appendChild(label);
  };

  Array.from(famSet).sort().forEach(f => generateCheckbox(f, 'familias', 'filter-familias'));
  Array.from(popSet).sort().forEach(p => generateCheckbox(p, 'popularidad', 'filter-popularidad'));
  Array.from(notesSet).sort().forEach(n => generateCheckbox(n, 'notas', 'filter-notas'));

  const bindSelect = (id, stateKey) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', e => { activeFilters[stateKey] = e.target.value; applyFiltersAndRender(); });
  };
  bindSelect('filter-categorias', 'categorias');
  bindSelect('filter-tamanos', 'tamanos');
  bindSelect('filter-ocasiones', 'ocasiones');
  bindSelect('filter-clima', 'clima');
  bindSelect('filter-marca', 'marca');
  bindSelect('filter-intensidad', 'intensidad');
  bindSelect('filter-tipo', 'tipo');

  document.querySelectorAll('.filter-cb').forEach(cb => {
    cb.addEventListener('change', e => {
      const type = e.target.dataset.type;
      if (e.target.checked) activeFilters[type].push(e.target.value);
      else activeFilters[type] = activeFilters[type].filter(v => v !== e.target.value);
      applyFiltersAndRender();
    });
  });

  const minSlider = document.getElementById('price-slider-min');
  const maxSlider = document.getElementById('price-slider-max');
  const track = document.getElementById('slider-track');
  const minLbl = document.getElementById('price-label-min');
  const maxLbl = document.getElementById('price-label-max');

  if (minSlider && maxSlider) {
    const minGap = 50000;
    const maxAllowed = parseInt(maxSlider.max);
    activeFilters.priceMin = parseInt(minSlider.value);
    activeFilters.priceMax = parseInt(maxSlider.value);

    const updateVisuals = () => {
      let minVal = parseInt(minSlider.value);
      let maxVal = parseInt(maxSlider.value);
      track.style.left = ((minVal / maxAllowed) * 100) + '%';
      track.style.right = (100 - ((maxVal / maxAllowed) * 100)) + '%';
      if (minLbl) minLbl.textContent = `$${minVal.toLocaleString('es-CO')}`;
      if (maxLbl) maxLbl.textContent = `$${maxVal.toLocaleString('es-CO')}`;
    };

    minSlider.addEventListener('input', () => {
      if (parseInt(maxSlider.value) - parseInt(minSlider.value) <= minGap)
        minSlider.value = parseInt(maxSlider.value) - minGap;
      updateVisuals();
    });
    maxSlider.addEventListener('input', () => {
      if (parseInt(maxSlider.value) - parseInt(minSlider.value) <= minGap)
        maxSlider.value = parseInt(minSlider.value) + minGap;
      updateVisuals();
    });

    const triggerFilter = () => {
      activeFilters.priceMin = parseInt(minSlider.value);
      activeFilters.priceMax = parseInt(maxSlider.value);
      applyFiltersAndRender();
    };
    minSlider.addEventListener('change', triggerFilter);
    maxSlider.addEventListener('change', triggerFilter);
    updateVisuals();
  }
}

function applyFiltersAndRender() {
  filteredProducts = allProducts.filter(p => {
    if (activeFilters.priceMin && p.price < activeFilters.priceMin) return false;
    if (activeFilters.priceMax && p.price > activeFilters.priceMax) return false;
    if (activeFilters.categorias && activeFilters.categorias !== p.category) return false;
    if (activeFilters.tamanos && activeFilters.tamanos !== p.size) return false;
    if (activeFilters.ocasiones && activeFilters.ocasiones !== p.occasion) return false;
    if (activeFilters.clima && activeFilters.clima !== p.weather) return false;
    if (activeFilters.marca && activeFilters.marca !== p.brand) return false;
    if (activeFilters.intensidad && activeFilters.intensidad !== p.intensity) return false;
    if (activeFilters.tipo && activeFilters.tipo !== p.type) return false;
    if (activeFilters.familias.length > 0 && !activeFilters.familias.includes(p.family)) return false;
    if (activeFilters.popularidad.length > 0 && !activeFilters.popularidad.includes(p.popularity)) return false;
    if (activeFilters.notas.length > 0) {
      const pArr = Array.isArray(p.notes) ? p.notes : (p.notes ? [p.notes] : []);
      if (!pArr.some(n => activeFilters.notas.includes(n))) return false;
    }
    return true;
  });

  currentDisplayCount = 0;
  const grid = document.getElementById('shop-grid');
  if (grid) grid.innerHTML = '';
  const countEl = document.getElementById('product-count');
  if (countEl) countEl.textContent = filteredProducts.length;
  const mCountEl = document.getElementById('mobile-filter-count');
  if (mCountEl) mCountEl.textContent = filteredProducts.length;
  loadMoreProducts();
}

function loadMoreProducts() {
  const grid = document.getElementById('shop-grid');
  if (!grid) return;
  const spinner = document.getElementById('loading-spinner');

  if (currentDisplayCount >= filteredProducts.length) {
    if (spinner) spinner.classList.add('hidden');
    return;
  }
  if (spinner) spinner.classList.remove('hidden');

  const limit = currentDisplayCount === 0 ? INITIAL_LOAD : SCROLL_LOAD;
  const nextBatch = filteredProducts.slice(currentDisplayCount, currentDisplayCount + limit);
  currentDisplayCount += nextBatch.length;

  nextBatch.forEach(prod => {
    const card = document.createElement('div');
    card.className = 'group flex flex-col items-center text-center cursor-pointer fade-in';
    card.innerHTML = `
      <a href="/producto?id=${prod.id}" class="block relative w-full aspect-square overflow-hidden mb-6 bg-bf-vapor flex items-center justify-center p-4 group-hover:bg-opacity-80 transition-colors">
        <img src="${prod.image}" alt="${prod.name}" class="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-700 ease-out" onerror="this.src='/images/logo-fallback.png'" />
        <div class="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 w-full z-20">
          <button class="w-full bg-bf-red text-bf-white text-xs tracking-widest py-3 uppercase font-medium hover:bg-bf-red-light add-to-cart" data-id="${prod.id}">Añadir al Carrito</button>
        </div>
      </a>
      <a href="/producto?id=${prod.id}" class="block w-full">
        <h3 class="font-display tracking-[0.1em] text-sm uppercase px-2 w-full truncate hover:opacity-70">${prod.brand}</h3>
        <p class="font-sans text-xs opacity-60 tracking-widest mt-1 mb-2 px-2 uppercase line-clamp-2 min-h-[32px]">${prod.name} - ${prod.size}</p>
        <p class="font-sans text-xs font-semibold tracking-widest px-2 text-bf-red">$${prod.price.toLocaleString('es-CO')}</p>
      </a>
    `;
    grid.appendChild(card);
  });

  grid.querySelectorAll('.add-to-cart:not(.bound)').forEach(btn => {
    btn.classList.add('bound');
    btn.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const product = allProducts.find(p => p.id === btn.dataset.id);
      if (product) window.addToCart(product);
    };
  });

  if (currentDisplayCount >= filteredProducts.length && spinner) spinner.classList.add('hidden');
}

function renderFeaturedProducts(prods) {
  const grid = document.getElementById('featured-grid');
  if (!grid) return;
  grid.innerHTML = '';

  let featured = prods.filter(p => p.featured).slice(0, 4);
  while (featured.length < 4 && prods.length > featured.length) {
    const r = prods[Math.floor(Math.random() * prods.length)];
    if (!featured.find(f => f.id === r.id)) featured.push(r);
  }

  featured.forEach(prod => {
    const card = document.createElement('div');
    card.className = 'group cursor-pointer flex flex-col relative animate-fade-in';
    card.innerHTML = `
      <a href="/producto?id=${prod.id}" class="block h-48 md:h-64 bg-bf-vapor overflow-hidden relative flex items-center justify-center p-4 shadow-sm mb-4">
        <img src="${prod.image}" alt="${prod.name}" class="w-full h-full object-contain mix-blend-multiply transition-transform duration-700 group-hover:scale-105" onerror="this.src='/images/logo-fallback.png'" />
        <div class="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 w-full z-20">
          <button class="w-full bg-bf-red text-bf-white text-xs tracking-widest py-3 uppercase font-medium hover:bg-bf-red-light add-to-cart" data-id="${prod.id}">Añadir al Carrito</button>
        </div>
      </a>
      <div class="flex justify-between items-start pt-2">
        <div>
          <p class="text-[10px] uppercase tracking-widest opacity-50 mb-1">${prod.brand}</p>
          <h3 class="text-sm font-semibold tracking-wider uppercase truncate">${prod.name}</h3>
        </div>
        <p class="text-sm tracking-widest text-bf-red font-semibold">$${prod.price.toLocaleString('es-CO')}</p>
      </div>
    `;
    grid.appendChild(card);
  });

  grid.querySelectorAll('.add-to-cart').forEach(btn => {
    btn.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const p = prods.find(x => x.id === btn.dataset.id);
      if (p) window.addToCart(p);
    };
  });
}

function renderProductDetail(product) {
  const contentNode = document.getElementById('product-detail-content');
  if (!contentNode) return;

  document.title = `Bon Fragance | ${product.brand} - ${product.name}`;

  const notes = Array.isArray(product.notes) ? product.notes : [];

  contentNode.innerHTML = `
    <div class="flex flex-col md:flex-row gap-12 lg:gap-24 animate-fade-in relative">
      <div class="w-full md:w-[45%] flex items-center justify-center p-12 bg-bf-vapor md:sticky md:top-32 h-[50vh] md:h-[calc(100vh-10rem)] shadow-inner">
        <img src="${product.image}" alt="${product.name}" class="w-full h-full object-contain mix-blend-multiply scale-90 transition-transform duration-1000 hover:scale-100" onerror="this.src='/images/logo-fallback.png'"/>
      </div>
      <div class="w-full md:w-[55%] flex flex-col justify-center py-6 md:py-12">
        <div class="mb-4 text-[10px] font-semibold tracking-[0.2em] uppercase opacity-50 flex items-center gap-2">
          <a href="/shop" class="hover:opacity-100 transition-opacity">Regresar al Catálogo</a>
          <span>/</span>
          <span class="opacity-70">${product.brand}</span>
        </div>
        <h1 class="font-display text-4xl lg:text-6xl tracking-widest uppercase mb-4 leading-[1.1] text-bf-black">${product.name}</h1>
        <p class="font-sans text-xl lg:text-2xl font-light tracking-widest mb-10 text-bf-red">$${product.price.toLocaleString('es-CO')}</p>
        <button class="w-full md:w-[80%] px-12 py-5 bg-bf-red text-bf-white text-xs tracking-[0.2em] uppercase font-semibold hover:bg-bf-red-light transition-colors mb-12 shadow-md relative overflow-hidden group add-to-cart-detail" data-id="${product.id}">
          <span class="relative z-10 transition-transform group-hover:scale-105 inline-block">Añadir al Carrito</span>
        </button>
        <div class="grid grid-cols-2 gap-y-8 gap-x-6 border-y border-gray-100 py-10 mb-10">
          <div class="text-[10px] uppercase tracking-widest"><span class="block opacity-40 mb-1">Género</span><span class="font-semibold text-gray-800">${product.category}</span></div>
          <div class="text-[10px] uppercase tracking-widest"><span class="block opacity-40 mb-1">Tamaño</span><span class="font-semibold text-gray-800">${product.size}</span></div>
          <div class="text-[10px] uppercase tracking-widest"><span class="block opacity-40 mb-1">Tipo</span><span class="font-semibold text-gray-800">${product.type}</span></div>
          <div class="text-[10px] uppercase tracking-widest"><span class="block opacity-40 mb-1">Ocasión</span><span class="font-semibold text-gray-800">${product.occasion}</span></div>
          <div class="text-[10px] uppercase tracking-widest"><span class="block opacity-40 mb-1">Intensidad</span><span class="font-semibold text-gray-800">${product.intensity}</span></div>
          <div class="text-[10px] uppercase tracking-widest"><span class="block opacity-40 mb-1">Clima Ideal</span><span class="font-semibold text-gray-800">${product.weather}</span></div>
        </div>
        <div class="mb-10">
          <h3 class="text-[10px] tracking-[0.2em] font-bold uppercase mb-5 opacity-40">Composición Olfativa</h3>
          <p class="text-[11px] tracking-wider uppercase mb-6"><span class="opacity-50">Familia:</span> <span class="font-semibold border-b border-bf-black pb-0.5 ml-2">${product.family}</span></p>
          <div class="flex flex-wrap gap-2">
            ${notes.map(n => `<span class="bg-bf-vapor border border-gray-100 px-4 py-2 text-[9px] font-semibold uppercase tracking-widest rounded-sm text-gray-600">${n}</span>`).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  const btn = contentNode.querySelector('.add-to-cart-detail');
  if (btn) {
    btn.addEventListener('click', e => {
      e.preventDefault();
      window.addToCart(product);
      const orig = btn.innerHTML;
      btn.innerHTML = '<span class="relative z-10 font-bold tracking-[0.2em]">✔ ¡Agregado!</span>';
      setTimeout(() => { btn.innerHTML = orig; }, 2000);
    });
  }

  // Similar products
  const similar = allProducts
    .filter(p => p.id !== product.id)
    .map(p => {
      let score = 0;
      if (p.family === product.family) score += 3;
      if (p.brand === product.brand) score += 2;
      if (p.category === product.category) score += 2;
      if (p.type === product.type) score += 1;
      const pNotes = Array.isArray(p.notes) ? p.notes : [];
      pNotes.filter(n => notes.includes(n)).forEach(() => score++);
      return { p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(o => o.p);

  const similarContainer = document.getElementById('similar-products');
  if (similarContainer && similar.length > 0) {
    similarContainer.classList.remove('hidden');
    similarContainer.innerHTML = `
      <div class="mb-14 text-center"><h2 class="font-display text-2xl md:text-3xl tracking-[0.2em] uppercase opacity-80">Esencias Similares</h2></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        ${similar.map(prod => `
          <div class="group flex flex-col items-center text-center cursor-pointer fade-in">
            <a href="/producto?id=${prod.id}" class="block relative w-full aspect-square overflow-hidden mb-6 bg-bf-vapor flex items-center justify-center p-4">
              <img src="${prod.image}" alt="${prod.name}" class="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-700" onerror="this.src='/images/logo-fallback.png'" />
              <div class="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 w-full z-20">
                <button class="w-full bg-bf-red text-bf-white text-xs tracking-widest py-3 uppercase add-to-cart-sim" data-id="${prod.id}">Añadir al Carrito</button>
              </div>
            </a>
            <a href="/producto?id=${prod.id}" class="block w-full">
              <h3 class="font-display tracking-[0.1em] text-sm uppercase px-2 truncate">${prod.brand}</h3>
              <p class="font-sans text-xs opacity-60 tracking-widest mt-1 mb-2 px-2 uppercase line-clamp-2">${prod.name} ${prod.size}</p>
              <p class="font-sans text-sm font-semibold tracking-widest px-2 text-bf-red">$${prod.price.toLocaleString('es-CO')}</p>
            </a>
          </div>
        `).join('')}
      </div>
    `;
    similarContainer.querySelectorAll('.add-to-cart-sim').forEach(btn => {
      btn.onclick = e => {
        e.preventDefault(); e.stopPropagation();
        const p = allProducts.find(x => x.id === btn.dataset.id);
        if (p) window.addToCart(p);
      };
    });
  }
}

// ── Cart ──────────────────────────────────────────────────────────────────────

window.addToCart = function (product) {
  const existing = cart.find(item => item.id === product.id);
  if (existing) existing.quantity += 1;
  else cart.push({ ...product, quantity: 1 });
  saveCart();
  updateCartUI();
  window.openCart();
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
  if (!countEl || !itemsContainer || !totalEl) return;

  let count = 0, total = 0;
  itemsContainer.innerHTML = '';

  if (cart.length === 0) {
    itemsContainer.innerHTML = '<div class="flex flex-col items-center justify-center h-full opacity-40"><p class="text-xs tracking-widest uppercase">Tu carrito está vacío</p></div>';
  } else {
    cart.forEach(item => {
      count += item.quantity;
      total += item.price * item.quantity;
      const el = document.createElement('div');
      el.className = 'flex gap-4 items-center animate-fade-in transition-all duration-300';
      el.innerHTML = `
        <div class="w-20 h-20 bg-bf-vapor flex-shrink-0 flex items-center justify-center p-2">
          <img src="${item.image}" class="w-full h-full object-contain mix-blend-multiply" onerror="this.src='/images/logo-fallback.png'"/>
        </div>
        <div class="flex-1 flex flex-col">
          <h4 class="font-display text-xs uppercase tracking-widest">${item.brand}</h4>
          <p class="text-[10px] opacity-60 tracking-wider mb-2 uppercase">${item.name} (${item.size}) - x${item.quantity}</p>
          <p class="text-xs font-semibold tracking-widest">$${(item.price * item.quantity).toLocaleString('es-CO')}</p>
        </div>
        <button class="text-gray-400 hover:text-bf-black transition-colors cursor-pointer p-2 remove-item" data-id="${item.id}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
      `;
      itemsContainer.appendChild(el);
    });
    document.querySelectorAll('.remove-item').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.parentElement.classList.add('opacity-0');
        setTimeout(() => window.removeFromCart(btn.dataset.id), 300);
      });
    });
  }

  countEl.textContent = count;
  totalEl.textContent = `$${total.toLocaleString('es-CO')}`;
}

// ── Checkout ──────────────────────────────────────────────────────────────────

window.checkoutCart = function () {
  if (cart.length === 0) return alert('El carrito está vacío');

  // Prevenir duplicados
  let modal = document.getElementById('checkout-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'checkout-modal';
  modal.className = 'fixed inset-0 bg-black/60 z-[60] flex flex-col items-center justify-end md:justify-center animate-fade-in px-4 pb-4 md:p-4';
  modal.innerHTML = `
    <div class="bg-white w-full max-w-sm p-8 shadow-2xl relative">
      <button onclick="document.getElementById('checkout-modal').remove()" class="absolute top-4 right-4 text-gray-400 hover:text-black">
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

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: cart, customerName: name, customerPhone: phone })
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
      if(document.getElementById('chk-submit')){
        document.getElementById('chk-submit').innerText = 'Confirmar y Enviar';
        document.getElementById('chk-submit').disabled = false;
      }
    }
  });
};

// ── UI ────────────────────────────────────────────────────────────────────────

function initUI() {
  const container = document.getElementById('scroll-container');
  const header = document.getElementById('main-header');
  const sections = document.querySelectorAll('.snap-section');
  const dots = document.querySelectorAll('.dot');

  if (container && sections.length > 0) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const targetId = entry.target.id;
          dots.forEach(dot => {
            if (dot.dataset.target === targetId) {
              dot.classList.add('scale-125');
              dot.classList.toggle('bg-bf-white', targetId === 'hero' || targetId === 'footer');
              dot.classList.toggle('bg-bf-black', targetId !== 'hero' && targetId !== 'footer');
            } else {
              dot.classList.remove('scale-125', 'bg-bf-black', 'bg-bf-white');
              dot.classList.add('bg-transparent');
            }
          });
          if (targetId === 'hero' || targetId === 'footer') {
            header.classList.remove('header-solid');
            header.classList.add('text-bf-white');
            const logo = document.getElementById('logo-img');
            if (logo) logo.src = '/logos/Bon Fragance horizontal claro.png';
          } else {
            header.classList.add('header-solid');
            header.classList.remove('text-bf-white');
            const logo = document.getElementById('logo-img');
            if (logo) logo.src = '/logos/Bon Fragance horizontal oscuro.png';
          }
        }
      });
    }, { root: container, rootMargin: '0px', threshold: 0.5 });
    sections.forEach(sec => observer.observe(sec));
    dots.forEach(dot => {
      dot.addEventListener('click', e => {
        e.preventDefault();
        const target = document.getElementById(dot.dataset.target);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  // Cart drawer
  window.openCart = function () {
    const dr = document.getElementById('cart-drawer');
    const ov = document.getElementById('cart-overlay');
    if (!dr) return;
    dr.classList.remove('translate-x-full');
    ov.classList.remove('hidden');
    setTimeout(() => ov.classList.remove('opacity-0'), 10);
  };

  function closeCart() {
    const dr = document.getElementById('cart-drawer');
    const ov = document.getElementById('cart-overlay');
    if (!dr) return;
    dr.classList.add('translate-x-full');
    ov.classList.add('opacity-0');
    setTimeout(() => ov.classList.add('hidden'), 500);
  }

  const tg = document.getElementById('cart-toggle');
  const cls = document.getElementById('cart-close');
  const ov = document.getElementById('cart-overlay');
  if (tg) tg.addEventListener('click', window.openCart);
  if (cls) cls.addEventListener('click', closeCart);
  if (ov) ov.addEventListener('click', closeCart);

  // Filters drawer
  const filterSidebar = document.getElementById('filters-sidebar');
  const filterOverlay = document.getElementById('filter-overlay');

  window.openFilters = function () {
    if (!filterSidebar) return;
    filterSidebar.classList.remove('-translate-x-full');
    filterOverlay.classList.remove('hidden');
    setTimeout(() => filterOverlay.classList.remove('opacity-0'), 10);
  };

  function closeFilters() {
    if (!filterSidebar) return;
    filterSidebar.classList.add('-translate-x-full');
    filterOverlay.classList.add('opacity-0');
    setTimeout(() => filterOverlay.classList.add('hidden'), 500);
  }

  const fTg = document.getElementById('filter-toggle');
  const fCls = document.getElementById('filter-close');
  const fBtnM = document.getElementById('apply-filters-mobile');
  if (fTg) fTg.addEventListener('click', window.openFilters);
  if (fCls) fCls.addEventListener('click', closeFilters);
  if (filterOverlay) filterOverlay.addEventListener('click', closeFilters);
  if (fBtnM) fBtnM.addEventListener('click', closeFilters);
}
