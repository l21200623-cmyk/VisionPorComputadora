// ui.js - helpers simples de UI

export function setYear() {
  document.getElementById('year').textContent = new Date().getFullYear();
}

export function showAlert(msg, type = 'info') {
  const el = document.getElementById('alertBox');
  el.className = `alert alert-${type}`;
  el.textContent = msg;
  el.classList.remove('d-none');
  setTimeout(() => el.classList.add('d-none'), 4000);
}

export function setCounts({ blink, brow, mouth }) {
  if (typeof blink === 'number') document.getElementById('blinkCount').textContent = blink;
  if (typeof brow  === 'number') document.getElementById('browCount').textContent  = brow;
  if (typeof mouth === 'number') document.getElementById('mouthCount').textContent = mouth;
}

export function logLine(text) {
  const log = document.getElementById('log');
  const time = new Date().toLocaleTimeString();
  log.textContent = `[${time}] ${text}\n` + log.textContent;
}

export function setCfgPreview(obj) {
  const el = document.getElementById('cfgPreview');
  el.textContent = JSON.stringify(obj, null, 2);
}
