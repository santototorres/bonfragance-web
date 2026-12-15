/**
 * Bon Fragance — Quiz "Encuentra tu Aroma Ideal"
 * Sistema de scoring por afinidad olfativa con 9 pasos + captura de lead + resultados
 */

'use strict';

// ── State ─────────────────────────────────────────────────────────────────────
const quizState = {
  currentStep: 0,
  answers: {},
  allProducts: [],
  perfil: null,
  recomendados: [],
  alternativas: []
};

// ── Steps Definition ──────────────────────────────────────────────────────────
const STEPS = [
  {
    id: 'para',
    titulo: '¿Es para ti o un regalo?',
    subtitulo: 'Cuéntanos quién va a disfrutar esta fragancia',
    tipo: 'cards',
    opciones: [
      { valor: 'mi', etiqueta: 'Para Mí', emoji: '✨', desc: 'Quiero encontrar mi fragancia perfecta' },
      { valor: 'regalo', etiqueta: 'Es un Regalo', emoji: '🎁', desc: 'Busco el aroma ideal para alguien especial' }
    ]
  },
  {
    id: 'destinatario',
    titulo: '¿Para quién es el regalo?',
    subtitulo: 'Esto nos ayuda a afinar la recomendación',
    tipo: 'cards',
    condicional: (ans) => ans.para === 'regalo',
    opciones: [
      { valor: 'Masculino', etiqueta: 'Él', emoji: '👨', desc: 'Fragancia masculina' },
      { valor: 'Femenino', etiqueta: 'Ella', emoji: '👩', desc: 'Fragancia femenina' },
      { valor: 'Unisex', etiqueta: 'Pareja', emoji: '💑', desc: 'Algo que puedan compartir' },
      { valor: 'Unisex', etiqueta: 'Unisex', emoji: '🌟', desc: 'Sin género definido' },
      { valor: 'Masculino', etiqueta: 'Familiar', emoji: '👨‍👩‍👧', desc: 'Un familiar especial' },
      { valor: 'Femenino', etiqueta: 'Amiga', emoji: '💐', desc: 'Para ella' }
    ]
  },
  {
    id: 'edad',
    titulo: 'Rango de edad',
    subtitulo: 'La edad inspira aromas únicos',
    tipo: 'cards',
    opciones: [
      { valor: '18-25', etiqueta: '18 – 25', emoji: '🌊', desc: 'Joven, fresco, atrevido' },
      { valor: '26-35', etiqueta: '26 – 35', emoji: '🔥', desc: 'Dinámico, seguro, expresivo' },
      { valor: '36-45', etiqueta: '36 – 45', emoji: '🥂', desc: 'Sofisticado, maduro, elegante' },
      { valor: '46-55', etiqueta: '46 – 55', emoji: '🌹', desc: 'Clásico, refinado, con carácter' },
      { valor: '55+', etiqueta: '55+', emoji: '🏛️', desc: 'Icónico, atemporal, distinguido' }
    ]
  },
  {
    id: 'ocasion',
    titulo: '¿En qué momento lo usarás más?',
    subtitulo: 'El contexto hace la fragancia perfecta',
    tipo: 'cards',
    opciones: [
      { valor: 'Diario', etiqueta: 'Día a Día', emoji: '☀️', desc: 'Para cada momento del día' },
      { valor: 'Trabajo', etiqueta: 'Trabajo', emoji: '💼', desc: 'Profesional y discreto' },
      { valor: 'Noche', etiqueta: 'Noche & Citas', emoji: '🌙', desc: 'Seductor e impactante' },
      { valor: 'Especial', etiqueta: 'Eventos', emoji: '🥂', desc: 'Para celebraciones especiales' },
      { valor: 'Casual', etiqueta: 'Casual', emoji: '🌿', desc: 'Fin de semana relajado' },
      { valor: 'Deporte', etiqueta: 'Activo', emoji: '⚡', desc: 'Deporte y movimiento' }
    ]
  },
  {
    id: 'sensacion',
    titulo: '¿Qué quieres transmitir?',
    subtitulo: 'Elige la energía que define tu aroma',
    tipo: 'cards',
    opciones: [
      { valor: 'sofisticado', etiqueta: 'Sofisticado', emoji: '🎩', desc: 'Clase, elegancia, distinción' },
      { valor: 'misterioso', etiqueta: 'Misterioso', emoji: '🌑', desc: 'Profundo, enigmático, magnético' },
      { valor: 'fresco', etiqueta: 'Fresco y Limpio', emoji: '💧', desc: 'Puro, natural, vivo' },
      { valor: 'seductor', etiqueta: 'Seductor', emoji: '💋', desc: 'Sensual, cálido, irresistible' },
      { valor: 'natural', etiqueta: 'Natural', emoji: '🌱', desc: 'Auténtico, suave, armónico' },
      { valor: 'poderoso', etiqueta: 'Poderoso', emoji: '🦁', desc: 'Intenso, seguro, impactante' }
    ]
  },
  {
    id: 'familia',
    titulo: 'Familia olfativa preferida',
    subtitulo: '¿Qué tipo de esencia te atrae más?',
    tipo: 'cards',
    opciones: [
      { valor: 'Floral', etiqueta: 'Floral', emoji: '🌸', desc: 'Rosas, jazmín, nardos, peonía' },
      { valor: 'Amaderado', etiqueta: 'Amaderado', emoji: '🌳', desc: 'Cedro, sándalo, vetiver, oud' },
      { valor: 'Oriental', etiqueta: 'Oriental', emoji: '🏺', desc: 'Vainilla, ámbar, especias exóticas' },
      { valor: 'Cítrico', etiqueta: 'Cítrico', emoji: '🍋', desc: 'Bergamota, limón, naranja, pomelo' },
      { valor: 'Acuático', etiqueta: 'Acuático', emoji: '🌊', desc: 'Marino, ozónico, lluvia fresca' },
      { valor: 'Gourmand', etiqueta: 'Gourmand', emoji: '🍫', desc: 'Cacao, caramelo, pralinés' }
    ]
  },
  {
    id: 'intensidad',
    titulo: 'Intensidad deseada',
    subtitulo: '¿Qué tan presente quieres tu fragancia?',
    tipo: 'cards',
    opciones: [
      { valor: 'Ligero', etiqueta: 'Ligero', emoji: '🌫️', desc: 'Suave, cercano, íntimo — para quien está cerca' },
      { valor: 'Moderado', etiqueta: 'Moderado', emoji: '⚖️', desc: 'Natural, justo, versátil — el equilibrio perfecto' },
      { valor: 'Intenso', etiqueta: 'Intenso', emoji: '💫', desc: 'Persistente, memorable — deja huella' },
      { valor: 'Muy intenso', etiqueta: 'Muy Intenso', emoji: '🔥', desc: 'Imponente, envolvente — difícil de olvidar' }
    ]
  },
  {
    id: 'clima',
    titulo: '¿En qué clima lo usarás más?',
    subtitulo: 'El ambiente transforma la fragancia',
    tipo: 'cards',
    opciones: [
      { valor: 'Cálido', etiqueta: 'Clima Cálido', emoji: '☀️', desc: 'Verano, calor, sol intenso' },
      { valor: 'Frío', etiqueta: 'Clima Frío', emoji: '❄️', desc: 'Invierno, noches, temperaturas bajas' },
      { valor: 'Templado', etiqueta: 'Templado', emoji: '🍂', desc: 'Primavera u otoño suave' },
      { valor: 'Mixto', etiqueta: 'Todo el Año', emoji: '🌍', desc: 'Sin importar la temperatura' }
    ]
  },
  {
    id: 'notas',
    titulo: 'Notas que te atraen',
    subtitulo: 'Selecciona todas las que te gusten',
    tipo: 'chips',
    multiple: true,
    opciones: [
      'Rosa', 'Jazmín', 'Violeta', 'Iris', 'Freesia', 'Magnolia',
      'Cedro', 'Sándalo', 'Vetiver', 'Oud', 'Ámbar', 'Musgo',
      'Bergamota', 'Limón', 'Mandarina', 'Pomelo', 'Naranja',
      'Vainilla', 'Caramelo', 'Cacao', 'Pralinés',
      'Marino', 'Almizcle', 'Menta', 'Lavanda', 'Pachulí',
      'Pimienta', 'Jengibre', 'Canela', 'Cardamomo',
      'Madera', 'Tabaco', 'Cuero', 'Incienso'
    ]
  }
];

// ── Perfil Olfativo ───────────────────────────────────────────────────────────
const PERFILES = [
  {
    nombre: 'Fresco Sofisticado',
    familias: ['Cítrico', 'Acuático'],
    intensidades: ['Ligero', 'Moderado'],
    sensaciones: ['fresco', 'sofisticado'],
    descripcion: 'Luminoso y refinado. Tu aura es la de alguien que conquista sin esfuerzo.'
  },
  {
    nombre: 'Floral Luminoso',
    familias: ['Floral'],
    intensidades: ['Ligero', 'Moderado'],
    sensaciones: ['natural', 'fresco'],
    descripcion: 'Puro y encantador. Como una mañana de primavera en permanente florecimiento.'
  },
  {
    nombre: 'Amaderado Nocturno',
    familias: ['Amaderado', 'Oriental'],
    intensidades: ['Intenso', 'Muy intenso'],
    sensaciones: ['misterioso', 'poderoso', 'seductor'],
    descripcion: 'Profundo y magnético. Dejas una impresión que persiste mucho después de que te vas.'
  },
  {
    nombre: 'Elegancia Limpia',
    familias: ['Amaderado', 'Cítrico'],
    intensidades: ['Moderado'],
    sensaciones: ['sofisticado', 'natural'],
    descripcion: 'Impecable y versátil. La precisión de quien sabe exactamente quién es.'
  },
  {
    nombre: 'Dulce Envolvente',
    familias: ['Gourmand', 'Oriental'],
    intensidades: ['Moderado', 'Intenso'],
    sensaciones: ['seductor', 'natural'],
    descripcion: 'Cálido y adictivo. Como un abrazo convertido en perfume.'
  },
  {
    nombre: 'Oriental Misterioso',
    familias: ['Oriental'],
    intensidades: ['Intenso', 'Muy intenso'],
    sensaciones: ['misterioso', 'seductor', 'poderoso'],
    descripcion: 'Exótico e irresistible. Una fragancia que seduce desde el primer instante.'
  },
  {
    nombre: 'Vigor Cítrico',
    familias: ['Cítrico', 'Acuático'],
    intensidades: ['Ligero', 'Moderado'],
    sensaciones: ['fresco', 'natural', 'poderoso'],
    descripcion: 'Energético y vibrante. La fragancia de quien siempre está en movimiento.'
  },
  {
    nombre: 'Carácter Amaderado',
    familias: ['Amaderado'],
    intensidades: ['Intenso', 'Moderado'],
    sensaciones: ['sofisticado', 'poderoso', 'misterioso'],
    descripcion: 'Robusto y distinguido. El aroma de quien no necesita hablar fuerte para ser escuchado.'
  }
];

function calcularPerfil(answers) {
  const familia = answers.familia || '';
  const intensidad = answers.intensidad || '';
  const sensacion = answers.sensacion || '';

  let mejorPerfil = PERFILES[0];
  let mejorScore = -1;

  PERFILES.forEach(p => {
    let score = 0;
    if (p.familias.includes(familia)) score += 4;
    if (p.intensidades.includes(intensidad)) score += 3;
    if (p.sensaciones.includes(sensacion)) score += 3;
    if (score > mejorScore) { mejorScore = score; mejorPerfil = p; }
  });

  return mejorPerfil;
}

// ── Scoring Algorithm ─────────────────────────────────────────────────────────
function calcularScore(producto, answers) {
  let score = 0;
  const pNotes = (() => {
    try { return JSON.parse(producto.notes || '[]'); } catch(e) { return []; }
  })();

  // Género / destinatario
  const generoObjetivo = answers.destinatario || (answers.para === 'mi' ? null : null);
  if (generoObjetivo && producto.category) {
    if (producto.category === generoObjetivo || producto.category === 'Unisex') score += 2;
  }

  // Ocasión
  if (answers.ocasion && producto.occasion) {
    if (producto.occasion.toLowerCase().includes(answers.ocasion.toLowerCase()) ||
        answers.ocasion.toLowerCase().includes(producto.occasion.toLowerCase())) {
      score += 3;
    }
  }

  // Clima
  if (answers.clima && producto.weather) {
    if (producto.weather === answers.clima || answers.clima === 'Mixto' || producto.weather === 'Mixto') {
      score += 2;
    }
  }

  // Intensidad
  if (answers.intensidad && producto.intensity) {
    if (producto.intensity === answers.intensidad) score += 3;
  }

  // Familia olfativa
  if (answers.familia && producto.family) {
    if (producto.family.toLowerCase().includes(answers.familia.toLowerCase()) ||
        answers.familia.toLowerCase().includes(producto.family.toLowerCase())) {
      score += 4;
    }
  }

  // Notas preferidas
  const notasElegidas = answers.notas || [];
  if (pNotes.length > 0 && notasElegidas.length > 0) {
    const coincidencias = pNotes.filter(n => notasElegidas.some(e => n.toLowerCase().includes(e.toLowerCase()) || e.toLowerCase().includes(n.toLowerCase())));
    score += coincidencias.length * 2;
  }

  // Popularidad / boost
  if (producto.popularity === 'Alto' || producto.popularity === 'Bestseller') score += 1;
  if (producto.featured) score += 1;

  // Ajuste edad (no exclusión)
  const edad = answers.edad || '';
  if (edad === '18-25' && (answers.familia === 'Cítrico' || answers.familia === 'Acuático')) score += 1;
  if (edad === '55+' && (answers.familia === 'Amaderado' || answers.familia === 'Oriental')) score += 1;

  return score;
}

function calcularRecomendaciones(products, answers) {
  const scored = products
    .filter(p => p.isActive !== false)
    .map(p => ({ ...p, _score: calcularScore(p, answers) }))
    .sort((a, b) => b._score - a._score);

  const top3 = scored.slice(0, 1);
  const alt3 = scored.slice(1, 3);
  return { top3, alt3 };
}

// ── Render Engine ─────────────────────────────────────────────────────────────
function renderStep(stepIndex) {
  const steps = getActiveSteps();
  const step = steps[stepIndex];
  if (!step) return;

  const total = steps.length;
  const progreso = Math.round(((stepIndex) / (total - 1)) * 100);

  // Update progress bar
  document.getElementById('quiz-progress-bar').style.width = progreso + '%';
  document.getElementById('quiz-step-num').textContent = `${stepIndex + 1} / ${total}`;

  // Animate out
  const container = document.getElementById('quiz-step-container');
  container.style.opacity = '0';
  container.style.transform = 'translateY(16px)';

  setTimeout(() => {
    container.innerHTML = buildStepHTML(step, stepIndex, total);
    attachStepListeners(step, stepIndex, steps);
    container.style.opacity = '1';
    container.style.transform = 'translateY(0)';
  }, 220);
}

function getActiveSteps() {
  return STEPS.filter(s => !s.condicional || s.condicional(quizState.answers));
}

function buildStepHTML(step, stepIndex, total) {
  let html = `
    <div class="quiz-step-inner">
      <h3 class="quiz-step-title">${step.titulo}</h3>
      <p class="quiz-step-sub">${step.subtitulo}</p>
  `;

  if (step.tipo === 'cards') {
    html += `<div class="quiz-cards ${step.opciones.length > 4 ? 'quiz-cards-6' : ''}">`;
    step.opciones.forEach(op => {
      const val = typeof op === 'string' ? op : op.valor;
      const label = typeof op === 'string' ? op : op.etiqueta;
      const emoji = op.emoji || '';
      const desc = op.desc || '';
      const selected = quizState.answers[step.id] === val ? 'selected' : '';
      html += `
        <button class="quiz-card ${selected}" data-val="${val}" data-label="${label}">
          <span class="quiz-card-emoji">${emoji}</span>
          <span class="quiz-card-label">${label}</span>
          ${desc ? `<span class="quiz-card-desc">${desc}</span>` : ''}
        </button>
      `;
    });
    html += `</div>`;
  }

  if (step.tipo === 'chips') {
    const selectedChips = quizState.answers[step.id] || [];
    html += `<div class="quiz-chips">`;
    step.opciones.forEach(nota => {
      const sel = selectedChips.includes(nota) ? 'selected' : '';
      html += `<button class="quiz-chip ${sel}" data-val="${nota}">${nota}</button>`;
    });
    html += `</div>`;
    html += `<p class="quiz-chips-hint">Selecciona todas las que quieras</p>`;
    html += `<button id="quiz-chip-next" class="quiz-btn-primary quiz-btn-chips-next" ${selectedChips.length === 0 ? 'disabled=""' : ''}>Continuar →</button>`;
  }

  html += `</div>`;
  return html;
}

function attachStepListeners(step, stepIndex, steps) {
  const container = document.getElementById('quiz-step-container');

  if (step.tipo === 'cards') {
    container.querySelectorAll('.quiz-card').forEach(btn => {
      btn.addEventListener('click', () => {
        // Visual feedback
        container.querySelectorAll('.quiz-card').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        
        // Store answer
        quizState.answers[step.id] = btn.dataset.val;
        
        // Advance after brief pause
        setTimeout(() => {
          if (stepIndex < steps.length - 1) {
            quizState.currentStep = stepIndex + 1;
            renderStep(quizState.currentStep);
          } else {
            showLeadCapture();
          }
        }, 350);
      });
    });
  }

  if (step.tipo === 'chips') {
    const nextBtn = document.getElementById('quiz-chip-next');

    container.querySelectorAll('.quiz-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        chip.classList.toggle('selected');
        const val = chip.dataset.val;
        if (!quizState.answers[step.id]) quizState.answers[step.id] = [];
        if (chip.classList.contains('selected')) {
          quizState.answers[step.id].push(val);
        } else {
          quizState.answers[step.id] = quizState.answers[step.id].filter(v => v !== val);
        }
        if (nextBtn) nextBtn.disabled = quizState.answers[step.id].length === 0;
      });
    });

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (stepIndex < steps.length - 1) {
          quizState.currentStep = stepIndex + 1;
          renderStep(quizState.currentStep);
        } else {
          showLeadCapture();
        }
      });
    }
  }
}

// ── Lead Capture Screen ───────────────────────────────────────────────────────
function showLeadCapture() {
  // Compute perfil & recommendations before showing
  const perfil = calcularPerfil(quizState.answers);
  const { top3, alt3 } = calcularRecomendaciones(quizState.allProducts, quizState.answers);
  quizState.perfil = perfil;
  quizState.recomendados = top3;
  quizState.alternativas = alt3;

  // Update progress to 100%
  document.getElementById('quiz-progress-bar').style.width = '100%';
  document.getElementById('quiz-step-num').textContent = 'Casi listo ✨';

  const container = document.getElementById('quiz-step-container');
  container.style.opacity = '0';
  container.style.transform = 'translateY(16px)';

  setTimeout(() => {
    container.innerHTML = `
      <div class="quiz-step-inner quiz-lead-capture">
        <div class="quiz-lead-icon">🧬</div>
        <h3 class="quiz-step-title">¡Tu perfil está listo!</h3>
        <p class="quiz-lead-perfil-badge">${perfil.nombre}</p>
        <p class="quiz-step-sub">Déjanos tus datos para revelarte tus fragancias personalizadas</p>
        
        <div class="quiz-lead-form">
          <div class="quiz-input-group">
            <label>Nombre completo</label>
            <input id="lead-nombre" type="text" placeholder="Tu nombre" autocomplete="name" />
          </div>
          <div class="quiz-input-group">
            <label>Teléfono / WhatsApp</label>
            <input id="lead-telefono" type="tel" placeholder="Ej: 3001234567" autocomplete="tel" />
          </div>
          <label class="quiz-checkbox-label">
            <input type="checkbox" id="lead-consent"/>
            <span>Autorizo el tratamiento de mis datos personales para recibir recomendaciones de Bon Fragance.</span>
          </label>
          <p id="lead-error" class="quiz-lead-error hidden"></p>
          <button id="lead-submit" class="quiz-btn-primary quiz-btn-lead" disabled>
            <span>Ver mis recomendaciones</span>
            <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6"/></svg>
          </button>
        </div>
      </div>
    `;
    container.style.opacity = '1';
    container.style.transform = 'translateY(0)';

    const btn = document.getElementById('lead-submit');
    const nombre = document.getElementById('lead-nombre');
    const tel = document.getElementById('lead-telefono');
    const consent = document.getElementById('lead-consent');

    function checkForm() {
      btn.disabled = !(nombre.value.trim().length >= 2 && tel.value.trim().length >= 7 && consent.checked);
    }

    nombre.addEventListener('input', checkForm);
    tel.addEventListener('input', checkForm);
    consent.addEventListener('change', checkForm);

    btn.addEventListener('click', async () => {
      const errEl = document.getElementById('lead-error');
      errEl.classList.add('hidden');
      btn.disabled = true;
      btn.innerHTML = '<span>Guardando...</span>';

      try {
        const payload = {
          nombre: nombre.value.trim(),
          telefono: tel.value.trim(),
          respuestas: quizState.answers,
          perfil: quizState.perfil.nombre,
          productosRecomendados: quizState.recomendados.map(p => ({ id: p.id, name: p.name, brand: p.brand }))
        };

        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        // Proceed regardless (UX first)
        showResultados();
      } catch (e) {
        console.warn('Lead save error:', e);
        showResultados(); // Still show results
      }
    });
  }, 220);
}

// ── Results Screen ────────────────────────────────────────────────────────────
function showResultados() {
  const container = document.getElementById('quiz-step-container');
  container.style.opacity = '0';

  setTimeout(() => {
    const perfil = quizState.perfil;
    const top3 = quizState.recomendados;
    const alt3 = quizState.alternativas;

    container.innerHTML = `
      <div class="quiz-resultados">
        <div class="quiz-perfil-header">
          <div class="quiz-perfil-badge-lg">${perfil.nombre}</div>
          <p class="quiz-perfil-desc">${perfil.descripcion}</p>
        </div>

        <h4 class="quiz-result-section-title">✨ Tu Fragancia Ideal</h4>
        <div class="quiz-result-grid" style="grid-template-columns: 1fr; max-width: 300px; margin: 0 auto;">
          ${top3.map((p, i) => buildProductCard(p, true)).join('')}
        </div>

        ${alt3.length > 0 ? `
          <h4 class="quiz-result-section-title" style="margin-top:2rem">🌟 Excelentes Alternativas</h4>
          <div class="quiz-result-grid quiz-result-grid-alt" style="grid-template-columns: repeat(2, 1fr); max-width: 500px; margin: 0 auto;">
            ${alt3.map(p => buildProductCard(p, false)).join('')}
          </div>
        ` : ''}

        <div class="quiz-restart-area">
          <button id="quiz-restart" class="quiz-btn-secondary">Comenzar de nuevo</button>
          <a href="/shop" class="quiz-btn-ghost">Ver catálogo completo →</a>
        </div>
      </div>
    `;

    container.style.opacity = '1';
    container.style.transform = 'translateY(0)';

    // Bind cart buttons
    container.querySelectorAll('.quiz-add-cart').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        const p = quizState.allProducts.find(x => x.id === btn.dataset.id);
        if (p && window.addToCart) window.addToCart(p);
      });
    });

    document.getElementById('quiz-restart')?.addEventListener('click', restartQuiz);
  }, 220);
}

function buildProductCard(p, isTop) {
  return `
    <div class="quiz-product-card ${isTop ? 'quiz-product-card--top' : ''}">
      ${isTop ? '<div class="quiz-product-badge">⭐ Mejor coincidencia</div>' : ''}
      <a href="/producto?id=${p.id}" class="quiz-product-img-wrap">
        <img src="${p.image}" alt="${p.name}" onerror="this.src='/logos/Bon Fragance cuadrado oscuro.png'"/>
      </a>
      <div class="quiz-product-info">
        <p class="quiz-product-brand">${p.brand}</p>
        <h5 class="quiz-product-name">${p.name}</h5>
        <p class="quiz-product-size">${p.size}</p>
        <div class="quiz-product-footer">
          <span class="quiz-product-price">$${Number(p.price).toLocaleString('es-CO')}</span>
          <button class="quiz-add-cart" data-id="${p.id}">Añadir</button>
        </div>
      </div>
    </div>
  `;
}

// ── Init / Restart ────────────────────────────────────────────────────────────
function restartQuiz() {
  quizState.currentStep = 0;
  quizState.answers = {};
  quizState.perfil = null;
  quizState.recomendados = [];
  quizState.alternativas = [];

  document.getElementById('quiz-progress-bar').style.width = '0%';
  document.getElementById('quiz-step-num').textContent = '1 / ' + STEPS.length;

  renderStep(0);
}

async function initQuiz() {
  const section = document.getElementById('quiz-main');
  if (!section) return;

  // Load products
  try {
    const res = await fetch('/api/products');
    const json = await res.json();
    quizState.allProducts = json.data.map(p => ({
      ...p,
      notes: typeof p.notes === 'string' ? JSON.parse(p.notes || '[]') : (p.notes || [])
    }));
  } catch(e) {
    console.error('Quiz: error cargando productos', e);
  }

  // Start quiz
  renderStep(0);

  // Start button
  const startBtn = document.getElementById('quiz-start-btn');
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      document.getElementById('quiz-intro').style.display = 'none';
      document.getElementById('quiz-main').classList.remove('hidden');
      renderStep(0);
    });
  }
}

document.addEventListener('DOMContentLoaded', initQuiz);
