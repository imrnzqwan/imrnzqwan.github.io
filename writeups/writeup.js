/* writeup.js — Filter + card animations */

// Theme is fixed (dark crimson), matching the portfolio.

// ---- Category filter ----
const filterBtns = document.querySelectorAll('.filter-btn');
const cards      = document.querySelectorAll('.wu-card');

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const cat = btn.getAttribute('data-cat');
    cards.forEach((card, i) => {
      const match = cat === 'all' || card.getAttribute('data-cat') === cat;
      card.classList.toggle('hidden', !match);
      if (match) {
        card.style.animationDelay = `${i * 60}ms`;
        card.style.animation = 'none';
        card.offsetHeight; // reflow
        card.style.animation = '';
      }
    });
  });
});

// ---- Sort by points (desc) on load ----
const grid = document.getElementById('wu-grid');
if (grid) {
  const sorted = [...grid.children].sort((a, b) => {
    return parseInt(b.getAttribute('data-points') || 0) -
           parseInt(a.getAttribute('data-points') || 0);
  });
  sorted.forEach(el => grid.appendChild(el));
}

// ---- Stagger card entrance ----
document.querySelectorAll('.wu-card').forEach((card, i) => {
  card.style.animationDelay = `${i * 80}ms`;
});

// ---- Keyboard shortcut: Escape → back ----
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    window.location.href = '../index.html#ctf';
  }
});
