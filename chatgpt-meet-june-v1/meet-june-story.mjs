const scenes = [...document.querySelectorAll('.scene')];
const dots = [...document.querySelectorAll('.scene-dot')];
const progress = document.querySelector('#story-progress');
const sceneNumber = document.querySelector('#scene-number');
const toggleButton = document.querySelector('[data-action="toggle"]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const totalDuration = scenes.reduce((sum, scene) => sum + Number(scene.dataset.durationMs), 0);

let currentIndex = 0;
let elapsedInScene = 0;
let lastFrame = performance.now();
let playing = !reducedMotion;
let animationFrame = 0;

function durationBefore(index) {
  return scenes.slice(0, index).reduce((sum, scene) => sum + Number(scene.dataset.durationMs), 0);
}

function renderProgress() {
  const elapsedTotal = durationBefore(currentIndex) + elapsedInScene;
  const ratio = Math.min(1, elapsedTotal / totalDuration);
  progress.style.width = `${ratio * 100}%`;
}

function showScene(index, { resetElapsed = true } = {}) {
  currentIndex = Math.max(0, Math.min(scenes.length - 1, index));
  if (resetElapsed) elapsedInScene = 0;
  scenes.forEach((scene, sceneIndex) => {
    const active = sceneIndex === currentIndex;
    scene.classList.toggle('is-active', active);
    scene.hidden = !active;
    scene.setAttribute('aria-hidden', String(!active));
  });
  dots.forEach((dot, dotIndex) => dot.classList.toggle('is-active', dotIndex === currentIndex));
  sceneNumber.textContent = String(currentIndex + 1);
  renderProgress();
}

function updateToggle() {
  toggleButton.textContent = playing ? 'Ⅱ' : '▶';
  toggleButton.setAttribute('aria-label', playing ? 'Pause story' : 'Play story');
}

function play() {
  playing = true;
  lastFrame = performance.now();
  updateToggle();
}

function pause() {
  playing = false;
  updateToggle();
}

function nextScene() {
  if (currentIndex < scenes.length - 1) {
    showScene(currentIndex + 1);
    lastFrame = performance.now();
  } else {
    pause();
    elapsedInScene = Number(scenes[currentIndex].dataset.durationMs);
    renderProgress();
  }
}

function tick(now) {
  if (playing) {
    elapsedInScene += Math.max(0, now - lastFrame);
    const duration = Number(scenes[currentIndex].dataset.durationMs);
    if (elapsedInScene >= duration) nextScene();
    renderProgress();
  }
  lastFrame = now;
  animationFrame = requestAnimationFrame(tick);
}

function approveItem() {
  const item = document.querySelector('#story-approval-item');
  const status = document.querySelector('#approval-status');
  status.textContent = 'Approved—not posted';
  item.classList.add('is-approved');
  item.querySelectorAll('button').forEach(button => { button.disabled = true; });
}

function showDenialPanel() {
  const panel = document.querySelector('#denial-panel');
  panel.hidden = false;
  document.querySelector('#denial-notes').focus();
}

function saveDenial() {
  const notes = document.querySelector('#denial-notes');
  const status = document.querySelector('#approval-status');
  if (!notes.value.trim()) {
    notes.setCustomValidity('Notes are required so June knows what should change.');
    notes.reportValidity();
    return;
  }
  notes.setCustomValidity('');
  status.textContent = 'Denied with notes—June revises';
  document.querySelector('#story-approval-item').classList.add('is-approved');
  document.querySelector('#denial-panel').hidden = true;
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-action], [data-goto]');
  if (!button) return;
  if (button.dataset.goto !== undefined) {
    showScene(Number(button.dataset.goto));
    lastFrame = performance.now();
    return;
  }
  const actions = {
    next: nextScene,
    toggle: () => (playing ? pause() : play()),
    restart: () => { showScene(0); play(); },
    approve: approveItem,
    deny: showDenialPanel,
    'save-denial': saveDenial,
  };
  actions[button.dataset.action]?.();
});

document.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight') nextScene();
  if (event.key === 'ArrowLeft') showScene(currentIndex - 1);
  if (event.key === ' ' && !event.target.matches('button, a, textarea')) {
    event.preventDefault();
    playing ? pause() : play();
  }
});

showScene(0);
updateToggle();
if (reducedMotion) pause();
animationFrame = requestAnimationFrame(tick);

window.addEventListener('pagehide', () => cancelAnimationFrame(animationFrame), { once: true });
