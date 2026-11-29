const points = [
  { id: 1, type: 'battery', title: 'Контейнер «Экопросто»', address: 'Шоссейная ул., 33 (ВкусВилл)', lat: 55.685, lon: 37.710 },
  { id: 2, type: 'lamp', title: 'Пункт приема ртутных ламп', address: 'Коломенская наб., 6 к2', lat: 55.690, lon: 37.700 },
  { id: 3, type: 'battery', title: 'Контейнер «Экопросто»', address: 'Затонная ул., 4с2 (ВкусВилл)', lat: 55.678, lon: 37.715 },
  { id: 4, type: 'lamp', title: 'Прием ртутных ламп (ЖЭУ)', address: 'Нагатинский бул., 14', lat: 55.680, lon: 37.695 },
  { id: 5, type: 'battery', title: 'Контейнер «Экопросто»', address: 'ул. Нагатная, 21 (Пятерочка)', lat: 55.688, lon: 37.705 }
];

const typeLabels = {
  battery: 'Батарейки',
  lamp: 'Ртутные лампы'
};

const map = L.map('map-canvas', { scrollWheelZoom: false }).setView([55.683, 37.705], 14);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const markers = [];
const cardsContainer = document.getElementById('points-list');
const tabs = document.querySelectorAll('.tab');

let currentFilter = 'all';

function render(filter) {
  currentFilter = filter;
  cardsContainer.innerHTML = '';

  markers.forEach(m => map.removeLayer(m));
  markers.length = 0;

  const filtered = filter === 'all'
    ? points
    : points.filter(p => p.type === filter);

  filtered.forEach(p => {
    const marker = L.marker([p.lat, p.lon])
      .bindPopup(`<b>${p.title}</b><br>${p.address}`)
      .addTo(map);
    markers.push(marker);

    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-head">
        <h3>${p.title}</h3>
        <span class="badge ${p.type}">${typeLabels[p.type]}</span>
      </div>
      <div class="address">📍 ${p.address}</div>
    `;
    cardsContainer.appendChild(card);
  });

  if (filtered.length === 0) {
    cardsContainer.innerHTML = '<p style="grid-column: 1/-1; text-align:center; color:var(--muted);">Точек не найдено</p>';
  }
}

tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    render(tab.dataset.filter);
  });
});

render('all');
