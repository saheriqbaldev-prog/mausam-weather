'use strict';
// Mausam: weather + air quality dashboard on the free Open-Meteo APIs (no key needed).

const API = {
  geo: (q) => `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=7&language=en&format=json`,
  forecast: (p) => 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl' +
    '&hourly=temperature_2m,precipitation_probability,weather_code,is_day' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max' +
    '&timezone=auto&forecast_days=7',
  air: (p) => `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${p.lat}&longitude=${p.lon}&current=us_aqi,pm2_5,pm10&timezone=auto`,
};

const CITIES = [
  ['Lahore', 31.5497, 74.3436], ['Karachi', 24.8608, 67.0104], ['Islamabad', 33.6844, 73.0479],
  ['Taxila', 33.7463, 72.8397], ['Peshawar', 34.0151, 71.5249], ['Quetta', 30.1798, 66.975],
  ['Multan', 30.1575, 71.5249], ['Murree', 33.907, 73.3943], ['Gilgit', 35.9208, 74.308],
].map(([name, lat, lon]) => ({ name, admin1: '', country: 'Pakistan', lat, lon }));

// WMO weather codes -> [label, kind]
const WMO = {
  0: ['Clear sky', 'clear'], 1: ['Mainly clear', 'clear'], 2: ['Partly cloudy', 'partly'], 3: ['Overcast', 'overcast'],
  45: ['Fog', 'fog'], 48: ['Freezing fog', 'fog'],
  51: ['Light drizzle', 'drizzle'], 53: ['Drizzle', 'drizzle'], 55: ['Heavy drizzle', 'drizzle'], 56: ['Freezing drizzle', 'drizzle'], 57: ['Freezing drizzle', 'drizzle'],
  61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'], 66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'],
  71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow grains', 'snow'],
  80: ['Light showers', 'rain'], 81: ['Rain showers', 'rain'], 82: ['Violent showers', 'rain'], 85: ['Snow showers', 'snow'], 86: ['Heavy snow showers', 'snow'],
  95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm with hail', 'storm'], 99: ['Thunderstorm with hail', 'storm'],
};
const wmo = (c) => WMO[c] || ['Unknown', 'cloudy'];

// ---------- icons (inline SVG, 64x64) ----------
const SUN = (x = 32, y = 32, r = 11) => {
  let rays = '';
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
    rays += `<line x1="${x + c * (r + 5)}" y1="${y + s * (r + 5)}" x2="${x + c * (r + 10)}" y2="${y + s * (r + 10)}"/>`;
  }
  return `<g stroke="#ffc93c" stroke-width="3.2" stroke-linecap="round">${rays}</g><circle cx="${x}" cy="${y}" r="${r}" fill="#ffd34d"/>`;
};
const MOON = (x = 32, y = 30, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M6 -15a16 16 0 1 0 12 25A13 13 0 0 1 6 -15z" fill="#f3eecf"/>`;
const CLOUD = (dx = 0, dy = 0, fill = '#ffffff') => `<path transform="translate(${dx} ${dy})" d="M18 50h29a11 11 0 0 0 1.6-21.9A15 15 0 0 0 20 26.2 12 12 0 0 0 18 50z" fill="${fill}"/>`;
function icon(code, isDay = 1) {
  const kind = wmo(code)[1];
  const drops = (col, dash) => `<g stroke="${col}" stroke-width="3" stroke-linecap="round"${dash ? ' stroke-dasharray="1 6"' : ''}><line x1="24" y1="50" x2="21" y2="58"/><line x1="33" y1="50" x2="30" y2="58"/><line x1="42" y1="50" x2="39" y2="58"/></g>`;
  let body;
  switch (kind) {
    case 'clear': body = isDay ? SUN() : MOON(); break;
    case 'partly': body = (isDay ? SUN(24, 24, 9) : MOON(24, 22, 0.75)) + CLOUD(4, 4); break;
    case 'overcast': body = CLOUD(-6, -6, '#c9d4e3') + CLOUD(4, 2); break;
    case 'fog': body = CLOUD(0, -6, '#e3e8ef') + '<g stroke="#e8edf3" stroke-width="3.2" stroke-linecap="round"><line x1="12" y1="50" x2="52" y2="50"/><line x1="18" y1="57" x2="46" y2="57"/></g>'; break;
    case 'drizzle': body = CLOUD(0, -8) + drops('#8fd0ff', true); break;
    case 'rain': body = CLOUD(0, -8) + drops('#6ebdff'); break;
    case 'snow': body = CLOUD(0, -8) + '<g fill="#ffffff"><circle cx="22" cy="53" r="2.6"/><circle cx="32" cy="57" r="2.6"/><circle cx="42" cy="53" r="2.6"/></g>'; break;
    case 'storm': body = CLOUD(0, -8, '#cdd5e3') + '<path d="M34 40l-8 12h7l-4 10 11-14h-7l4-8z" fill="#ffd43b"/>'; break;
    default: body = CLOUD();
  }
  return `<svg class="ic" viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
}

// ---------- state ----------
const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('mausam-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mausam-' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};
const S = { place: store.get('place', CITIES[0]), unit: store.get('unit', 'C'), w: null, aq: null, seq: 0 };

const T = (c) => Math.round(S.unit === 'F' ? c * 9 / 5 + 32 : c);
const wind = (kmh) => (S.unit === 'F' ? Math.round(kmh * 0.621371) + ' mph' : Math.round(kmh) + ' km/h');
const compass = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = (iso) => { const [h, m] = iso.slice(11, 16).split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const hourLabel = (iso) => { const h = +iso.slice(11, 13); return `${(h % 12) || 12} ${h < 12 ? 'AM' : 'PM'}`; };
const dayDate = (iso) => new Date(iso + 'T12:00:00Z');

function uvLevel(u) { return u < 3 ? 'Low' : u < 6 ? 'Moderate' : u < 8 ? 'High' : u < 11 ? 'Very high' : 'Extreme'; }
function aqiInfo(v) {
  const L = [[50, 'Good', '#3ecf6e'], [100, 'Moderate', '#f5d33b'], [150, 'Unhealthy for sensitive groups', '#f59a3b'],
    [200, 'Unhealthy', '#ef4b4b'], [300, 'Very unhealthy', '#9c4bd6'], [Infinity, 'Hazardous', '#7a1f3d']];
  const [, label, color] = L.find(([max]) => v <= max);
  return { label, color, pos: Math.min(100, (v / 400) * 100) };
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

// ---------- load + render ----------
async function load(place) {
  S.place = place;
  store.set('place', place);
  syncChips();
  const id = ++S.seq;
  const main = $('main');
  main.setAttribute('aria-busy', 'true');
  if (!S.w) main.innerHTML = '<div class="loading"><span class="spinner" aria-hidden="true"></span>Loading weather…</div>';
  else main.style.opacity = '.6';
  try {
    const [w, aq] = await Promise.all([getJSON(API.forecast(place)), getJSON(API.air(place)).catch(() => null)]);
    if (id !== S.seq) return; // a newer request won
    S.w = w; S.aq = aq;
    render();
  } catch (e) {
    if (id !== S.seq) return;
    main.innerHTML = `<div class="error"><p>Couldn't load the weather. Check your connection and try again.</p><button type="button" id="retry">Try again</button></div>`;
    $('retry').addEventListener('click', () => load(S.place));
  } finally {
    if (id === S.seq) { main.style.opacity = ''; main.setAttribute('aria-busy', 'false'); }
  }
}

function render() {
  const { w, aq, place } = S;
  const c = w.current, d = w.daily;
  const [label, kind] = wmo(c.weather_code);
  const skyKind = { clear: 'clear', partly: 'clear', overcast: 'cloudy', fog: 'fog', drizzle: 'rain', rain: 'rain', snow: 'snow', storm: 'storm' }[kind] || 'cloudy';
  document.body.className = `sky-${skyKind}-${c.is_day ? 'day' : 'night'}`;

  const when = new Intl.DateTimeFormat('en-US', { timeZone: w.timezone, weekday: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date());
  const sub = [place.admin1, place.country].filter(Boolean).join(', ') || `${place.lat.toFixed(2)}°, ${place.lon.toFixed(2)}°`;
  document.title = `${T(c.temperature_2m)}° ${place.name} · Mausam`;

  // hourly: the next 24 hours from the current hour
  const start = Math.max(0, w.hourly.time.findIndex((t) => t >= c.time.slice(0, 13) + ':00'));
  const hrs = w.hourly.time.slice(start, start + 24).map((t, k) => ({
    t, temp: w.hourly.temperature_2m[start + k], rain: w.hourly.precipitation_probability[start + k],
    code: w.hourly.weather_code[start + k], day: w.hourly.is_day[start + k],
  }));

  // daily range bars use the whole week's min/max
  const wMin = Math.min(...d.temperature_2m_min), wMax = Math.max(...d.temperature_2m_max), span = Math.max(1, wMax - wMin);
  const days = d.time.map((t, i) => {
    const dt = dayDate(t);
    const name = i === 0 ? 'Today' : dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    const date = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const lo = d.temperature_2m_min[i], hi = d.temperature_2m_max[i];
    const left = ((lo - wMin) / span) * 100, width = Math.max(4, ((hi - lo) / span) * 100);
    const rp = d.precipitation_probability_max[i];
    return `<li class="day"><span class="dn">${name}<small>${date}</small></span>${icon(d.weather_code[i], 1)}
      <span class="rp">${rp >= 10 ? '💧' + rp + '%' : ''}</span><span class="lo">${T(lo)}°</span>
      <span class="range" aria-hidden="true"><i style="left:${left}%;width:${width}%"></i></span><span class="hi">${T(hi)}°</span></li>`;
  }).join('');

  const uv = d.uv_index_max[0];
  let aqTile = '<div class="tile"><span>Air quality</span><b>—</b><small>Not available here</small></div>';
  if (aq && aq.current && aq.current.us_aqi != null) {
    const v = Math.round(aq.current.us_aqi), A = aqiInfo(v);
    aqTile = `<div class="tile"><span>Air quality (US AQI)</span><b><i class="aqi-dot" style="background:${A.color}"></i>${v}</b>
      <small>${A.label}${aq.current.pm2_5 != null ? ' · PM2.5 ' + Math.round(aq.current.pm2_5) : ''}</small>
      <div class="meter" aria-hidden="true"><i style="left:${A.pos}%"></i></div></div>`;
  }

  $('main').innerHTML = `
    <div class="grid">
      <section class="card now" aria-label="Current weather">
        <div>
          <h1 class="place">${esc(place.name)}</h1>
          <p class="place-sub">${esc(sub)} · ${when}</p>
          <p class="temp">${T(c.temperature_2m)}<sup>°${S.unit}</sup></p>
          <p class="cond">${label}</p>
          <p class="hl">H ${T(d.temperature_2m_max[0])}° · L ${T(d.temperature_2m_min[0])}°</p>
        </div>
        <div class="now-icon">${icon(c.weather_code, c.is_day)}</div>
      </section>
      <section class="card" aria-label="Details">
        <h2>Right now</h2>
        <div class="details">
          <div class="tile"><span>Feels like</span><b>${T(c.apparent_temperature)}°</b><small>${c.apparent_temperature < c.temperature_2m - 1 ? 'Wind makes it cooler' : c.apparent_temperature > c.temperature_2m + 1 ? 'Humidity makes it warmer' : 'Close to the real temperature'}</small></div>
          <div class="tile"><span>Humidity</span><b>${Math.round(c.relative_humidity_2m)}%</b><small>Pressure ${Math.round(c.pressure_msl)} hPa</small></div>
          <div class="tile"><span>Wind</span><b>${wind(c.wind_speed_10m)}</b><small><span class="arrow" style="transform:rotate(${c.wind_direction_10m + 180}deg)">↑</span> from ${compass(c.wind_direction_10m)}</small></div>
          <div class="tile"><span>UV index</span><b>${Math.round(uv)}</b><small>${uvLevel(uv)} today</small></div>
          <div class="tile"><span>Sunrise</span><b>${clock(d.sunrise[0])}</b><small>Sunset ${clock(d.sunset[0])}</small></div>
          ${aqTile}
        </div>
      </section>
    </div>
    <section class="card hourly" aria-label="Next 24 hours">
      <h2>Next 24 hours</h2>
      <div class="hours-scroll" tabindex="0" aria-label="Hourly forecast, scroll sideways"><div class="hours" id="hours">
        ${hrs.map((h, k) => `<div class="hour${k === 0 ? ' now-h' : ''}"><span class="t">${T(h.temp)}°</span><span class="gap"></span>${icon(h.code, h.day)}<span class="time">${k === 0 ? 'Now' : hourLabel(h.t)}</span><span class="rain">${h.rain >= 10 ? h.rain + '%' : ''}</span></div>`).join('')}
      </div></div>
    </section>
    <section class="card daily" aria-label="7-day forecast">
      <h2>7-day forecast</h2>
      <ul class="days">${days}</ul>
    </section>`;
  drawCurve(hrs.map((h) => h.temp));
}

// smooth temperature line behind the hourly columns
function drawCurve(temps) {
  const W = 64, H = 58, pad = 9;
  const lo = Math.min(...temps), hi = Math.max(...temps), span = Math.max(1, hi - lo);
  const pts = temps.map((t, i) => [i * W + W / 2, pad + (1 - (t - lo) / span) * (H - pad * 2)]);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1].toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  const svg = `<svg width="${temps.length * W}" height="${H}" aria-hidden="true">
    <defs><linearGradient id="fillg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${last[0]},${H} L${pts[0][0]},${H} Z" fill="url(#fillg)"/>
    <path d="${d}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
    ${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1].toFixed(1)}" r="3" fill="#fff"/>`).join('')}</svg>`;
  $('hours').insertAdjacentHTML('afterbegin', svg);
}

// ---------- city chips ----------
function syncChips() {
  document.querySelectorAll('#chips button').forEach((b) => {
    const c = CITIES[+b.dataset.i];
    b.setAttribute('aria-current', String(Math.abs(c.lat - S.place.lat) < 0.01 && Math.abs(c.lon - S.place.lon) < 0.01));
  });
}
$('chips').innerHTML = CITIES.map((c, i) => `<button type="button" data-i="${i}">${c.name}</button>`).join('');
$('chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) load(CITIES[+b.dataset.i]); });

// ---------- search with suggestions ----------
const q = $('q'), list = $('results');
let qTimer = 0, qSeq = 0, items = [], active = -1;
function closeResults() { list.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); active = -1; }
function showResults() {
  if (!items.length) { list.innerHTML = '<li class="empty">No matching city</li>'; }
  else list.innerHTML = items.map((r, i) => `<li role="option" id="opt${i}" data-i="${i}" aria-selected="${i === active}"><span>${esc(r.name)}</span><small>${esc([r.admin1, r.country].filter(Boolean).join(', '))}</small></li>`).join('');
  list.hidden = false; q.setAttribute('aria-expanded', 'true');
  if (active >= 0) q.setAttribute('aria-activedescendant', 'opt' + active);
}
async function search(text) {
  const id = ++qSeq;
  try {
    const r = await getJSON(API.geo(text));
    if (id !== qSeq) return;
    items = (r.results || []).map((x) => ({ name: x.name, admin1: x.admin1 || '', country: x.country || '', lat: x.latitude, lon: x.longitude }));
    active = items.length ? 0 : -1;
    showResults();
  } catch (e) { if (id === qSeq) { items = []; showResults(); } }
}
function pick(i) { const p = items[i]; if (!p) return; q.value = ''; closeResults(); q.blur(); load(p); }
q.addEventListener('input', () => {
  clearTimeout(qTimer);
  const v = q.value.trim();
  if (v.length < 2) { qSeq++; closeResults(); return; }
  qTimer = setTimeout(() => search(v), 250);
});
q.addEventListener('keydown', (e) => {
  if (list.hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!items.length) return;
    active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    showResults();
  } else if (e.key === 'Enter') { e.preventDefault(); pick(Math.max(0, active)); }
  else if (e.key === 'Escape') closeResults();
});
list.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
q.addEventListener('blur', () => setTimeout(closeResults, 120));

// ---------- my location ----------
$('locate').addEventListener('click', () => {
  if (!navigator.geolocation) return alertMsg('Your browser cannot share location.');
  $('locate').disabled = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => { $('locate').disabled = false; load({ name: 'Your location', admin1: '', country: '', lat: +pos.coords.latitude.toFixed(4), lon: +pos.coords.longitude.toFixed(4) }); },
    () => { $('locate').disabled = false; alertMsg('Location is blocked. Allow it in the browser, or search a city.'); },
    { timeout: 10000, maximumAge: 600000 },
  );
});
function alertMsg(text) {
  q.value = ''; items = []; list.innerHTML = `<li class="empty">${esc(text)}</li>`; list.hidden = false;
  setTimeout(closeResults, 3500);
}

// ---------- unit toggle ----------
function syncUnit() { document.querySelectorAll('.unit button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === S.unit))); }
document.querySelector('.unit').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.dataset.unit === S.unit) return;
  S.unit = b.dataset.unit; store.set('unit', S.unit); syncUnit(); if (S.w) render();
});

// refresh every 10 minutes while the tab is open
setInterval(() => { if (!document.hidden) load(S.place); }, 10 * 60 * 1000);

syncUnit();
load(S.place);
