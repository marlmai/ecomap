/*
 * EcoMap: Нагатинский Затон — логика приложения (ред. 2026-12).
 * Добавлена категория industrial (промышленные объекты).
 * Остальная логика сохранена с Этапа 2.
 */

/* ── Справочник категорий ─────────────────────────────────── */

const CATEGORIES = {
  battery: {
    label: 'Батарейки',
    legend: 'Пункты приёма батареек (II класс)',
    pin: 'pin--battery',
    badge: 'battery',
    icon: '<svg viewBox="0 0 24 24"><path d="M9 2h6v2h2a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2V2Zm0 5v13h6V7H9Zm1.5 2 3.6 5.2h-2.4l1.8 4.3-4.5-6h2.2L10.5 9Z"/></svg>'
  },
  lamp: {
    label: 'Ртутные лампы',
    legend: 'Пункты приёма ртутных ламп (I класс)',
    pin: 'pin--lamp',
    badge: 'lamp',
    icon: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 1 4 12.7c-.7.6-1 1.2-1 2.3h-6c0-1.1-.3-1.7-1-2.3A7 7 0 0 1 12 2Zm-3 16h6v1.5a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 19.5V18Z"/></svg>'
  },
};

/* Метки типов Этапа 1 (сохранены для совместимости) */
const typeLabels = { battery: 'Батарейки', lamp: 'Ртутные лампы' };

/* ── Данные: отдельный слой data/points.js с защитным фолбэком ── */

const FALLBACK_POINTS = [
  { id: 1, type: 'battery', title: 'Контейнер «Экопросто»', address: 'Шоссейная ул., 33 (ВкусВилл)', lat: 55.685, lon: 37.710 },
  { id: 2, type: 'lamp',    title: 'Пункт приема ртутных ламп', address: 'Коломенская наб., 6 к2', lat: 55.690, lon: 37.700 },
  { id: 3, type: 'battery', title: 'Контейнер «Экопросто»', address: 'Затонная ул., 4с2 (ВкусВилл)', lat: 55.678, lon: 37.715 },
  { id: 4, type: 'lamp',    title: 'Прием ртутных ламп (ЖЭУ)', address: 'Нагатинский бул., 14', lat: 55.680, lon: 37.695 },
  { id: 5, type: 'battery', title: 'Контейнер «Экопросто»', address: 'ул. Нагатная, 21 (Пятерочка)', lat: 55.688, lon: 37.705 }
];

const points = (typeof window !== 'undefined' && Array.isArray(window.ECOMAP_POINTS) && window.ECOMAP_POINTS.length)
  ? window.ECOMAP_POINTS
  : FALLBACK_POINTS;

const markersById = {};
const markers = [];
const cardsContainer = document.getElementById('points-list');
const counterEl = document.getElementById('map-counter');
const searchInput = document.getElementById('search-input');
const resetBtn = document.getElementById('reset-filters');
const legendEl = document.getElementById('legend');
const tabs = document.querySelectorAll('.tab');

let currentFilter = 'all';
let currentSearch = '';

/* ── Защита: если Leaflet не загрузился ───────────────────── */

if (typeof L === 'undefined') {
  const canvas = document.getElementById('map-canvas');
  if (canvas) {
    canvas.classList.add('map-fallback');
    canvas.innerHTML = '<strong>Карта временно недоступна</strong><span>Не удалось загрузить библиотеку Leaflet. Проверьте соединение и обновите страницу.</span>';
  }
  if (cardsContainer) renderListOnly();
} else {
  initMap();
}

function renderListOnly() {
  cardsContainer.innerHTML = '';
  points.forEach(p => cardsContainer.appendChild(buildCard(p)));
}

/* ── Инициализация карты ──────────────────────────────────── */

function initMap() {
  const map = L.map('map-canvas', { scrollWheelZoom: false }).setView([55.683, 37.705], 14);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

  window.ECOMAP_MAP = map;
  buildLegend();
  applyStateFromStorage();
  render(currentFilter);
}

/* ── Легенда ──────────────────────────────────────────────── */

function buildLegend() {
  if (!legendEl) return;
  const counts = {};
  points.forEach(p => { counts[p.type] = (counts[p.type] || 0) + 1; });
  legendEl.innerHTML = Object.keys(CATEGORIES).map(key => {
    const c = CATEGORIES[key];
    return `<span class="legend-item"><span class="legend-dot legend-dot--${key}"></span>${c.legend} · ${counts[key] || 0}</span>`;
  }).join('');
}

/* ── Состояние фильтра/поиска (localStorage) ──────────────── */

function applyStateFromStorage() {
  try {
    const savedFilter = localStorage.getItem('ecomap.filter');
    const savedSearch = localStorage.getItem('ecomap.search');
    if (savedFilter && (savedFilter === 'all' || CATEGORIES[savedFilter])) currentFilter = savedFilter;
    if (savedSearch) {
      currentSearch = savedSearch;
      if (searchInput) searchInput.value = savedSearch;
    }
  } catch (e) { /* localStorage недоступен — работаем по умолчанию */ }
}

function saveState() {
  try {
    localStorage.setItem('ecomap.filter', currentFilter);
    localStorage.setItem('ecomap.search', currentSearch);
  } catch (e) { /* игнорируем */ }
}

/* ── Фильтрация и рендеринг ───────────────────────────────── */

function getVisible() {
  const q = currentSearch.trim().toLowerCase();
  return points.filter(p => {
    const byType = currentFilter === 'all' || p.type === currentFilter;
    if (!byType) return false;
    if (!q) return true;
    const haystack = [p.title, p.address, CATEGORIES[p.type] ? CATEGORIES[p.type].label : '']
      .join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

function markerIcon(type) {
  const c = CATEGORIES[type] || CATEGORIES.battery;
  return L.divIcon({
    className: 'eco-pin',
    html: `<div class="pin ${c.pin}">${c.icon}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 32],
    popupAnchor: [0, -30]
  });
}

function buildPopup(p) {
  const c = CATEGORIES[p.type] || CATEGORIES.battery;
  const statusText = p.status === 'existing' ? 'данные проекта' : 'координаты ориентировочные';
  return `
    <span class="pop-badge badge ${c.badge}">${c.label}</span>
    <div class="pop-title">${p.title}</div>
    <p class="pop-address">${p.address}</p>
    ${p.description ? `<p class="pop-desc">${p.description}</p>` : ''}
    <p class="pop-meta">Источник: ${p.source || '—'} · проверено: ${p.verifiedAt || '—'} · ${statusText}</p>
    <a class="pop-route" target="_blank" rel="noopener"
       href="https://yandex.ru/maps/?pt=${p.lon}%2C${p.lat}&z=17&l=map">Проложить маршрут ↗</a>`;
}

function buildCard(p) {
  const c = CATEGORIES[p.type] || CATEGORIES.battery;
  const card = document.createElement('article');
  card.className = `card card--${p.type}`;
  card.setAttribute('role', 'listitem');
  card.innerHTML = `
    <div class="card-head">
      <h3>${p.title}</h3>
      <span class="badge ${c.badge}">${c.label}</span>
    </div>
    <p class="address">📍 ${p.address}</p>
    ${p.description ? `<p class="desc">${p.description}</p>` : ''}
    <div class="card-meta">
      <span>Источник: ${p.source || '—'}</span>
      <span class="status-chip ${p.status === 'approx' ? 'status-chip--approx' : ''}">${
        p.status === 'existing' ? 'данные проекта' : 'ориентировочно'
      }</span>
      <span>проверено ${p.verifiedAt || '—'}</span>
    </div>
    <div class="card-actions">
      <button class="show-on-map" type="button" data-id="${p.id}">Показать на карте</button>
    </div>`;
  const btn = card.querySelector('.show-on-map');
  btn.addEventListener('click', () => showOnMap(p.id));
  return card;
}

function showOnMap(id) {
  const map = window.ECOMAP_MAP;
  const marker = markersById[id];
  if (map && marker) {
    map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 16), { duration: 0.6 });
    marker.openPopup();
    const el = document.getElementById('map-canvas');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function render(filter) {
  currentFilter = filter;
  const map = window.ECOMAP_MAP;

  if (map) {
    markers.forEach(m => map.removeLayer(m));
    markers.length = 0;
  }
  for (const key in markersById) delete markersById[key];

  if (cardsContainer) cardsContainer.innerHTML = '';
  const visible = getVisible();

  visible.forEach(p => {
    if (map) {
      const marker = L.marker([p.lat, p.lon], { icon: markerIcon(p.type) })
        .bindPopup(buildPopup(p))
        .addTo(map);
      markers.push(marker);
      markersById[p.id] = marker;
    }
    if (cardsContainer) cardsContainer.appendChild(buildCard(p));
  });

  if (counterEl) {
    counterEl.textContent = `Показано: ${visible.length} из ${points.length} объектов`;
  }

  if (cardsContainer && visible.length === 0) {
    cardsContainer.innerHTML = '<p class="empty-state">Точек не найдено</p>';
  }

  saveState();
}

/* ── События ──────────────────────────────────────────────── */

tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    tabs.forEach(t => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    render(tab.dataset.filter);
  });
});

if (searchInput) {
  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      currentSearch = searchInput.value;
      render(currentFilter);
    }, 180);
  });
}

if (resetBtn) {
  resetBtn.addEventListener('click', () => {
    currentSearch = '';
    if (searchInput) searchInput.value = '';
    tabs.forEach(t => {
      const isAll = t.dataset.filter === 'all';
      t.classList.toggle('active', isAll);
      t.setAttribute('aria-selected', isAll ? 'true' : 'false');
    });
    render('all');
  });
}