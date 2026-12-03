const params = new URLSearchParams(location.search);
const origin = params.get('from') || 'Москва';
const destination = params.get('to') || 'Мале Мальдивы';
const originCode = ({Москва:'SVO',Казань:'KZN',Шанхай:'SHA'})[origin] || 'SVO';
const destinationCode = ({'Мале Мальдивы':'MLE',Казань:'KZN',Шанхай:'SHA'})[destination] || 'MLE';
const priceFormat = new Intl.NumberFormat('ru-RU');
const monthShort = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
const weekdayShort = ['вс','пн','вт','ср','чт','пт','сб'];
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(`${value}T12:00:00`));
let selectedDate = validDate(params.get('departure')) ? params.get('departure') : '2026-12-21';
let returnDate = validDate(params.get('return')) && params.get('return') > selectedDate ? params.get('return') : '';
const dateStrip = document.querySelector('#results-date-strip');
const flightList = document.querySelector('#flight-list');
const fareModal = document.querySelector('#fare-modal');
let selectedFare = null;
let selectedOutbound = null;
let selectedInbound = null;
let returnFlights = [];
let flexibleTicket = false;

document.querySelector('#results-route').textContent = `${origin} — ${destination}`;
document.querySelector('#results-from').textContent = origin;
document.querySelector('#results-to').textContent = destination === 'Мале Мальдивы' ? 'Мале' : destination;

function parseDate(value) { return new Date(`${value}T12:00:00`); }
function dateKey(date) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
function shortDate(date) { return `${date.getDate()} ${monthShort[date.getMonth()]}`; }
function isPromoDate(key) { return destination === 'Мале Мальдивы' && key >= '2026-12-15' && key <= '2027-02-15'; }
function isReturnPromoDate(key) { return destination === 'Мале Мальдивы' && ['2027-01-24','2027-01-28','2027-02-01'].includes(key); }
function isDiscountedSelection(selection, leg) {
  return selection.flight.promo && selection.type === 'economy' && ['Базовый','Оптимум'].includes(selection.tariff)
    && (leg === 'return' ? isReturnPromoDate(selection.date) : isPromoDate(selection.date));
}
function addChosenDiscount(card) {
  card.querySelector('.chosen-outbound-price').insertAdjacentHTML('beforeend', '<em class="discount-tag">%</em>');
}
function fillScrollableDates(strip, center, activeKey, createButton) {
  strip.replaceChildren();
  let first = new Date(center);
  first.setDate(first.getDate() - 7);
  let last = new Date(center);
  last.setDate(last.getDate() + 14);
  for (let day = new Date(first); day <= last; day.setDate(day.getDate() + 1)) strip.append(createButton(new Date(day)));
  strip.onscroll = () => {
    if (strip.scrollLeft < strip.clientWidth) {
      const widthBefore = strip.scrollWidth;
      const batch = document.createDocumentFragment();
      for (let count = 0; count < 14; count++) {
        first.setDate(first.getDate() - 1);
        batch.prepend(createButton(new Date(first)));
      }
      strip.prepend(batch);
      strip.scrollLeft += strip.scrollWidth - widthBefore;
    }
    if (strip.scrollWidth - strip.scrollLeft - strip.clientWidth < strip.clientWidth) {
      const batch = document.createDocumentFragment();
      for (let count = 0; count < 14; count++) {
        last.setDate(last.getDate() + 1);
        batch.append(createButton(new Date(last)));
      }
      strip.append(batch);
    }
  };
  const active = [...strip.children].find(button => button.dataset.date === activeKey);
  if (active) strip.scrollLeft += active.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - active.offsetWidth) / 2;
}
function updateDateLabel() {
  const start = parseDate(selectedDate);
  const end = returnDate ? parseDate(returnDate) : null;
  const label = !end || dateKey(start) === dateKey(end)
    ? shortDate(start)
    : start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
      ? `${start.getDate()} — ${shortDate(end)}`
      : `${shortDate(start)} — ${shortDate(end)}`;
  document.querySelector('#results-dates').textContent = label;
}

function renderDateStrip() {
  const center = parseDate(selectedDate);
  fillScrollableDates(dateStrip, center, selectedDate, date => {
    const key = dateKey(date);
    const promo = isPromoDate(key);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `results-date${key === selectedDate ? ' is-active' : ''}`;
    button.dataset.date = key;
    const label = document.createElement('span');
    label.textContent = `${shortDate(date)}, ${weekdayShort[date.getDay()]}`;
    const price = document.createElement('strong');
    price.textContent = `от ${priceFormat.format(calendarPrice(date.getMonth(), date.getDate()).amount)} ₽`;
    button.append(label,price);
    if (promo) { const badge = document.createElement('em'); badge.className = 'discount-tag'; badge.textContent = '%'; badge.setAttribute('aria-label','Акция'); button.append(badge); }
    return button;
  });
}

const flightTemplates = [
  {start:'15:40',end:'23:55',duration:'8 ч. 15 мин.',number:'SU 6156 · Sukhoi SuperJet 100'},
  {start:'01:20',end:'09:30',duration:'8 ч.',number:'SU 1708 · Airbus A350–900'},
  {start:'07:35',end:'15:50',duration:'8 ч. 15 мин.',number:'SU 1720 · Boeing 777–300ER'},
  {start:'10:25',end:'19:30',duration:'9 ч. 5 мин.',number:'SU 1744 · Airbus A330–300'},
  {start:'14:15',end:'22:40',duration:'8 ч. 25 мин.',number:'SU 1712 · Airbus A350–900'}
];
const promoFlight = {id:'promo',start:'08:50',end:'17:55',duration:'9 ч. 5 мин.',number:'SU 1756 · Boeing 777–300ER',economy:18200,business:181011,promo:true};
const flights = [];
function dateSeed(date) { return date.getFullYear() * 13 + (date.getMonth() + 1) * 37 + date.getDate() * 7; }

function renderFlights() {
  flightList.replaceChildren();
  const promoDay = isPromoDate(selectedDate);
  const departure = parseDate(selectedDate);
  const calendarAmount = calendarPrice(departure.getMonth(), departure.getDate()).amount;
  const seed = dateSeed(departure);
  const count = Math.max(promoDay ? 2 : 1, 1 + seed % 4);
  flights.length = 0;
  for (let index = 0; index < count; index++) {
    const template = flightTemplates[(seed + index * 2) % flightTemplates.length];
    const economy = calendarAmount + index * (3100 + seed % 4 * 650);
    flights.push({...template,id:`regular-${index}`,economy,business:economy + 158000 + (seed + index * 19) % 17000,promo:promoDay,fast:!promoDay && seed % 3 === 0 && template.start === '01:20'});
  }
  if (selectedDate === '2026-12-21' && promoDay) flights.splice(1, 0, promoFlight);
  flights.forEach(flight => {
    const card = document.createElement('article');
    card.className = 'flight-card';
    card.dataset.flight = flight.id;
    if (flight.promo || flight.fast) {
      const badge = document.createElement('span');
      badge.className = `flight-badge${flight.fast ? ' fast' : ''}`;
      badge.textContent = flight.promo ? '% Со скидкой' : 'Самый быстрый';
      card.append(badge);
    }
    const times = document.createElement('div');
    times.className = 'flight-times';
    times.innerHTML = `<div class="flight-time"><strong>${flight.start}</strong><small>${originCode}</small></div><div class="flight-duration">В пути ${flight.duration}</div><div class="flight-time"><strong>${flight.end}</strong>${flight.nextDay ? '<b> +1</b>' : ''}<small>${destinationCode}${flight.nextDay ? ' · следующий день' : ''}</small></div>`;
    const details = document.createElement('div');
    details.className = 'flight-details';
    details.innerHTML = `<span class="airline-mark" aria-label="Аэрофлот"><img src="assets/special-offers/e746e.svg" alt=""></span><span>${flight.number}</span><button type="button">О рейсе</button>`;
    const fares = document.createElement('div');
    fares.className = 'fare-options';
    fares.innerHTML = `<button type="button" class="fare${selectedFare?.flight === flight.id && selectedFare?.type === 'economy' ? ' is-selected' : ''}" data-fare="economy" aria-pressed="${selectedFare?.flight === flight.id && selectedFare?.type === 'economy'}">Эконом${flight.promo ? '<em class="discount-tag">%</em>' : ''}<strong>от ${priceFormat.format(flight.economy)} ₽</strong></button><button type="button" class="fare business${selectedFare?.flight === flight.id && selectedFare?.type === 'business' ? ' is-selected' : ''}" data-fare="business" aria-pressed="${selectedFare?.flight === flight.id && selectedFare?.type === 'business'}">Бизнес<strong>от ${priceFormat.format(flight.business)} ₽</strong></button>`;
    card.append(times,details,fares);
    flightList.append(card);
  });
}

flightList.addEventListener('click', event => {
  const card = event.target.closest('.flight-card');
  if (!card) return;
  const fare = event.target.closest('.fare');
  if (!fare) return;
  selectedFare = {flight:card.dataset.flight,type:fare.dataset.fare,leg:'outbound'};
  renderFlights();
  openFareModal();
});

function openFareModal() {
  const isReturn = selectedFare?.leg === 'return';
  const flight = (isReturn ? returnFlights : flights).find(item => item.id === selectedFare?.flight);
  if (!flight) return;
  const date = parseDate(isReturn ? returnDate : selectedDate);
  const dateText = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',weekday:'short'}).format(date);
  const promo = flight.promo && (isReturn ? isReturnPromoDate(returnDate) : isPromoDate(selectedDate));
  document.querySelector('#fare-modal-route').textContent = isReturn ? `${destination} → ${origin}` : `${origin} → ${destination}`;
  document.querySelector('#fare-modal-date').textContent = dateText;
  document.querySelector('#fare-modal-start').textContent = flight.start;
  document.querySelector('#fare-modal-end').textContent = flight.end;
  document.querySelector('#fare-modal-origin').textContent = isReturn ? destinationCode : originCode;
  document.querySelector('#fare-modal-destination').textContent = isReturn ? originCode : destinationCode;
  document.querySelector('#fare-modal-duration').textContent = `В пути ${flight.duration}`;
  document.querySelector('#fare-modal-number').textContent = flight.number;
  const details = document.querySelector('#fare-modal-flight-details');
  details.textContent = `Прямой рейс · ${flight.number} · ${isReturn ? destinationCode : originCode} — ${isReturn ? originCode : destinationCode} · ${dateText}`;
  details.hidden = true;
  document.querySelector('#fare-modal-flight-info').setAttribute('aria-expanded','false');
  document.querySelector('#fare-modal-fares').innerHTML = ['economy','business'].map(type => `<button type="button" data-modal-fare="${type}" class="fare-modal-fare${type === selectedFare.type ? ' is-active' : ''}" aria-pressed="${type === selectedFare.type}">${type === 'economy' ? 'Эконом' : 'Бизнес'}<strong>от ${priceFormat.format(flight[type])} ₽</strong></button>`).join('');
  const basePrice = flight[selectedFare.type];
  const discountedEconomy = promo && selectedFare.type === 'economy';
  const fareSurcharges = selectedFare.type === 'business'
    ? {optimum:30000, maximum:90000}
    : {optimum:discountedEconomy ? 10000 : 14000, maximum:40000};
  const tariffPrices = {
    basic:basePrice,
    optimum:basePrice + fareSurcharges.optimum,
    maximum:basePrice + fareSurcharges.maximum
  };
  const discount = promo && selectedFare.type === 'economy' ? '<em class="discount-tag">%</em>' : '';
  document.querySelector('#fare-modal-tariffs').innerHTML = `<article class="fare-modal-tariff"><div class="fare-modal-tariff-heading"><span>Базовый</span><button type="button" class="fare-modal-expand" aria-expanded="false">О тарифе <img src="assets/special-offers/b849a.svg" alt=""></button></div><div class="fare-modal-features fare-modal-basic-features" hidden><div class="fare-modal-feature-grid"><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/61e10.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Ручная кладь</span><strong>1 место</strong><small>до 10 кг</small></div><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/022e8.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Багаж</span><strong>Платный</strong><small>от ~3 500 ₽</small></div></div><div class="fare-modal-feature-rows"><div><img src="assets/special-offers/d6316.svg" alt="">Выбор места платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/d6316.svg" alt="">Обмен платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div class="is-unavailable"><img src="assets/special-offers/370db.svg" alt="">Возможности замены рейса нет<img src="assets/special-offers/23d4a.svg" alt=""></div><div class="is-unavailable"><img src="assets/special-offers/370db.svg" alt="">Возврат недоступен<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/f0371.svg" alt="">Начислим 638 миль<img src="assets/special-offers/23d4a.svg" alt=""></div></div></div><div class="fare-modal-price">от ${priceFormat.format(tariffPrices.basic)} ₽ ${discount}</div><button type="button" class="fare-modal-choose">Выбрать</button></article><article class="fare-modal-tariff is-featured"><div class="fare-modal-baggage">Багаж включен в стоимость</div><div class="fare-modal-tariff-body"><div class="fare-modal-tariff-heading"><span>Оптимум</span><button type="button" class="fare-modal-expand" aria-expanded="false">О тарифе <img src="assets/special-offers/b849a.svg" alt=""></button></div><div class="fare-modal-features fare-modal-optimum-features" hidden><div class="fare-modal-feature-grid"><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/61e10.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Ручная кладь</span><strong>1 место</strong><small>до 10 кг</small></div><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/cff3b.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Багаж</span><strong>1 место</strong><small>до 23 кг</small></div></div><div class="fare-modal-feature-rows"><div><img src="assets/special-offers/d6316.svg" alt="">Выбор места платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/d6316.svg" alt="">Обмен платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/d6316.svg" alt="">Возврат платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/f0371.svg" alt="">Начислим 1 064 мили<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Повышение класса обслуживания за мили<img src="assets/special-offers/23d4a.svg" alt=""></div></div></div><div class="fare-modal-price">от ${priceFormat.format(tariffPrices.optimum)} ₽</div><button type="button" class="fare-modal-choose">Выбрать</button></div></article><article class="fare-modal-tariff is-maximum"><div class="fare-modal-baggage">Багаж включен в стоимость</div><div class="fare-modal-tariff-body"><div class="fare-modal-tariff-heading"><span>Максимум</span><button type="button" class="fare-modal-expand" aria-expanded="false">О тарифе <img src="assets/special-offers/b849a.svg" alt=""></button></div><div class="fare-modal-features fare-modal-maximum-features" hidden><div class="fare-modal-feature-grid"><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/61e10.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Ручная кладь</span><strong>1 место</strong><small>до 10 кг</small></div><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/cff3b.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Багаж</span><strong>1 место</strong><small>до 23 кг</small></div></div><div class="fare-modal-feature-rows"><div><img src="assets/special-offers/66dff.svg" alt="">Выбор места бесплатный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Обмен бесплатный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Возврат бесплатный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/f0371.svg" alt="">Начислим 1 702 мили<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Повышение класса обслуживания за мили<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Комплекс услуг Sky Priority<img src="assets/special-offers/23d4a.svg" alt=""></div></div></div><div class="fare-modal-price">от ${priceFormat.format(tariffPrices.maximum)} ₽</div><button type="button" class="fare-modal-choose">Выбрать</button></div></article>`;
  if (selectedFare.type === 'business') {
    const maximum = document.querySelector('#fare-modal-tariffs .is-maximum');
    maximum.querySelector('.fare-modal-maximum-features').innerHTML = `<div class="fare-modal-feature-grid"><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/61e10.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Ручная кладь</span><strong>1 место</strong><small>до 15 кг</small></div><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/cff3b.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Багаж</span><strong>2 места</strong><small>до 32 кг каждое</small></div></div><div class="fare-modal-feature-rows"><div><img src="assets/special-offers/66dff.svg" alt="">Выбор места бесплатный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Обмен бесплатный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Возврат бесплатный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/f0371.svg" alt="">Начислим 1 702 мили<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Комплекс услуг Sky Priority<img src="assets/special-offers/23d4a.svg" alt=""></div></div>`;
    const optimum = document.querySelector('#fare-modal-tariffs .is-featured');
    optimum.querySelector('.fare-modal-optimum-features').innerHTML = `<div class="fare-modal-feature-grid"><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/61e10.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Ручная кладь</span><strong>1 место</strong><small>до 15 кг</small></div><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/cff3b.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Багаж</span><strong>2 места</strong><small>до 32 кг каждое</small></div></div><div class="fare-modal-feature-rows"><div><img src="assets/special-offers/66dff.svg" alt="">Выбор места платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/d6316.svg" alt="">Обмен платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/d6316.svg" alt="">Возврат платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/f0371.svg" alt="">Начислим 1 702 мили<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Комплекс услуг Sky Priority<img src="assets/special-offers/23d4a.svg" alt=""></div></div>`;
    document.querySelector('.fare-modal-basic-features').innerHTML = `<div class="fare-modal-feature-grid"><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/61e10.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Ручная кладь</span><strong>1 место</strong><small>до 15 кг</small></div><div class="fare-modal-feature-tile"><div class="fare-modal-feature-icons"><img src="assets/special-offers/cff3b.svg" alt=""><img src="assets/special-offers/23d4a.svg" alt=""></div><span>Багаж</span><strong>1 место</strong><small>до 32 кг</small></div></div><div class="fare-modal-feature-rows"><div><img src="assets/special-offers/66dff.svg" alt="">Выбор места платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/d6316.svg" alt="">Обмен платный<img src="assets/special-offers/23d4a.svg" alt=""></div><div class="is-unavailable"><img src="assets/special-offers/370db.svg" alt="">Возврат недоступен<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/f0371.svg" alt="">Начислим 1 480 миль<img src="assets/special-offers/23d4a.svg" alt=""></div><div><img src="assets/special-offers/66dff.svg" alt="">Комплекс услуг Sky Priority<img src="assets/special-offers/23d4a.svg" alt=""></div></div>`;
  }
  const maximum = document.querySelector('#fare-modal-tariffs .is-maximum');
  maximum.classList.replace('is-maximum', 'is-plain-maximum');
  maximum.querySelector('.fare-modal-baggage').remove();
  if (isReturn && selectedOutbound) {
    const compatibleTariffs = {
      'Базовый':['Базовый'],
      'Оптимум':['Оптимум','Максимум'],
      'Максимум':['Максимум']
    }[selectedOutbound.tariff] || [];
    document.querySelectorAll('#fare-modal-tariffs .fare-modal-tariff').forEach(card => {
      const heading = card.querySelector('.fare-modal-tariff-heading span');
      if (compatibleTariffs.includes(heading.textContent)) return;
      card.classList.add('is-incompatible');
      card.classList.remove('is-featured');
      card.querySelector('.fare-modal-baggage')?.remove();
      heading.textContent = `${selectedFare.type === 'business' ? 'Бизнес' : 'Эконом'} ${heading.textContent}`;
      if (heading.textContent.endsWith('Базовый')) {
        const tag = document.createElement('span');
        tag.className = 'fare-modal-incompatible-tag';
        tag.textContent = 'Без багажа';
        card.querySelector('.fare-modal-tariff-heading').after(tag);
      }
      card.querySelector('.fare-modal-choose').remove();
      const note = document.createElement('p');
      note.className = 'fare-modal-incompatible-note';
      note.textContent = 'Не комбинируется с тарифом другого перелета';
      card.querySelector('.fare-modal-price').after(note);
    });
  }
  if (discountedEconomy) {
    document.querySelector('#fare-modal-tariffs .is-featured:not(.is-incompatible) .fare-modal-price')
      ?.insertAdjacentHTML('beforeend', ' <em class="discount-tag">%</em>');
  }
  fareModal.classList.toggle('is-business', selectedFare.type === 'business');
  document.querySelector('.fare-modal-upgrades').classList.toggle('is-hidden', selectedFare.type === 'business');
  document.querySelector('[data-upgrade="business"]').textContent = `от ${priceFormat.format(flight.business)} ₽`;
  if (!fareModal.open) fareModal.showModal();
  requestAnimationFrame(() => fareModal.classList.add('is-open'));
}

function closeFareModal() {
  fareModal.classList.remove('is-open');
  setTimeout(() => { if (fareModal.open && !fareModal.classList.contains('is-open')) fareModal.close(); }, 240);
}

fareModal.querySelector('.fare-modal-close').addEventListener('click', closeFareModal);
fareModal.addEventListener('click', event => {
  if (event.target === fareModal) { closeFareModal(); return; }
  const fare = event.target.closest('[data-modal-fare]');
  if (fare) { selectedFare.type = fare.dataset.modalFare; if (selectedFare.leg === 'return') renderReturnFareSelection(); else renderFlights(); openFareModal(); return; }
  const info = event.target.closest('#fare-modal-flight-info');
  if (info) { const details = document.querySelector('#fare-modal-flight-details'); details.hidden = !details.hidden; info.setAttribute('aria-expanded',String(!details.hidden)); return; }
  const expand = event.target.closest('.fare-modal-expand');
  if (expand) { const features = expand.closest('.fare-modal-tariff').querySelector('.fare-modal-features'); features.hidden = !features.hidden; expand.setAttribute('aria-expanded',String(!features.hidden)); expand.querySelector('img').src = `assets/special-offers/${features.hidden ? 'b849a' : 'd2fe3'}.svg`; return; }
  const choose = event.target.closest('.fare-modal-choose');
  if (choose) {
    const card = choose.closest('.fare-modal-tariff');
    const tariff = card.querySelector('.fare-modal-tariff-heading span').textContent;
    const flight = (selectedFare.leg === 'return' ? returnFlights : flights).find(item => item.id === selectedFare.flight);
    const price = Number(card.querySelector('.fare-modal-price').textContent.replace(/[^\d]/g,''));
    const selection = {flight:{...flight},date:selectedFare.leg === 'return' ? returnDate : selectedDate,type:selectedFare.type,tariff,price};
    fareModal.classList.remove('is-open');
    fareModal.close();
    flexibleTicket = false;
    if (selectedFare.leg === 'return') { selectedInbound = selection; renderSelectedInbound(); }
    else { selectedOutbound = selection; selectedInbound = null; renderSelectedOutbound(); }
    return;
  }
  const upgrade = event.target.closest('[data-upgrade]');
  if (upgrade?.dataset.upgrade === 'business') { selectedFare.type = 'business'; if (selectedFare.leg === 'return') renderReturnFareSelection(); else renderFlights(); openFareModal(); }
});
fareModal.addEventListener('cancel', event => { event.preventDefault(); closeFareModal(); });

function renderSelectedOutbound() {
  if (!selectedOutbound) return;
  const {flight,date,type,tariff,price} = selectedOutbound;
  const departure = parseDate(date);
  const displayDate = `${shortDate(departure)}, ${weekdayShort[departure.getDay()]}`;
  const returnDeparture = returnDate ? parseDate(returnDate) : null;
  const resultsContent = document.querySelector('.results-content');
  resultsContent.classList.add('has-chosen-outbound');
  resultsContent.querySelector('.chosen-outbound-screen')?.remove();
  const screen = document.createElement('div');
  screen.className = `chosen-outbound-screen${returnDate ? '' : ' one-way'}`;
  screen.innerHTML = `<h2 class="chosen-outbound-title">Перелёт туда</h2><article class="chosen-outbound-card"><div class="chosen-outbound-top">${origin} → ${destination}, ${displayDate}</div><div class="chosen-outbound-body"><div class="fare-modal-times"><div><strong>${flight.start}</strong><small>${originCode}</small></div><div class="fare-modal-duration">В пути ${flight.duration}</div><div><strong>${flight.end}</strong><small>${destinationCode}</small></div></div><div class="fare-modal-airline"><img src="assets/special-offers/e746e.svg" alt="Аэрофлот"><span>${flight.number}</span><button type="button" class="chosen-flight-info chosen-info-toggle" aria-expanded="false">О рейсе</button></div><div class="chosen-info-details" hidden>Прямой рейс · ${flight.number} · В пути ${flight.duration}</div><div class="chosen-outbound-divider"></div><div class="chosen-outbound-fare">${type === 'business' ? 'Бизнес' : 'Эконом'} ${tariff}<button type="button" class="chosen-tariff-toggle" aria-expanded="false">О тарифе <img src="assets/special-offers/b849a.svg" alt=""></button></div><div class="chosen-tariff-details" hidden>${tariff}: ${type === 'business' ? 'ручная кладь до 15 кг, багаж до 32 кг' : 'ручная кладь до 10 кг, багаж по условиям тарифа'}</div><div class="chosen-outbound-price">от ${priceFormat.format(price)} ₽</div><div class="chosen-outbound-note">За всех пассажиров</div><button type="button" class="chosen-change-flight">Поменять рейс</button></div></article><div class="return-results-heading"><h2>Выберите перелёт обратно</h2><div class="return-results-route"><span>${destination === 'Мале Мальдивы' ? 'Мале' : destination}</span><img src="assets/special-offers/d386d.svg" alt="→"><span>${origin}</span></div></div><div class="return-date-strip" aria-label="Даты обратного рейса"></div><div class="results-filters return-results-filters"><button type="button" aria-label="Фильтры"><img src="assets/special-offers/6f63f.svg" alt=""></button><button type="button"><img src="assets/special-offers/9038b.svg" alt="">Цена</button><button type="button"><img src="assets/special-offers/9038b.svg" alt="">Время вылета</button><button type="button">Прямые</button></div><div class="return-flight-list"></div>`;
  resultsContent.prepend(screen);
  if (isDiscountedSelection(selectedOutbound, 'outbound')) addChosenDiscount(screen);
  screen.querySelector('.chosen-change-flight').addEventListener('click', () => {
    selectedDate = selectedOutbound.date;
    screen.remove();
    resultsContent.classList.remove('has-chosen-outbound');
    updateDateLabel();
    renderDateStrip();
    renderFlights();
    requestAnimationFrame(() => dateStrip.scrollIntoView({
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block:'start'
    }));
  });
  screen.querySelectorAll('.chosen-info-toggle,.chosen-tariff-toggle').forEach(button => button.addEventListener('click', () => {
    const details = screen.querySelector(button.classList.contains('chosen-info-toggle') ? '.chosen-info-details' : '.chosen-tariff-details');
    details.hidden = !details.hidden;
    button.setAttribute('aria-expanded', String(!details.hidden));
  }));
  if (!returnDeparture) { renderBookingExtras(screen); window.scrollTo({top:0,behavior:'instant'}); return; }
  const returnStrip = screen.querySelector('.return-date-strip');
  const returnList = screen.querySelector('.return-flight-list');
  returnList.addEventListener('click', event => {
    const fare = event.target.closest('.fare[data-fare]');
    const card = fare?.closest('.return-flight-card');
    if (!card) return;
    selectedFare = {flight:card.dataset.flight,type:fare.dataset.fare,leg:'return'};
    renderReturnFareSelection();
    openFareModal();
  });
  fillScrollableDates(returnStrip, returnDeparture, returnDate, dateOption => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `results-date${dateKey(dateOption) === returnDate ? ' is-active' : ''}`;
    button.dataset.date = dateKey(dateOption);
    button.disabled = button.dataset.date <= selectedOutbound.date;
    const label = document.createElement('span');
    label.textContent = `${shortDate(dateOption)}, ${weekdayShort[dateOption.getDay()]}`;
    const amount = calendarPrice(dateOption.getMonth(),dateOption.getDate()).amount;
    const value = document.createElement('strong');
    value.textContent = `от ${priceFormat.format(amount)} ₽`;
    button.append(label, value);
    if (isReturnPromoDate(button.dataset.date)) {
      const badge = document.createElement('em');
      badge.className = 'discount-tag';
      badge.textContent = '%';
      badge.setAttribute('aria-label', 'Акция');
      button.append(badge);
    }
    button.addEventListener('click', () => {
      if (button.classList.contains('is-active')) return;
      showFlightLoading(() => {
        returnStrip.querySelectorAll('.results-date').forEach(item => item.classList.remove('is-active'));
        button.classList.add('is-active');
        returnDate = dateKey(dateOption);
        selectedInbound = null;
        selectedFare = null;
        const url = new URL(location.href);
        url.searchParams.set('return', returnDate);
        history.replaceState(null, '', url);
        updateDateLabel();
        renderReturnFlights(dateOption);
      }, 650);
    });
    return button;
  });
  function renderReturnFlights(returnDay) {
    returnList.replaceChildren();
    returnFlights = [];
    const promoDay = isReturnPromoDate(dateKey(returnDay));
    const seed = dateSeed(returnDay) + 11;
    const count = promoDay ? 3 : 1 + seed % 4;
    for (let index = 0; index < count; index++) {
      const promo = promoDay && index === 0;
      const template = promo ? flight : flightTemplates[(seed + index * 3) % flightTemplates.length];
      const baseAmount = calendarPrice(returnDay.getMonth(),returnDay.getDate()).amount;
      const amount = promoDay ? baseAmount + index * 4300 : baseAmount + index * (3400 + seed % 3 * 750);
      const returnFlightData = {id:`return-${index}`,start:template.start,end:template.end,duration:template.duration,number:template.number,economy:amount,business:amount + (promo ? 165000 : 158000 + (seed + index * 23) % 19000),promo,fast:!promo && seed % 3 === 0 && template.start === '01:20'};
      returnFlights.push(returnFlightData);
      const returnFlight = document.createElement('article');
      returnFlight.className = 'return-flight-card';
      returnFlight.dataset.flight = returnFlightData.id;
      returnFlight.innerHTML = `${promo ? '<span class="flight-badge">% Со скидкой</span>' : returnFlightData.fast ? '<span class="flight-badge fast">Самый быстрый</span>' : ''}<div class="fare-modal-times"><div><strong>${returnFlightData.start}</strong><small>${destinationCode}</small></div><div class="fare-modal-duration">В пути ${returnFlightData.duration}</div><div><strong>${returnFlightData.end}</strong><small>${originCode}</small></div></div><div class="fare-modal-airline"><img src="assets/special-offers/e746e.svg" alt="Аэрофлот"><span>${returnFlightData.number}</span><span class="chosen-flight-info">О рейсе</span></div><div class="fare-options"><button type="button" class="fare" data-fare="economy">Эконом${promo ? '<em class="discount-tag">%</em>' : ''}<strong>от ${priceFormat.format(amount)} ₽</strong></button><button type="button" class="fare business" data-fare="business">Бизнес<strong>от ${priceFormat.format(returnFlightData.business)} ₽</strong></button></div>`;
      returnList.append(returnFlight);
    }
  }
  renderReturnFlights(returnDeparture);
  requestAnimationFrame(() => {
    screen.querySelector('.return-results-heading')?.scrollIntoView({
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block:'start'
    });
  });
}

function renderReturnFareSelection() {
  document.querySelectorAll('.return-flight-card').forEach(card => {
    card.querySelectorAll('.fare[data-fare]').forEach(fare => {
      const selected = card.dataset.flight === selectedFare?.flight && fare.dataset.fare === selectedFare?.type;
      fare.classList.toggle('is-selected', selected);
      fare.setAttribute('aria-pressed', String(selected));
    });
  });
}

function renderSelectedInbound() {
  if (!selectedInbound) return;
  const screen = document.querySelector('.chosen-outbound-screen');
  if (!screen) return;
  screen.querySelector('.return-results-heading')?.remove();
  screen.querySelector('.return-date-strip')?.remove();
  screen.querySelector('.return-results-filters')?.remove();
  screen.querySelector('.return-flight-list')?.remove();
  screen.querySelector('.chosen-inbound-section')?.remove();
  const {flight,date,type,tariff,price} = selectedInbound;
  const day = parseDate(date);
  const section = document.createElement('section');
  section.className = 'chosen-inbound-section';
  section.innerHTML = `<h2 class="chosen-outbound-title">Перелёт обратно</h2><article class="chosen-outbound-card"><div class="chosen-outbound-top">${destination} → ${origin}, ${shortDate(day)}, ${weekdayShort[day.getDay()]}</div><div class="chosen-outbound-body"><div class="fare-modal-times"><div><strong>${flight.start}</strong><small>${destinationCode}</small></div><div class="fare-modal-duration">В пути ${flight.duration}</div><div><strong>${flight.end}</strong><small>${originCode}</small></div></div><div class="fare-modal-airline"><img src="assets/special-offers/e746e.svg" alt="Аэрофлот"><span>${flight.number}</span><button type="button" class="chosen-flight-info chosen-info-toggle" aria-expanded="false">О рейсе</button></div><div class="chosen-info-details" hidden>Прямой рейс · ${flight.number} · В пути ${flight.duration}</div><div class="chosen-outbound-divider"></div><div class="chosen-outbound-fare">${type === 'business' ? 'Бизнес' : 'Эконом'} ${tariff}<button type="button" class="chosen-tariff-toggle" aria-expanded="false">О тарифе <img src="assets/special-offers/b849a.svg" alt=""></button></div><div class="chosen-tariff-details" hidden>${tariff}: ${type === 'business' ? 'ручная кладь до 15 кг, багаж до 32 кг' : 'ручная кладь до 10 кг, багаж по условиям тарифа'}</div><div class="chosen-outbound-price">от ${priceFormat.format(price)} ₽</div><div class="chosen-outbound-note">За всех пассажиров</div><button type="button" class="chosen-change-flight">Поменять рейс</button></div></article>`;
  screen.append(section);
  renderBookingExtras(screen);
  if (isDiscountedSelection(selectedInbound, 'return')) addChosenDiscount(section);
  section.querySelector('.chosen-change-flight').addEventListener('click', () => {
    returnDate = selectedInbound.date;
    selectedInbound = null;
    renderSelectedOutbound();
  });
  section.querySelectorAll('.chosen-info-toggle,.chosen-tariff-toggle').forEach(button => button.addEventListener('click', () => {
    const details = section.querySelector(button.classList.contains('chosen-info-toggle') ? '.chosen-info-details' : '.chosen-tariff-details');
    details.hidden = !details.hidden;
    button.setAttribute('aria-expanded', String(!details.hidden));
  }));
  window.scrollTo({top:0,behavior:'instant'});
}

function renderBookingExtras(screen) {
  screen.querySelector('.booking-extras')?.remove();
  screen.querySelector('.booking-bottom')?.remove();
  if (!selectedOutbound || (returnDate && !selectedInbound)) return;

  const extras = document.createElement('section');
  extras.className = 'booking-extras';
  extras.setAttribute('aria-label', 'Дополнительные услуги и правила');
  extras.innerHTML = `<div class="booking-flexible"><div class="booking-flexible-copy"><div class="booking-flexible-title">Гибкий билет <span>+ 2 410 ₽</span></div><p>Бесплатный обмен или возврат</p><button type="button" class="booking-rules-link">Полные правила</button></div><label class="booking-switch"><input type="checkbox" aria-label="Добавить гибкий билет" ${flexibleTicket ? 'checked' : ''}><span></span></label></div><div class="booking-rule-list"><button type="button" class="booking-rule-cell" aria-expanded="false">Нормы провоза багажа <img src="assets/special-offers/160a2.svg" alt=""></button><div class="booking-rule-details" hidden>Нормы провоза багажа зависят от выбранного тарифа.</div><button type="button" class="booking-rule-cell" aria-expanded="false">Тарифы, таксы и сборы <img src="assets/special-offers/160a2.svg" alt=""></button><div class="booking-rule-details" hidden>Итоговая сумма включает стоимость выбранных билетов и дополнительных услуг.</div></div>`;
  const bottom = document.createElement('section');
  bottom.className = 'booking-bottom';
  bottom.setAttribute('aria-label', 'Итоговая стоимость');
  bottom.innerHTML = `<div class="booking-bottom-info"><div><strong class="booking-total"></strong><small>За всех пассажиров</small></div><div class="booking-installment"><img src="assets/tbank-yellow.svg" alt=""><span>Доступно<br>в рассрочку</span></div></div><button type="button" class="booking-continue">Продолжить</button>`;
  screen.append(extras, bottom);
  const updateTotal = () => {
    const total = selectedOutbound.price + (selectedInbound?.price || 0) + (flexibleTicket ? 2410 : 0);
    bottom.querySelector('.booking-total').textContent = `${priceFormat.format(total)} ₽`;
  };
  extras.querySelector('.booking-switch input').addEventListener('change', event => {
    flexibleTicket = event.target.checked;
    updateTotal();
  });
  extras.querySelectorAll('.booking-rule-cell').forEach(button => button.addEventListener('click', () => {
    const details = button.nextElementSibling;
    details.hidden = !details.hidden;
    button.setAttribute('aria-expanded', String(!details.hidden));
  }));
  extras.querySelector('.booking-rules-link').addEventListener('click', () => {
    const button = extras.querySelector('.booking-rule-cell:last-of-type');
    button?.click();
  });
  updateTotal();
}

dateStrip.addEventListener('click', event => {
  const day = event.target.closest('.results-date');
  if (!day || day.dataset.date === selectedDate) return;
  const nextDate = day.dataset.date;
  showFlightLoading(() => {
    selectedDate = nextDate;
    if (returnDate && returnDate <= selectedDate) returnDate = '';
    selectedFare = null;
    const url = new URL(location.href);
    url.searchParams.set('departure',selectedDate);
    if (!returnDate) url.searchParams.delete('return');
    history.replaceState(null,'',url);
    updateDateLabel();
    renderDateStrip();
    renderFlights();
  }, 650);
});
document.querySelectorAll('a[href="special-offers.html"]').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  showFlightLoading(() => { location.href = link.href; }, 850);
}));
document.addEventListener('click', event => {
  const button = event.target.closest('.results-filters button');
  if (button) button.classList.toggle('is-active');
});
updateDateLabel();
renderDateStrip();
renderFlights();












