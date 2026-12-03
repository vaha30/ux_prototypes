const menuGroups = [
  {title:'Быстрые действия',items:[['Регистрация на рейс',true],['Управление бронированием',true],['Субсидированные перевозки',false],['Онлайн-табло',false]]},
  {title:'Аэрофлот Бонус',items:[['Все о программе',true]]},
  {title:'Помощь',items:[['Популярные вопросы',false],['Поддержка',true]]},
  {title:'Все разделы',items:[['Акции',true,'promotions.html'],['Сервисы и услуги',true],['Выгодные предложения',true,'special-offers.html'],['Информация',true],['Бизнесу',true],['Компания',true],['Партнерам',true]]}
];
const menuAsset = name => `assets/special-offers/${name}`;
function menuCell([label, chevron, href]) {
  const icon = chevron ? `<img class="menu-chevron" src="${menuAsset('160a2.svg')}" alt="">` : '';
  return href
    ? `<a class="menu-cell" href="${href}" data-menu-label="${label}"><span>${label}</span>${icon}</a>`
    : `<button class="menu-cell" type="button" data-menu-label="${label}"><span>${label}</span>${icon}</button>`;
}

const menuModal = document.createElement('dialog');
menuModal.className = 'site-menu-modal';
menuModal.setAttribute('aria-label', 'Меню');
menuModal.innerHTML = `
  <header class="menu-header"><div class="menu-logo"><img src="${menuAsset('60cca.svg')}" alt="Аэрофлот" width="232" height="35"></div><button class="menu-close" type="button" aria-label="Закрыть меню"><img src="${menuAsset('db2b9.svg')}" alt=""></button></header>
  <div class="menu-scroll">
    <label class="menu-search"><img src="${menuAsset('2adde.svg')}" alt=""><input type="search" placeholder="Поиск по сайту" aria-label="Поиск по меню"></label>
    ${menuGroups.map(group => `<section class="menu-group"><h2>${group.title}</h2><div class="menu-items">${group.items.map(menuCell).join('')}</div></section>`).join('')}
    <section class="menu-group menu-settings"><h2>Настройки</h2><button class="menu-cell" type="button" data-menu-label="Выбор языка"><span>Выбор языка</span><span class="menu-language"><img src="${menuAsset('78c5d.svg')}" alt="">Русский</span><img class="menu-chevron" src="${menuAsset('160a2.svg')}" alt=""></button></section>
    <p class="menu-empty" hidden>Ничего не найдено</p>
    <div class="menu-divider"></div>
    <div class="menu-bottom"><div class="menu-app-banner"><strong>В приложении<br>ещё удобнее</strong><img src="${menuAsset('11999.png')}" alt=""><button type="button">Скачать</button></div><div class="menu-socials"><button type="button" aria-label="Telegram"><img src="${menuAsset('5996f.svg')}" alt=""></button><button type="button" aria-label="ВКонтакте"><img src="${menuAsset('98785.svg')}" alt=""></button><button type="button" aria-label="Одноклассники"><img src="${menuAsset('8428b.svg')}" alt=""></button><button type="button" aria-label="Дзен"><img src="${menuAsset('b5cd2.svg')}" alt=""></button><button type="button" aria-label="MAX"><img src="${menuAsset('cd72f.svg')}" alt=""></button></div></div>
  </div>`;
document.body.append(menuModal);

let menuCloseTimer;
const menuSearch = menuModal.querySelector('.menu-search input');
function openSiteMenu() {
  clearTimeout(menuCloseTimer);
  if (menuModal.open) return;
  menuSearch.value = '';
  menuSearch.dispatchEvent(new Event('input'));
  menuModal.showModal();
  menuModal.querySelector('.menu-scroll').scrollTop = 0;
  requestAnimationFrame(() => menuModal.classList.add('is-open'));
}
function closeSiteMenu() {
  menuModal.classList.remove('is-open');
  menuCloseTimer = setTimeout(() => {
    if (menuModal.open) menuModal.close();
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
}
document.querySelectorAll('[data-open-menu]').forEach(button => button.addEventListener('click', openSiteMenu));
menuModal.querySelector('.menu-close').addEventListener('click', closeSiteMenu);
menuModal.addEventListener('cancel', event => { event.preventDefault(); closeSiteMenu(); });
menuModal.addEventListener('click', event => { if (event.target === menuModal) closeSiteMenu(); });
menuSearch.addEventListener('input', () => {
  const query = menuSearch.value.trim().toLocaleLowerCase('ru');
  let matches = 0;
  menuModal.querySelectorAll('.menu-group').forEach(group => {
    let visible = 0;
    group.querySelectorAll('.menu-cell').forEach(cell => {
      cell.hidden = !cell.dataset.menuLabel.toLocaleLowerCase('ru').includes(query);
      if (!cell.hidden) visible++;
    });
    group.hidden = visible === 0;
    matches += visible;
  });
  menuModal.querySelector('.menu-empty').hidden = matches > 0;
  menuModal.querySelector('.menu-divider').hidden = Boolean(query);
  menuModal.querySelector('.menu-bottom').hidden = Boolean(query);
});
