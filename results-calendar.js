const resultsCalendar = document.querySelector('#results-calendar-modal');
const resultsDateTrigger = document.querySelector('.results-date-trigger');
const resultsCalendarMonths = resultsCalendar.querySelector('.calendar-months');
const resultsCalendarTabs = [...resultsCalendar.querySelectorAll('.calendar-date-tabs [data-date-kind]')];
const resultsCalendarSummary = resultsCalendar.querySelector('.calendar-selection-summary');
const resultsCalendarFind = resultsCalendar.querySelector('.calendar-find');
const resultsCalendarPriceFormat = new Intl.NumberFormat('ru-RU');
let resultsCalendarStart = '';
let resultsCalendarEnd = '';
let resultsCalendarKind = null;
let resultsCalendarActiveKind = null;
let resultsCalendarLastDayClick = null;
let resultsCalendarEdited = false;
let resultsCalendarLastMonth = new Date(2026, 11, 1, 12);
let resultsCalendarCloseTimer;

function resultsCalendarDate(key) { return new Date(`${key}T12:00:00`); }
function resultsCalendarKey(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
function resultsCalendarLabel(key) {
  return new Intl.DateTimeFormat('ru-RU', {day:'numeric',month:'long'}).format(resultsCalendarDate(key));
}

function appendResultsCalendarMonth() {
  const month = new Date(resultsCalendarLastMonth);
  const section = document.createElement('section');
  section.className = 'calendar-month';
  const heading = document.createElement('h2');
  heading.textContent = new Intl.DateTimeFormat('ru-RU', {month:'long',year:'numeric'}).format(month);
  const grid = document.createElement('div');
  grid.className = 'calendar-days';
  const offset = (month.getDay() + 6) % 7;
  for (let index = 0; index < offset; index++) grid.append(document.createElement('span'));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  for (let dayNumber = 1; dayNumber <= days; dayNumber++) {
    const date = new Date(month.getFullYear(), month.getMonth(), dayNumber, 12);
    const key = resultsCalendarKey(date);
    const day = document.createElement('button');
    day.type = 'button';
    day.className = 'calendar-day';
    day.dataset.date = key;
    if (key === '2026-12-14') day.classList.add('today');
    if (date.getDay() === 0 || date.getDay() === 6) day.classList.add('weekend');
    const number = document.createElement('span');
    number.textContent = dayNumber;
    const {amount, discounted} = calendarPrice(date.getMonth(), dayNumber);
    const price = document.createElement('span');
    price.className = `calendar-price${discounted ? ' low' : ''}`;
    price.textContent = resultsCalendarPriceFormat.format(amount);
    day.dataset.price = String(amount);
    day.append(number, price);
    grid.append(day);
  }
  section.append(heading, grid);
  resultsCalendarMonths.append(section);
  resultsCalendarLastMonth.setMonth(resultsCalendarLastMonth.getMonth() + 1);
}

function updateResultsCalendar() {
  resultsCalendarMonths.querySelectorAll('.calendar-day').forEach(day => {
    const key = day.dataset.date;
    day.classList.remove('s-start','s-end','s-only','between');
    if (key === resultsCalendarStart && key === resultsCalendarEnd) day.classList.add('s-only');
    else if (key === resultsCalendarStart) day.classList.add('s-start');
    else if (key === resultsCalendarEnd) day.classList.add('s-end');
    else if (resultsCalendarEnd && key > resultsCalendarStart && key < resultsCalendarEnd) day.classList.add('between');
  });
  resultsCalendarTabs[0].textContent = resultsCalendarStart ? resultsCalendarLabel(resultsCalendarStart) : 'Туда';
  resultsCalendarTabs[1].textContent = resultsCalendarEnd && resultsCalendarEnd !== resultsCalendarStart ? resultsCalendarLabel(resultsCalendarEnd) : 'Обратно';
  resultsCalendarTabs.forEach((tab, index) => {
    const filled = index === 0 ? Boolean(resultsCalendarStart) : Boolean(resultsCalendarEnd && resultsCalendarEnd !== resultsCalendarStart);
    tab.parentElement.classList.toggle('has-date', filled);
    tab.parentElement.querySelector('.calendar-tab-clear').hidden = !filled;
  });
  resultsCalendarTabs.forEach(tab => tab.classList.toggle('is-active', tab.dataset.dateKind === resultsCalendarActiveKind));
  if (!resultsCalendarStart) {
    resultsCalendarSummary.hidden = true;
    resultsCalendarFind.hidden = true;
    return;
  }
  resultsCalendarSummary.hidden = false;
  resultsCalendarFind.hidden = false;
  const start = resultsCalendarDate(resultsCalendarStart);
  const end = resultsCalendarEnd && resultsCalendarEnd !== resultsCalendarStart ? resultsCalendarDate(resultsCalendarEnd) : null;
  const shortMonths = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
  const dates = end ? (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
    ? `${start.getDate()}–${end.getDate()} ${shortMonths[end.getMonth()]}`
    : `${start.getDate()} ${shortMonths[start.getMonth()]} — ${end.getDate()} ${shortMonths[end.getMonth()]}`)
    : `${start.getDate()} ${shortMonths[start.getMonth()]}`;
  const startPrice = calendarPrice(start.getMonth(), start.getDate()).amount;
  const endPrice = end ? calendarPrice(end.getMonth(), end.getDate()).amount : 0;
  resultsCalendarSummary.textContent = `${dates} от ${resultsCalendarPriceFormat.format(startPrice + endPrice)} ₽ за 1 пассажира`;
}

function openResultsCalendar() {
  clearTimeout(resultsCalendarCloseTimer);
  const current = new URLSearchParams(location.search);
  resultsCalendarStart = current.get('departure') || '2026-12-21';
  resultsCalendarEnd = current.get('return') || '';
  resultsCalendarKind = 'outbound';
  resultsCalendarActiveKind = null;
  resultsCalendarLastDayClick = null;
  resultsCalendarEdited = false;
  resultsCalendarMonths.replaceChildren();
  resultsCalendarLastMonth = new Date(2026, 11, 1, 12);
  const latest = resultsCalendarDate(resultsCalendarEnd || resultsCalendarStart);
  const lastInitialMonth = new Date(Math.max(new Date(2027, 1, 1, 12), new Date(latest.getFullYear(), latest.getMonth() + 3, 1, 12)));
  while (resultsCalendarLastMonth <= lastInitialMonth) appendResultsCalendarMonth();
  updateResultsCalendar();
  resultsCalendar.showModal();
  resultsDateTrigger.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => {
    resultsCalendar.classList.add('is-open');
    const selected = resultsCalendarMonths.querySelector(`.calendar-day[data-date="${resultsCalendarStart}"]`);
    if (selected && selected.closest('.calendar-month') !== resultsCalendarMonths.firstElementChild) {
      resultsCalendarMonths.scrollTop = selected.closest('.calendar-month').offsetTop - resultsCalendarMonths.offsetTop;
    } else resultsCalendarMonths.scrollTop = 0;
  });
}

function closeResultsCalendar() {
  resultsCalendar.classList.remove('is-open');
  resultsDateTrigger.setAttribute('aria-expanded', 'false');
  resultsCalendarCloseTimer = setTimeout(() => {
    if (resultsCalendar.open) resultsCalendar.close();
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
}

resultsDateTrigger.addEventListener('click', openResultsCalendar);
resultsCalendar.querySelectorAll('.calendar-close,.calendar-back').forEach(button => button.addEventListener('click', closeResultsCalendar));
resultsCalendar.addEventListener('cancel', event => { event.preventDefault(); closeResultsCalendar(); });
resultsCalendar.addEventListener('click', event => { if (event.target === resultsCalendar) closeResultsCalendar(); });
resultsCalendarMonths.addEventListener('scroll', () => {
  if (resultsCalendarMonths.scrollHeight - resultsCalendarMonths.scrollTop - resultsCalendarMonths.clientHeight < resultsCalendarMonths.clientHeight) {
    for (let index = 0; index < 6; index++) appendResultsCalendarMonth();
    updateResultsCalendar();
  }
});
resultsCalendarTabs.forEach(tab => tab.addEventListener('click', () => {
  resultsCalendarKind = tab.dataset.dateKind;
  resultsCalendarActiveKind = resultsCalendarKind;
  resultsCalendarLastDayClick = null;
  resultsCalendarEdited = true;
  updateResultsCalendar();
}));
resultsCalendar.querySelectorAll('.calendar-tab-clear').forEach((button, index) => button.addEventListener('click', () => {
  resultsCalendarLastDayClick = null;
  resultsCalendarActiveKind = null;
  if (index === 0) { resultsCalendarStart = ''; resultsCalendarEnd = ''; resultsCalendarKind = 'outbound'; }
  else { resultsCalendarEnd = ''; resultsCalendarKind = 'return'; }
  resultsCalendarEdited = true;
  updateResultsCalendar();
}));
resultsCalendarMonths.addEventListener('click', event => {
  const day = event.target.closest('.calendar-day:not(:disabled)');
  if (!day) return;
  const key = day.dataset.date;
  const previousKind = resultsCalendarKind;
  const editingReturn = resultsCalendarKind === 'return';
  if (key === resultsCalendarStart && resultsCalendarEnd === resultsCalendarStart) {
    resultsCalendarEnd = '';
    resultsCalendarKind = 'return';
  } else if (key === resultsCalendarStart && !resultsCalendarEnd) {
    if (editingReturn) {
      resultsCalendarEnd = key;
      resultsCalendarKind = 'outbound';
    } else resultsCalendarKind = 'return';
  } else if (resultsCalendarKind === 'return' && key === resultsCalendarEnd) {
    if (resultsCalendarLastDayClick === key) {
      resultsCalendarStart = key;
      resultsCalendarKind = 'outbound';
    }
  } else if (!editingReturn || !resultsCalendarStart) {
    resultsCalendarStart = key;
    if (resultsCalendarEnd && resultsCalendarEnd < key) resultsCalendarEnd = '';
    resultsCalendarKind = 'return';
  } else {
    if (key < resultsCalendarStart) {
      resultsCalendarStart = key;
      resultsCalendarEnd = '';
    } else resultsCalendarEnd = key;
    resultsCalendarKind = 'return';
  }
  if (resultsCalendarKind !== previousKind) resultsCalendarActiveKind = null;
  resultsCalendarLastDayClick = key;
  resultsCalendarEdited = true;
  updateResultsCalendar();
});
resultsCalendarFind.addEventListener('click', () => {
  if (!resultsCalendarStart) return;
  const current = new URLSearchParams(location.search);
  const search = new URLSearchParams({
    from:current.get('from') || 'Москва',
    to:current.get('to') || 'Мале Мальдивы',
    departure:resultsCalendarStart
  });
  if (resultsCalendarEnd && resultsCalendarEnd !== resultsCalendarStart) search.set('return', resultsCalendarEnd);
  resultsCalendar.classList.remove('is-open');
  resultsDateTrigger.setAttribute('aria-expanded', 'false');
  resultsCalendar.close();
  showFlightLoading(() => { location.href = `flight-results.html?${search}`; }, 1200);
});
