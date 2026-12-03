const destinationModal = document.querySelector('#destination-modal');
const destinationField = document.querySelector('#route-to, #promo-to');
const destinationQuery = document.querySelector('#destination-query');
const destinationOptions = [...destinationModal.querySelectorAll('.destination-option')];
const destinationContent = destinationModal.querySelector('.destination-content');
const destinationResults = destinationModal.querySelector('.destination-results');
const destinationResultsList = destinationModal.querySelector('.destination-results-list');
const destinationSearchClear = destinationModal.querySelector('.destination-search-clear');
const searchCities = [['Магадан','GDX'],['Мале Мальдивы','MLE'],['Магнитогорск','MGF'],['Махачкала','MCX'],['Сочи','AER'],['Ставрополь','STW'],['Москва','SVO'],['Казань','KZN'],['Шанхай','SHA']];
const offerList = document.querySelector('.offer-list');
const originalOfferOrder = offerList ? [...offerList.children] : [];
const maldivesOffer = document.querySelector('#maldives-offer');
const maldivesDeadline = maldivesOffer?.querySelector('.offer-deadline');
const destinationHeader = destinationModal.querySelector('.destination-header');
const calendarView = destinationModal.querySelector('.calendar-view');
const calendarMonths = destinationModal.querySelector('.calendar-months');
const calendarTabs = [...destinationModal.querySelectorAll('.calendar-date-tabs [data-date-kind]')];
const calendarFooter = destinationModal.querySelector('.calendar-footer');
const calendarSelectionSummary = destinationModal.querySelector('.calendar-selection-summary');
const calendarFind = destinationModal.querySelector('.calendar-find');
const calendarPassengerLabel = destinationModal.querySelector('.calendar-passenger-label');
const calendarPassengerCount = destinationModal.querySelector('.calendar-passenger-count');
const showCalendarPrices = !document.querySelector('#promo-search-form');
let selectedDateKind = null;
let activeDateKind = null;
let rangeStart = null;
let rangeEnd = null;
let lastCalendarDayClick = null;
let closeTimer;

const calendarData = [
  {name:'Декабрь', monthIndex:11, offset:1, days:31},
  {name:'Январь', monthIndex:0, year:2027, offset:4, days:31},
  {name:'Февраль', monthIndex:1, year:2027, offset:0, days:28}
];
const calendarYear = 2026;
const priceFormatter = new Intl.NumberFormat('ru-RU');

function updateCalendarRange() {
  calendarMonths.querySelectorAll('.calendar-day').forEach(day => {
    day.classList.remove('s-start','s-end','s-only','between');
    const value = Number(day.dataset.dayKey);
    if (value === rangeStart && value === rangeEnd) day.classList.add('s-only');
    else if (value === rangeStart) day.classList.add('s-start');
    else if (value === rangeEnd) day.classList.add('s-end');
    else if (rangeEnd !== null && value > rangeStart && value < rangeEnd) day.classList.add('between');
  });
  calendarTabs[0].textContent = rangeStart === null ? 'Туда' : document.querySelector(`.calendar-day[data-day-key="${rangeStart}"]`)?.dataset.date || 'Туда';
  calendarTabs[1].textContent = rangeEnd === null || rangeEnd === rangeStart ? 'Обратно' : document.querySelector(`.calendar-day[data-day-key="${rangeEnd}"]`)?.dataset.date || 'Обратно';
  calendarTabs.forEach((tab, index) => {
    const filled = index === 0 ? rangeStart !== null : rangeEnd !== null && rangeEnd !== rangeStart;
    tab.parentElement.classList.toggle('has-date', filled);
    tab.parentElement.querySelector('.calendar-tab-clear').hidden = !filled;
  });
  const startDay = rangeStart === null ? null : calendarMonths.querySelector(`.calendar-day[data-day-key="${rangeStart}"]`);
  const endDay = rangeEnd === null ? null : calendarMonths.querySelector(`.calendar-day[data-day-key="${rangeEnd}"]`);
  const hasSelection = Boolean(startDay);
  calendarFooter.classList.toggle('has-selection', hasSelection);
  calendarSelectionSummary.hidden = !hasSelection;
  calendarFind.hidden = !hasSelection;
  calendarPassengerLabel.hidden = hasSelection;
  calendarPassengerCount.hidden = !hasSelection;
  if (startDay) {
    const start = new Date(rangeStart);
    const end = endDay && rangeEnd !== rangeStart ? new Date(rangeEnd) : null;
    const shortMonths = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
    const dates = end ? (start.getMonth() === end.getMonth()
      ? `${start.getDate()}–${end.getDate()} ${shortMonths[end.getMonth()]}`
      : `${start.getDate()} ${shortMonths[start.getMonth()]} — ${end.getDate()} ${shortMonths[end.getMonth()]}`)
      : `${start.getDate()} ${shortMonths[start.getMonth()]}`;
    const total = Number(startDay.dataset.price) + (end ? Number(endDay.dataset.price) : 0);
    calendarSelectionSummary.textContent = showCalendarPrices
      ? `${dates} от ${priceFormatter.format(total)} ₽ за 1 пассажира`
      : dates;
  }
  window.offerSelectedDates = startDay ? {
    departure:new Date(rangeStart).toLocaleDateString('sv-SE'),
    returnDate:endDay && rangeEnd !== rangeStart ? new Date(rangeEnd).toLocaleDateString('sv-SE') : ''
  } : null;
}

function renderCalendar() {
  if (calendarMonths.childElementCount) return;
  calendarData.forEach(month => {
    const section = document.createElement('section');
    section.className = 'calendar-month';
    const heading = document.createElement('h2');
    heading.textContent = month.name;
    const grid = document.createElement('div');
    grid.className = 'calendar-days';
    for (let i = 0; i < month.offset; i++) grid.append(document.createElement('span'));
    for (let day = 1; day <= month.days; day++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'calendar-day';
      button.dataset.date = new Intl.DateTimeFormat('ru', {day:'numeric',month:'long'}).format(new Date(month.year || calendarYear,month.monthIndex,day));
      button.dataset.dayKey = String(new Date(month.year || calendarYear,month.monthIndex,day).getTime());
      if (month.monthIndex === 11 && day === 14) button.classList.add('today');
      if ((month.offset + day - 1) % 7 > 4) button.classList.add('weekend');
      const date = document.createElement('span');
      date.textContent = day;
      button.append(date);
      if (showCalendarPrices) {
        const {amount, discounted} = calendarPrice(month.monthIndex, day);
        button.dataset.price = String(amount);
        const price = document.createElement('span');
        price.className = `calendar-price${discounted ? ' low' : ''}`;
        price.textContent = priceFormatter.format(amount);
        button.append(price);
      }
      grid.append(button);
    }
    section.append(heading, grid);
    calendarMonths.append(section);
  });
}

function showCalendar() {
  destinationQuery.blur();
  destinationHeader.hidden = true;
  destinationContent.hidden = true;
  destinationResults.hidden = true;
  calendarView.hidden = false;
  selectedDateKind = null;
  activeDateKind = null;
  rangeStart = null;
  rangeEnd = null;
  lastCalendarDayClick = null;
  calendarTabs.forEach(tab => tab.classList.toggle('is-active', tab.dataset.dateKind === activeDateKind));
  renderCalendar();
  updateCalendarRange();
  calendarMonths.scrollTop = 0;
}

function filterDestinations() {
  const query = destinationQuery.value.trim().toLocaleLowerCase('ru');
  destinationContent.hidden = Boolean(query);
  destinationResults.hidden = !query;
  destinationSearchClear.hidden = !query;
  destinationResultsList.replaceChildren();
  if (!query) return;
  const matches = query === 'м' ? searchCities.slice(0, 6) : searchCities.filter(([city, code]) => `${city} ${code}`.toLocaleLowerCase('ru').includes(query));
  matches.forEach(([city, code]) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'destination-option';
    option.dataset.city = city;
    const name = document.createElement('span');
    name.textContent = city;
    const abbreviation = document.createElement('span');
    abbreviation.className = 'destination-code';
    abbreviation.textContent = code;
    option.append(name, abbreviation);
    destinationResultsList.append(option);
  });
}

function openDestination() {
  if (destinationModal.open) return;
  clearTimeout(closeTimer);
  destinationField.blur();
  destinationQuery.value = '';
  calendarView.hidden = true;
  destinationHeader.hidden = false;
  filterDestinations();
  destinationModal.showModal();
  destinationQuery.focus({ preventScroll: true });
  try { navigator.virtualKeyboard?.show?.(); } catch { /* The browser controls its keyboard. */ }
  requestAnimationFrame(() => destinationModal.classList.add('is-open'));
}

function closeDestination() {
  destinationQuery.blur();
  destinationModal.classList.remove('is-open');
  closeTimer = setTimeout(() => {
    if (destinationModal.open) destinationModal.close();
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
}

destinationField.addEventListener('click', openDestination);
destinationField.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openDestination();
  }
});
destinationModal.querySelectorAll('[data-close-destination]').forEach(button => button.addEventListener('click', closeDestination));
destinationModal.addEventListener('cancel', event => { event.preventDefault(); closeDestination(); });
destinationQuery.addEventListener('input', filterDestinations);
destinationSearchClear.addEventListener('click', event => { event.preventDefault(); destinationQuery.value = ''; filterDestinations(); destinationQuery.focus(); });
destinationModal.querySelector('.calendar-back').addEventListener('click', () => {
  calendarView.hidden = true;
  destinationHeader.hidden = false;
  filterDestinations();
  destinationQuery.focus();
});
calendarTabs.forEach(tab => tab.addEventListener('click', () => {
  selectedDateKind = tab.dataset.dateKind;
  activeDateKind = selectedDateKind;
  lastCalendarDayClick = null;
  calendarTabs.forEach(item => item.classList.toggle('is-active', item === tab));
}));
destinationModal.querySelectorAll('.calendar-tab-clear').forEach((button, index) => button.addEventListener('click', () => {
  lastCalendarDayClick = null;
  activeDateKind = null;
  if (index === 0) { rangeStart = null; rangeEnd = null; selectedDateKind = 'outbound'; }
  else { rangeEnd = null; selectedDateKind = 'return'; }
  calendarTabs.forEach(tab => tab.classList.toggle('is-active', tab.dataset.dateKind === activeDateKind));
  updateCalendarRange();
}));
calendarFind.addEventListener('click', () => {
  destinationModal.classList.remove('is-open');
  destinationModal.close();
  (window.openOfferResults || window.openPromotionResults)(window.offerSelectedDates || {});
});
calendarMonths.addEventListener('click', event => {
  const day = event.target.closest('.calendar-day:not(:disabled)');
  if (!day) return;
  const value = Number(day.dataset.dayKey);
  const previousKind = selectedDateKind;
  if (value === rangeStart && rangeEnd === rangeStart) {
    rangeEnd = null;
    selectedDateKind = 'return';
  } else if (value === rangeStart && rangeEnd === null) {
    rangeEnd = value;
    selectedDateKind = 'outbound';
  } else if (selectedDateKind === 'return' && value === rangeEnd) {
    if (lastCalendarDayClick === value) {
      rangeStart = value;
      selectedDateKind = 'outbound';
    }
  } else if (selectedDateKind !== 'return' || rangeStart === null) {
    rangeStart = value;
    if (rangeEnd !== null && rangeEnd < value) rangeEnd = null;
    selectedDateKind = 'return';
  } else {
    if (value < rangeStart) {
      rangeStart = value;
      rangeEnd = null;
    } else rangeEnd = value;
  }
  if (selectedDateKind !== previousKind) activeDateKind = null;
  lastCalendarDayClick = value;
  calendarTabs.forEach(tab => tab.classList.toggle('is-active', tab.dataset.dateKind === activeDateKind));
  updateCalendarRange();
});
destinationModal.addEventListener('click', event => {
  const option = event.target.closest('.destination-option');
  if (!option) return;
  destinationField.value = option.dataset.city;
  destinationField.dispatchEvent(new Event('input', { bubbles: true }));
  if (maldivesOffer && option.dataset.city === 'Мале Мальдивы') {
    offerList.prepend(maldivesOffer);
    maldivesDeadline.textContent = 'До 20 февраля 2027 г.';
  } else if (maldivesOffer) {
    originalOfferOrder.forEach(card => offerList.append(card));
    maldivesDeadline.textContent = 'До 20 февраля 2027 г.';
  }
  showCalendar();
});

