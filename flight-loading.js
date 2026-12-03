const flightLoading = document.createElement('div');
flightLoading.className = 'flight-loading';
flightLoading.hidden = true;
flightLoading.setAttribute('role', 'status');
flightLoading.setAttribute('aria-live', 'polite');
flightLoading.innerHTML = '<div class="flight-loading-header"><img src="assets/special-offers/60cca.svg" alt="Аэрофлот"></div><div class="flight-loading-content"><img class="flight-loading-plane" src="assets/special-offers/loading-plane.svg" alt=""><div><h2>Подбираем рейсы</h2><p>Пожалуйста, подождите.</p></div></div>';
document.body.append(flightLoading);

let flightLoadingActive = false;
function showFlightLoading(action, duration = 800) {
  if (flightLoadingActive) return;
  flightLoadingActive = true;
  flightLoading.hidden = false;
  setTimeout(() => {
    try { action(); }
    finally {
      flightLoading.hidden = true;
      flightLoadingActive = false;
    }
  }, duration);
}
