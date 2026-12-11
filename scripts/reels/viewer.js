const films = JSON.parse(document.querySelector('#films').textContent);
const dialog = document.querySelector('dialog');
const player = dialog.querySelector('video');
const caption = dialog.querySelector('textarea');
let clear;
function announce(message) {
  const status = document.querySelector('#status');
  clearTimeout(clear);
  status.textContent = message;
  clear = setTimeout(() => status.textContent = '', 1750);
}

function play(film) {
  dialog.querySelector('h2').textContent = film.title;
  dialog.querySelector('.tag').textContent = film.group;
  dialog.querySelector('[data-save]').href = film.movie;
  dialog.querySelector('[data-cover]').href = film.poster;
  dialog.querySelector('button[data-copy]').dataset.copy = film.slug;
  caption.value = film.description;
  player.poster = film.poster;
  player.src = film.movie;
  dialog.showModal();
  player.play().catch(() => {});
}

async function copy(button, film) {
  try {
    await navigator.clipboard.writeText(film.description);
    button.textContent = 'Copied!';
    setTimeout(() => button.textContent = 'Copy caption', 1600);
  } catch {
    if (!dialog.open) { play(film); player.pause(); }
    caption.focus();
    caption.select();
    if (document.execCommand('copy')) {
      button.textContent = 'Copied!';
      setTimeout(() => button.textContent = 'Copy caption', 1600);
    } else {
      dialog.querySelector('button[data-copy]').textContent = 'Select and copy the text';
    }
  }
}

document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  player.pause();
  player.removeAttribute('src');
  player.load();
});
document.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
  const button = event.target.closest('[data-filter],[data-open],[data-copy]');
  if (!button) return;
  const { open, copy: key, filter } = button.dataset;
  if (filter) {
    for (const link of document.querySelectorAll('[data-filter]')) link.setAttribute('aria-pressed', link === button);
    const cards = document.querySelectorAll('article');
    for (const card of cards) card.hidden = filter !== 'All' && filter !== card.dataset.group;
    announce(button.dataset.count + ' reels');
  }
  if (open) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    play(films.find(item => item.slug === open));
  }
  if (key) copy(button, films.find(item => item.slug === key));
});
