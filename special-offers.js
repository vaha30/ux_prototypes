const slides = [...document.querySelectorAll('.banner-slide')];
const dots = [...document.querySelectorAll('.carousel-dots button')];
const dotIndicator = document.querySelector('.carousel-dot-indicator');
let currentSlide = 0;
let carouselTimer;

function moveDot(index) {
  const targetLeft = -2 + index * 20;
  const currentStyle = getComputedStyle(dotIndicator);
  const startLeft = parseFloat(currentStyle.left);
  const startWidth = parseFloat(currentStyle.width);
  dotIndicator.getAnimations().forEach(animation => animation.cancel());
  dotIndicator.style.left = `${targetLeft}px`;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(startLeft - targetLeft) < 1) return;
  const leftEdge = Math.min(startLeft, targetLeft);
  const rightEdge = Math.max(startLeft + startWidth, targetLeft + 20);
  dotIndicator.animate([
    { left: `${startLeft}px`, width: `${startWidth}px`, offset: 0 },
    { left: `${leftEdge}px`, width: `${rightEdge - leftEdge}px`, offset: 0.52 },
    { left: `${targetLeft}px`, width: '20px', offset: 1 }
  ], { duration: 480, easing: 'cubic-bezier(.22,.8,.2,1)' });
}

function showSlide(index) {
  currentSlide = (index + slides.length) % slides.length;
  moveDot(currentSlide);
  slides.forEach((slide, i) => {
    const active = i === currentSlide;
    slide.classList.toggle('is-active', active);
    slide.setAttribute('aria-hidden', String(!active));
    slide.querySelectorAll('button').forEach(button => { button.tabIndex = active ? 0 : -1; });
    dots[i].classList.toggle('is-active', active);
    if (active) dots[i].setAttribute('aria-current', 'true');
    else dots[i].removeAttribute('aria-current');
  });
}

function restartCarousel() {
  clearInterval(carouselTimer);
  carouselTimer = setInterval(() => showSlide(currentSlide + 1), 6000);
}

dots.forEach((dot, i) => dot.addEventListener('click', () => { showSlide(i); restartCarousel(); }));
let lastSwipeAt = 0;
document.querySelector('.banner-carousel').addEventListener('click', event => {
  if (event.target.closest('button') || Date.now() - lastSwipeAt < 500) return;
  const bounds = event.currentTarget.getBoundingClientRect();
  showSlide(currentSlide + (event.clientX - bounds.left < bounds.width / 2 ? -1 : 1));
  restartCarousel();
});
document.querySelector('.banner-carousel').addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showSlide(currentSlide + (event.key === 'ArrowRight' ? 1 : -1));
    restartCarousel();
  }
});
let touchStartX;
document.querySelector('.banner-carousel').addEventListener('touchstart', event => { touchStartX = event.changedTouches[0].screenX; }, { passive: true });
document.querySelector('.banner-carousel').addEventListener('touchend', event => {
  if (touchStartX == null) return;
  const delta = event.changedTouches[0].screenX - touchStartX;
  if (Math.abs(delta) > 35) { lastSwipeAt = Date.now(); showSlide(currentSlide + (delta < 0 ? 1 : -1)); restartCarousel(); }
  touchStartX = undefined;
}, { passive: true });
showSlide(0);
restartCarousel();

const from = document.querySelector('[name="from"]');
const to = document.querySelector('[name="to"]');
function syncInputState(input) {
  input.closest('.route-field').dataset.filled = String(Boolean(input.value.trim()));
}
[from, to].forEach(input => {
  syncInputState(input);
  input.addEventListener('input', () => syncInputState(input));
});
document.querySelectorAll('.field-clear').forEach(button => button.addEventListener('click', () => {
  const input = button.closest('.route-field').querySelector('input');
  input.value = '';
  syncInputState(input);
  input.focus();
}));
document.querySelector('.swap-route').addEventListener('click', () => {
  [from.value, to.value] = [to.value, from.value];
  syncInputState(from);
  syncInputState(to);
});

document.querySelector('#search-form').addEventListener('submit', event => {
  event.preventDefault();
  openOfferResults(window.offerSelectedDates || {});
});
function openOfferResults({departure, returnDate, from: routeFrom, to: routeTo} = {}) {
  const params = new URLSearchParams({from:routeFrom || from.value.trim() || 'Москва',to:routeTo || to.value.trim() || 'Мале Мальдивы',departure:departure || '2026-12-21'});
  if (returnDate) params.set('return', returnDate);
  showFlightLoading(() => { window.location.href = `flight-results.html?${params}`; }, 1200);
}
window.openOfferResults = openOfferResults;
const openMaldivesOffer = () => openOfferResults({from:'Москва', to:'Мале Мальдивы', departure:'2026-12-15'});
document.querySelectorAll('#maldives-offer .offer-body button, #maldives-banner-buy').forEach(button => button.addEventListener('click', openMaldivesOffer));
document.querySelectorAll('.search-tabs button').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('.search-tabs button').forEach(item => { item.classList.toggle('is-active', item === tab); item.setAttribute('aria-selected', String(item === tab)); });
}));
