const menu = [
  { id: 'carne', name: 'Pastel de Carne', group: 'Pastéis', price: 990, description: 'Carne temperada e massa dourada.' },
  { id: 'frango', name: 'Pastel de Frango', group: 'Pastéis', price: 990, description: 'Frango cremoso com catupiry.' },
  { id: 'queijo', name: 'Pastel de Queijo', group: 'Pastéis', price: 890, description: 'Queijo derretido a cada mordida.' },
  { id: 'coxinha', name: 'Coxinha de Frango', group: 'Salgados', price: 790, description: 'Tradicional, bem recheada.' },
  { id: 'empada', name: 'Empada de Frango', group: 'Salgados', price: 750, description: 'Massa amanteigada que desmancha.' },
  { id: 'torta', name: 'Torta Salgada', group: 'Salgados', price: 1090, description: 'Fatia dourada, recheio da casa.' },
  { id: 'bolo', name: 'Bolo de Chocolate', group: 'Bolos', price: 890, description: 'Massa fofinha e cobertura cremosa.' },
  { id: 'brigadeiro', name: 'Brigadeiro', group: 'Doces', price: 490, description: 'Chocolate e granulado, do jeito clássico.' },
  { id: 'cola', name: 'Refrigerante 2 L', group: 'Bebidas', price: 1290, description: 'Para dividir à mesa.' },
];
const combo = { id: 'combo', name: 'Combo da Casa', group: 'Combos', price: 2490, description: 'Pastel, coxinha de frango e refrigerante em lata.' };
const products = new Map([...menu, combo].map(product => [product.id, product]));
const groups = ['Todos', 'Pastéis', 'Salgados', 'Bolos', 'Doces', 'Bebidas'];
const fillings = ['Carne', 'Frango', 'Queijo'];
const drinks = ['Cola', 'Guaraná', 'Laranja'];
const extras = new Map([['Queijo extra', 250], ['Catupiry', 200]]);
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const $ = selector => document.querySelector(selector);
const productDialog = $('#product-dialog');
const cartDialog = $('#cart-dialog');
const noMotion = matchMedia('(prefers-reduced-motion: reduce)');
const icon = name => `<svg aria-hidden="true"><use href="#${name}"></use></svg>`;
const currency = cents => money.format(cents / 100);
const photo = id => `assets/${id}.webp`;
const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The current session still works if storage is unavailable.
  }
}

const readFavorites = read('bela.favorites', []);
const favorites = new Set(Array.isArray(readFavorites) ? readFavorites.filter(id => products.has(id)) : []);
const savedCart = read('bela.cart', []);
let cart = Array.isArray(savedCart) ? savedCart.filter(row => row && products.has(row.id) && Number.isInteger(row.qty) && row.qty > 0)
  .map(({ id, qty, filling, drink, addons }) => ({
    id, qty: clamp(qty, 1, 50), filling: fillings.includes(filling) ? filling : '',
    drink: drinks.includes(drink) ? drink : '', addons: Array.isArray(addons) ? [...new Set(addons.filter(name => extras.has(name)))] : [],
  })) : [];
let group = 'Todos';
let favoritesOnly = false;
let toastTimer;
let lastTrigger;
const keyOf = row => JSON.stringify([row.id, row.filling, row.drink, row.addons]);
const linePrice = row => products.get(row.id).price + row.addons.reduce((sum, name) => sum + extras.get(name), 0);
const detail = row => [row.filling, row.drink, ...row.addons].filter(Boolean).join(' · ');

function announce(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2550);
}

function updateCount() {
  $('#cart-count').textContent = cart.reduce((sum, row) => sum + row.qty, 0);
  write('bela.cart', cart);
}

function selectGroup(next) {
  group = next;
  if (document.startViewTransition && !noMotion.matches && innerWidth > 650) {
    document.startViewTransition(renderMenu);
  } else {
    renderMenu();
  }
}

function renderMenu() {
  const term = normalize($('#search').value);
  const matches = menu.filter(product => (group === 'Todos' || group === product.group)
    && (!favoritesOnly || favorites.has(product.id))
    && normalize(`${product.name} ${product.description} ${product.group}`).includes(term));

  $('#filters').innerHTML = groups.map(name =>
    `<button type="button" data-group="${name}" aria-pressed="${name === group}">${name}</button>`).join('');
  $('#only-favorites').setAttribute('aria-pressed', favoritesOnly);
  $('#empty-results').hidden = matches.length !== 0;
  $('#products').innerHTML = matches.map(p => `<article class="product">
    <button type="button" class="heart" data-favorite="${p.id}" aria-pressed="${favorites.has(p.id)}" aria-label="Favoritar ${p.name}">${icon('heart')}</button>
    <button type="button" class="product-img" data-product="${p.id}" aria-label="Ver ${p.name}"><img src="${photo(p.id)}" alt="" loading="lazy" width="400" height="310"></button>
    <h3>${p.name}</h3><p>${p.description}</p>
    <div class="product-bottom"><strong>${currency(p.price)}</strong><button type="button" data-product="${p.id}" aria-label="Adicionar ${p.name}">Adicionar</button></div>
  </article>`).join('');
  if (!noMotion.matches) {
    [...$('#products').children].forEach((card, index) => card.animate([
      { transform: 'translateY(10px) scale(.985)', opacity: .5 },
      { transform: 'none', opacity: 1 },
    ], { duration: 240, delay: index * 25, easing: 'ease-out', fill: 'backwards' }));
  }
}

function showProduct(id, trigger) {
  const p = products.get(id);
  if (!p || productDialog.open) return;
  lastTrigger = trigger;
  const isCombo = id === 'combo';
  const allowsExtras = isCombo || p.group === 'Pastéis';
  productDialog.innerHTML = `<form class="dialog-inner" id="product-form">
    <button type="button" class="close" aria-label="Fechar produto">×</button>
    <div class="modal-head"><img src="${photo(id)}" alt=""><div><h2 id="product-name">${p.name}</h2><p>${p.description}</p></div></div>
    ${isCombo ? `<fieldset class="options"><legend>Monte seu combo</legend>
      <label>Recheio<select name="filling">${fillings.map(v => `<option>${v}</option>`).join('')}</select></label>
      <label>Refrigerante<select name="drink">${drinks.map(v => `<option>${v}</option>`).join('')}</select></label>
      </fieldset>` : p.group === 'Bebidas' ? `<fieldset class="options"><legend>Escolha o sabor</legend>
      <select name="drink" aria-label="Sabor">${drinks.map(v => `<option>${v}</option>`).join('')}</select></fieldset>` : ''}
    ${allowsExtras ? `<fieldset class="options"><legend>Adicionais</legend>${[...extras].map(([name, price]) =>
      `<label><span><input type="checkbox" name="addon" value="${name}"> ${name}</span><span>+${currency(price)}</span></label>`).join('')}</fieldset>` : ''}
    <div class="modal-actions"><div class="qty"><button type="button" data-qty="-1" aria-label="Diminuir quantidade">−</button><output id="modal-qty">1</output><button type="button" data-qty="1" aria-label="Aumentar quantidade">+</button></div>
    <button class="button wine" type="submit">Adicionar <b id="modal-total">${currency(p.price)}</b></button></div>
  </form>`;
  const form = $('#product-form');
  let qty = 1;
  const readRow = () => {
    const values = new FormData(form);
    return { id, qty, filling: values.get('filling') ?? '', drink: values.get('drink') ?? '', addons: values.getAll('addon') };
  };
  const update = () => {
    $('#modal-qty').value = qty;
    $('#modal-total').textContent = currency(qty * linePrice(readRow()));
  };
  form.addEventListener('click', event => {
    const control = event.target.closest('[data-qty]');
    if (control) {
      qty = clamp(qty + Number(control.dataset.qty), 1, 50);
      update();
    }
    if (event.target.closest('.close')) productDialog.close();
  });
  form.addEventListener('change', update);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const row = readRow();
    const existing = cart.find(item => keyOf(item) === keyOf(row));
    if (existing) existing.qty = clamp(existing.qty + qty, 1, 50);
    else cart.push(row);
    const from = form.querySelector('img').getBoundingClientRect();
    productDialog.close();
    updateCount();
    fly(id, from);
    announce(`${p.name} na sacola.`);
  });
  productDialog.showModal();
}

function fly(id, from) {
  if (noMotion.matches || !Element.prototype.animate) return;
  const to = $('#cart-open').getBoundingClientRect();
  const image = document.createElement('img');
  image.src = photo(id);
  image.alt = '';
  image.className = 'fly';
  Object.assign(image.style, {
    left: `${from.left}px`, top: `${from.top}px`, width: '68px', height: '68px',
  });
  document.body.append(image);
  image.animate([
    { transform: 'scale(1)', opacity: 1 },
    { transform: `translate(${to.left - from.left + 20}px,${to.top - from.top}px) scale(.2)`, opacity: .2 },
  ], { duration: 490, easing: 'cubic-bezier(.27,.9,.4,1)' }).finished.finally(() => image.remove());
}

function orderText() {
  const lines = cart.map(row => `${row.qty} × ${products.get(row.id).name}${detail(row) ? ` (${detail(row)})` : ''} — ${currency(row.qty * linePrice(row))}`);
  return ['Pedido · Bela Massa', ...lines, '', `Total: ${currency(cart.reduce((sum, row) => sum + row.qty * linePrice(row), 0))}`].join('\n');
}

function renderCart(summary = false) {
  const total = cart.reduce((sum, row) => sum + linePrice(row) * row.qty, 0);
  $('#cart-content').innerHTML = `<div class="dialog-inner">
    <button type="button" class="close" aria-label="Fechar sacola">×</button><h2 id="cart-title">${summary ? 'Seu resumo está pronto' : 'Sua sacola'}</h2>
    ${summary ? `<p>Copie ou baixe o resumo para combinar a retirada com a pastelaria.</p><pre class="order-summary"></pre>
      <div class="modal-actions"><button class="button wine" data-action="copy">Copiar resumo</button><button class="button gold" data-action="download">Baixar</button></div><p><button class="remove" data-action="back">Voltar à sacola</button></p>`
      : !cart.length ? '<p>Sua sacola ainda está vazia.</p><button class="button wine" data-action="continue">Voltar ao cardápio</button>'
      : `<div>${cart.map((row, i) => `<div class="cart-line">
         <img src="${photo(row.id)}" alt=""><div><b>${products.get(row.id).name}</b><small>${detail(row)}</small>
         <div class="qty"><button data-row="${i}" data-change="-1" aria-label="Diminuir quantidade">−</button><span>${row.qty}</span><button data-row="${i}" data-change="1" aria-label="Aumentar quantidade">+</button></div>
         <button class="remove" data-row="${i}" data-change="remove">Remover</button></div><b>${currency(row.qty * linePrice(row))}</b></div>`).join('')}</div>
         <div class="cart-total"><span>Total</span><b>${currency(total)}</b></div>
         <button class="button wine" data-action="summary">Preparar pedido</button><p class="order-note">O resumo fica pronto para você compartilhar com a pastelaria.</p>`}
    <p id="drawer-feedback" role="status" class="order-note"></p></div>`;
  if (summary) $('.order-summary').textContent = orderText();
}

function openCart(trigger) {
  lastTrigger = trigger;
  renderCart();
  cartDialog.showModal();
}

async function copyOrder() {
  const feedback = $('#drawer-feedback');
  try {
    await navigator.clipboard.writeText(orderText());
    feedback.textContent = 'Resumo copiado.';
  } catch {
    feedback.textContent = 'Não foi possível copiar automaticamente. Baixe o resumo.';
  }
}

cartDialog.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (event.target === cartDialog || button?.matches('.close')) cartDialog.close();
  if (!button) return;
  if (button.dataset.row !== undefined) {
    const i = Number(button.dataset.row);
    const change = button.dataset.change;
    if (change === 'remove' || cart[i].qty + Number(change) === 0) cart.splice(i, 1);
    else cart[i].qty = clamp(cart[i].qty + Number(change), 1, 50);
    updateCount();
    renderCart();
    const remaining = cartDialog.querySelector(`[data-row="${i}"][data-change="${change}"]`);
    (remaining ?? cartDialog.querySelector('.close'))?.focus();
  }
  switch (button.dataset.action) {
    case 'summary':
      renderCart(true);
      cartDialog.querySelector('[data-action="copy"]').focus();
      break;
    case 'back':
      renderCart();
      cartDialog.querySelector('[data-action="summary"]')?.focus();
      break;
    case 'copy':
      copyOrder();
      break;
    case 'download': {
      const url = URL.createObjectURL(new Blob([orderText()], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pedido-bela-massa.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('#drawer-feedback').textContent = 'Resumo preparado para download.';
      break;
    }
    case 'continue':
      cartDialog.close();
      $('#search').focus();
      break;
  }
});

for (const dialog of [productDialog, cartDialog]) {
  dialog.addEventListener('close', () => {
    if (lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
  });
}
productDialog.addEventListener('click', event => {
  if (event.target === productDialog) productDialog.close();
});
$('#filters').addEventListener('click', event => {
  const target = event.target.closest('[data-group]');
  if (target) selectGroup(target.dataset.group);
});
$('#search').addEventListener('input', renderMenu);
$('#only-favorites').addEventListener('click', () => {
  favoritesOnly = !favoritesOnly;
  renderMenu();
});
$('#products').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const id = button.dataset.favorite;
  if (id) {
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    write('bela.favorites', [...favorites]);
    if (favoritesOnly) renderMenu();
    else button.setAttribute('aria-pressed', favorites.has(id));
    announce(favorites.has(id) ? 'Salvo nos favoritos.' : 'Removido dos favoritos.');
  } else showProduct(button.dataset.product, button);
});
document.querySelectorAll('[data-jump]').forEach(link => link.addEventListener('click', () => {
  $('#search').value = '';
  favoritesOnly = false;
  selectGroup(link.dataset.jump);
}));
for (const id of ['#cart-open', '#cart-footer']) $(id).addEventListener('click', event => openCart(event.currentTarget));
$('#combo-order').addEventListener('click', event => showProduct('combo', event.currentTarget));

const track = $('#shelf-track');
track.innerHTML = menu.slice(0, 8).map(p => `<button class="shelf-item" data-product="${p.id}"><img src="${photo(p.id)}" alt="" width="275" height="197" loading="lazy"><b>${p.name}</b><span>${currency(p.price)}</span></button>`).join('');
track.addEventListener('click', event => {
  const tile = event.target.closest('[data-product]');
  if (tile) showProduct(tile.dataset.product, tile);
});
for (const [id, direction] of [['#shelf-prev', -1], ['#shelf-next', 1]]) {
  $(id).addEventListener('click', () => track.scrollBy({ left: direction * track.clientWidth * .78, behavior: noMotion.matches ? 'instant' : 'smooth' }));
}
if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(list => {
    for (const entry of list) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('visible');
      reveal.unobserve(entry.target);
    }
  }, { threshold: .18 });
  document.querySelectorAll('.reveal').forEach(element => reveal.observe(element));
}
if (matchMedia('(pointer:fine)').matches && !noMotion.matches) {
  const hero = $('.hero');
  hero.addEventListener('pointermove', event => {
    hero.style.setProperty('--mx', `${(event.clientX / hero.clientWidth - .5) * -12}px`);
    hero.style.setProperty('--my', `${(event.offsetY / hero.clientHeight - .5) * -7}px`);
  });
  hero.addEventListener('pointerleave', () => {
    hero.style.removeProperty('--mx');
    hero.style.removeProperty('--my');
  });
}
updateCount();
renderMenu();

if (matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)').matches) {
  const startHero = () => import('./hero-motion.js')
    .then(({ animateHero }) => animateHero($('.hero-photo')))
    .catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(startHero, { timeout: 1200 });
  else setTimeout(startHero, 100);
}
