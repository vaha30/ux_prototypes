const promotions = [
  {image:'offer-1.png',className:'Комфорт',discount:74,price:'27 100',oldPrice:'47 154',deadline:'Акция до 20 июн.',from:'Москва',to:'Калининград'},
  {image:'city-kazan.jpg',className:'Комфорт',discount:50,price:'20 000',oldPrice:'40 000',deadline:'Акция до 20 июн.',from:'Москва',to:'Казань'},
  {image:'city-nizhny-novgorod.jpg',className:'Комфорт',discount:34,price:'40 000',oldPrice:'53 600',deadline:'Заканчивается сегодня',from:'Москва',to:'Нижний Новгород'},
  {image:'city-saint-petersburg.jpg',className:'Эконом',discount:30,price:'40 000',oldPrice:'52 000',deadline:'Акция до 20 июн.',from:'Москва',to:'Санкт-Петербург'},
  {image:'../special-offers/312e3.png',className:'Эконом',discount:24,price:'45 600',oldPrice:'56 544',deadline:'Акция до 20 июн.',from:'Санкт-Петербург',to:'Петропавловск-Камчатский'},
  {image:'city-vladivostok.jpg',className:'Эконом',discount:24,price:'45 600',oldPrice:'56 544',deadline:'Заканчивается завтра',from:'Москва',to:'Владивосток'},
  {image:'offer-6.png',className:'Эконом',discount:25,price:'45 590',oldPrice:'59 487',deadline:'Акция до 20 июн.',from:'Москва',to:'Сочи'},
  {image:'city-yekaterinburg.jpg',className:'Бизнес',discount:23,price:'50 500',oldPrice:'62 115',deadline:'Акция до 20 июн.',from:'Москва',to:'Екатеринбург'},
  {image:'city-murmansk.jpg',className:'Бизнес',discount:23,price:'50 500',oldPrice:'62 115',deadline:'Акция до 20 июн.',from:'Москва',to:'Мурманск'},
  {image:'city-samara.jpg',className:'Бизнес',discount:23,price:'50 500',oldPrice:'62 115',deadline:'Акция до 20 июн.',from:'Москва',to:'Самара'}
];
const maldivesPromotion = {image:'../special-offers/c01d7.png',className:'Эконом',discount:32,hot:true,price:'18 200',oldPrice:'47 154',deadline:'Акция до 20 февр. 2027 г.',period:'15 декабря 2026 г. — 20 февраля 2027 г.',from:'Москва',to:'Мале Мальдивы',displayTo:'Мале'};
let activePromotions = promotions;

const grid = document.querySelector('#promotions-grid');
const promotionModal = document.querySelector('#promotion-modal');
let renderedPromotions = promotions;
let currentPromotion;
let promotionCloseTimer;
const dateInput = document.querySelector('#promo-date');
const dateLabel = document.querySelector('.promo-date span');
const shortDate = value => new Intl.DateTimeFormat('ru',{day:'numeric',month:'short'}).format(new Date(`${value}T12:00:00`));
const resultsUrl = (from,to,departure,returnDate) => {
  const params = new URLSearchParams({from,to,departure});
  if (returnDate) params.set('return',returnDate);
  return `flight-results.html?${params}`;
};
window.openPromotionResults = ({departure,returnDate} = {}) => {
  const from = document.querySelector('#promo-from').value.trim() || 'Москва';
  const to = document.querySelector('#promo-to').value.trim();
  if (!to) return;
  if (departure) {
    dateInput.value = departure;
    const start = shortDate(departure);
    dateLabel.textContent = returnDate ? `${start} — ${shortDate(returnDate)}` : start;
    dateInput.closest('.promo-date').classList.add('has-date');
    window.offerSelectedDates = {departure,returnDate:returnDate || ''};
  }
  const normalized = value => value.toLocaleLowerCase('ru').replace(/\s+/g,' ').trim();
  const match = [maldivesPromotion,...promotions].find(item => normalized(item.from) === normalized(from) && normalized(item.to) === normalized(to));
  activePromotions = match ? [match] : [];
  document.querySelector('.promotions-list-section').classList.toggle('is-filtered',Boolean(match));
  renderPromotions();
  document.querySelector('.show-more').hidden = true;
  document.querySelector('#promotions-title').scrollIntoView({behavior:'smooth',block:'start'});
};

function renderPromotions(items = activePromotions) {
  renderedPromotions = items;
  grid.innerHTML = items.map((item,index) => {
    const urgent = item.deadline.startsWith('Заканчивается');
    return `<button class="promotion-card" type="button" data-offer-index="${index}" aria-label="${item.from} — ${item.to}, от ${item.price} ₽">
      <div class="promotion-image"><img src="assets/promotions/${item.image}" alt=""><div class="promotion-tags"><span>${item.className}</span><span class="discount${item.hot || item.discount >= 50 ? ' hot' : ''}">−${item.discount}%</span></div></div>
      <div class="promotion-price"><strong>${item.price} ₽</strong><del>${item.oldPrice} ₽</del></div>
      <span class="promotion-deadline${urgent ? ' urgent' : ''}">${item.deadline}</span>
      <span class="promotion-route">${item.from} <img src="assets/promotions/arrow.svg" alt="→"> ${item.displayTo || item.to}</span>
    </button>`;
  }).join('');
}
renderPromotions();

function openPromotionModal(item) {
  currentPromotion = item;
  clearTimeout(promotionCloseTimer);
  promotionModal.querySelector('#promotion-modal-title').textContent = `${item.from} — ${item.to}`;
  promotionModal.querySelector('.promotion-modal-photo').src = `assets/promotions/${item.image}`;
  promotionModal.querySelector('.promotion-modal-price span').textContent = item.price;
  promotionModal.querySelector('.promotion-modal-discount').textContent = `−${item.discount}%`;
  promotionModal.querySelector('.promotion-modal-class').textContent = item.className;
  const dates = window.offerSelectedDates;
  const longDate = value => new Intl.DateTimeFormat('ru',{day:'numeric',month:'long'}).format(new Date(`${value}T12:00:00`));
  promotionModal.querySelector('.promotion-modal-period').textContent = item.period || (dates?.departure
    ? `${longDate(dates.departure)}${dates.returnDate ? ` — ${longDate(dates.returnDate)}` : ''}`
    : '22 сентября — 21 ноября');
  promotionModal.querySelector('.promotion-modal-content').scrollTop = 0;
  promotionModal.showModal();
  requestAnimationFrame(() => promotionModal.classList.add('is-open'));
}
function closePromotionModal() {
  promotionModal.classList.remove('is-open');
  promotionCloseTimer = setTimeout(() => {
    if (promotionModal.open) promotionModal.close();
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
}
grid.addEventListener('click', event => {
  const card = event.target.closest('.promotion-card');
  if (card) openPromotionModal(renderedPromotions[Number(card.dataset.offerIndex)]);
});
promotionModal.querySelector('.promotion-modal-close').addEventListener('click', closePromotionModal);
promotionModal.addEventListener('cancel', event => { event.preventDefault(); closePromotionModal(); });
promotionModal.addEventListener('click', event => { if (event.target === promotionModal) closePromotionModal(); });
promotionModal.querySelector('.promotion-modal-find').addEventListener('click', () => {
  const selectedDates = window.offerSelectedDates || {};
  const url = resultsUrl(currentPromotion.from,currentPromotion.to,selectedDates.departure || '2026-12-15',selectedDates.returnDate);
  promotionModal.classList.remove('is-open');
  promotionModal.close();
  showFlightLoading(() => { location.href = url; },1200);
});

dateInput.addEventListener('change', () => {
  window.offerSelectedDates = dateInput.value ? {departure:dateInput.value,returnDate:''} : null;
  dateLabel.textContent = dateInput.value ? shortDate(dateInput.value) : 'Дни вылета';
  dateInput.closest('.promo-date').classList.toggle('has-date',Boolean(dateInput.value));
  renderPromotions();
});
document.querySelector('.promo-date-clear').addEventListener('click', event => {
  event.preventDefault();
  event.stopPropagation();
  dateInput.value = '';
  dateInput.dispatchEvent(new Event('change', {bubbles:true}));
});
document.querySelector('.promo-swap').addEventListener('click', () => {
  const from = document.querySelector('#promo-from');
  const to = document.querySelector('#promo-to');
  [from.value,to.value] = [to.value,from.value];
});
document.querySelector('#promo-search-form').addEventListener('submit', event => {
  event.preventDefault();
  window.openPromotionResults(window.offerSelectedDates || {});
});
document.querySelector('.promo-sort').addEventListener('click', event => {
  const button = event.currentTarget;
  const descending = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed',String(descending));
  renderPromotions([...activePromotions].sort((a,b) => descending ? b.discount-a.discount : a.discount-b.discount));
});
document.querySelector('.cost-filter').addEventListener('click', event => {
  const button = event.currentTarget;
  const active = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed',String(active));
  renderPromotions(active ? [...activePromotions].sort((a,b) => Number(a.price.replace(/\s/g,''))-Number(b.price.replace(/\s/g,''))) : activePromotions);
});
document.querySelectorAll('.view-toggle button').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.view-toggle button').forEach(item => {
    item.classList.toggle('is-active',item === button);
    item.setAttribute('aria-pressed',String(item === button));
  });
  grid.classList.toggle('map-view',button.dataset.view === 'map');
}));
document.querySelectorAll('.country-chips button').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.country-chips button').forEach(item => item.classList.toggle('is-selected',item === button));
}));
