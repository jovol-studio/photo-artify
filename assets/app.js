'use strict';
const $ = (id) => document.getElementById(id);
const styleNames = { oil: 'Oil painting', watercolor: 'Watercolor', sketch: 'Pencil sketch', paper: 'Paper craft', stitch: 'Cross-stitch', vintage: 'Vintage' };
const state = { image: null, url: null, style: 'oil', strength: 80, generation: 0, importing: 0, ready: false, exporting: false, worker: null, timer: null, exportBlob: null, exportKey: null };
const t = (key) => PhotoArtifyI18n.t(key);
function status(id, key) { $(id).dataset.message = key; $(id).textContent = t(key); }
function dimensions(limit) {
  const factor = Math.min(1, limit / Math.max(state.image.naturalWidth, state.image.naturalHeight));
  return { width: Math.max(1, Math.round(state.image.naturalWidth * factor)), height: Math.max(1, Math.round(state.image.naturalHeight * factor)) };
}
function sourceCanvas(limit) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, dimensions(limit));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(state.image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
function updateButtons() {
  const disabled = !state.ready || state.exporting;
  $('download-button').disabled = disabled;
  $('share-button').disabled = disabled;
  $('reset-button').disabled = state.exporting;
  $('import-button').disabled = state.exporting;
  $('replace-button').disabled = state.exporting;
  document.querySelectorAll('.style-option, #strength, #save-size, #format').forEach((el) => { el.disabled = state.exporting; });
  if (state.image) {
    const size = dimensions(Number($('save-size').value));
    $('export-size').textContent = `${size.width} × ${size.height} px · ${$('format').value === 'jpeg' ? 'JPG' : 'PNG'}`;
  } else $('export-size').textContent = '';
}
function stopPreview() {
  clearTimeout(state.timer);
  if (state.worker) { state.worker.terminate(); state.worker = null; }
  state.generation++;
}
function processCanvas(canvas, worker) {
  return new Promise((resolve, reject) => {
    const context = canvas.getContext('2d');
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    worker.onmessage = ({ data }) => {
      if (data.error) { reject(new Error(data.error)); return; }
      context.putImageData(new ImageData(new Uint8ClampedArray(data.buffer), canvas.width, canvas.height), 0, 0);
      resolve(canvas);
    };
    worker.onerror = () => reject(new Error('Image processing failed'));
    worker.postMessage({ buffer: pixels.data.buffer, width: canvas.width, height: canvas.height, style: state.style, strength: state.strength }, [pixels.data.buffer]);
  });
}
function schedulePreview() {
  stopPreview(); state.ready = false; state.exportBlob = null; state.exportKey = null;
  updateButtons();
  if (!state.image) return;
  const generation = state.generation;
  $('result-panel').setAttribute('aria-busy', 'true');
  status('result-status', 'Creating your preview…');
  state.timer = setTimeout(async () => {
    let worker;
    try {
      const canvas = sourceCanvas(900);
      const original = $('original-canvas');
      original.width = canvas.width; original.height = canvas.height;
      original.getContext('2d').drawImage(canvas, 0, 0);
      worker = new Worker('assets/worker.js'); state.worker = worker;
      await processCanvas(canvas, worker);
      if (generation !== state.generation) return;
      const result = $('result-canvas');
      result.width = canvas.width; result.height = canvas.height;
      $('comparison').style.width = `${Math.min(canvas.width, 600 * canvas.width / canvas.height)}px`;
      result.getContext('2d').drawImage(canvas, 0, 0);
      $('result-content').hidden = false; $('result-empty').hidden = true;
      state.ready = true; status('result-status', 'Ready to save. Make it yours.');
    } catch (error) {
      if (generation === state.generation) status('result-status', 'Could not process this photo. Try a smaller image or reload the page.');
    } finally {
      worker?.terminate();
      if (generation === state.generation) { state.worker = null; $('result-panel').setAttribute('aria-busy', 'false'); updateButtons(); }
    }
  }, 140);
}
function renderPhotoDetails(rows) {
  const list = $('photo-metadata');
  list.replaceChildren();
  for (const [label, value] of rows) {
    const item = document.createElement('div');
    const term = document.createElement('dt');
    term.dataset.i18n = label;
    term.textContent = t(label);
    const detail = document.createElement('dd');
    detail.textContent = value;
    item.append(term, detail);
    list.append(item);
  }
}
async function loadPhotoDetails(file, image) {
  renderPhotoDetails(PhotoMetadata.rows(file));
  status('metadata-status', 'Reading photo details…');
  $('photo-details').setAttribute('aria-busy', 'true');
  const details = await PhotoMetadata.read(file);
  // Replacing or resetting a photo must not let an old metadata read overwrite it.
  if (state.image !== image) return;
  renderPhotoDetails(details.rows);
  status('metadata-status', details.message);
  $('photo-details').setAttribute('aria-busy', 'false');
}
async function importPhoto(file) {
  if (!file || state.exporting) return;
  const token = ++state.importing;
  if (file.size > 40 * 1024 * 1024) { status('import-status', 'Please choose a photo smaller than 40 MB.'); return; }
  if (file.type && !file.type.startsWith('image/')) { status('import-status', 'Please choose an image file.'); return; }
  status('import-status', 'Opening photo…');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image(); image.src = url; await image.decode();
    if (token !== state.importing) { URL.revokeObjectURL(url); return; }
    if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 60000000) throw new Error('Image too large');
    if (state.url) URL.revokeObjectURL(state.url);
    state.image = image; state.url = url;
    $('source-preview').src = url;
    $('file-name').textContent = file.name;
    $('source-size').textContent = `${image.naturalWidth} × ${image.naturalHeight} px`;
    $('import-button').hidden = true; $('imported-photo').hidden = false;
    loadPhotoDetails(file, image);
    $('result-content').hidden = true; $('result-empty').hidden = false;
    $('compare').value = '0'; updateComparison();
    status('import-status', ''); status('save-status', '');
    drawStyleCards(); schedulePreview();
  } catch (error) {
    URL.revokeObjectURL(url);
    if (token === state.importing) status('import-status', 'Could not open this photo. Try a JPG, PNG, or WebP under 60 megapixels.');
  }
}
function updateComparison() {
  const split = Number($('compare').value);
  $('comparison').style.setProperty('--split', `${split}%`);
  document.querySelector('.original-label').hidden = split < 15;
  document.querySelector('.art-label').hidden = split > 85;
  document.querySelector('.compare-line').hidden = split === 0 || split === 100;
}
function drawStyleCards() {
  const sample = document.createElement('canvas'); sample.width = 120; sample.height = 92;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  if (state.image) {
    const factor = Math.max(120 / state.image.naturalWidth, 92 / state.image.naturalHeight);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 120, 92);
    ctx.drawImage(state.image, (120 - state.image.naturalWidth * factor) / 2, (92 - state.image.naturalHeight * factor) / 2, state.image.naturalWidth * factor, state.image.naturalHeight * factor);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, 92); sky.addColorStop(0, '#9fb9c9'); sky.addColorStop(1, '#efe1bd'); ctx.fillStyle = sky; ctx.fillRect(0, 0, 120, 92);
    ctx.fillStyle = '#f7d49a'; ctx.beginPath(); ctx.arc(88, 27, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6e8991'; ctx.beginPath(); ctx.moveTo(0, 74); ctx.lineTo(38, 29); ctx.lineTo(83, 92); ctx.lineTo(0, 92); ctx.fill();
    ctx.fillStyle = '#425e69'; ctx.beginPath(); ctx.moveTo(32, 92); ctx.lineTo(85, 46); ctx.lineTo(120, 70); ctx.lineTo(120, 92); ctx.fill();
  }
  const pixels = ctx.getImageData(0, 0, 120, 92);
  document.querySelectorAll('.style-option').forEach((button) => {
    const canvas = button.querySelector('canvas'); canvas.width = 120; canvas.height = 92;
    canvas.getContext('2d').putImageData(new ImageData(ArtifyFilters.apply(pixels.data, 120, 92, button.dataset.style, 100), 120, 92), 0, 0);
    button.setAttribute('aria-pressed', String(button.dataset.style === state.style));
  });
}
async function getExport() {
  const key = `${state.style}/${state.strength}/${$('save-size').value}/${$('format').value}`;
  if (state.exportBlob && state.exportKey === key) return state.exportBlob;
  const canvas = sourceCanvas(Number($('save-size').value));
  const worker = new Worker('assets/worker.js');
  try {
    await processCanvas(canvas, worker);
    const blob = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Export failed')), `image/${$('format').value}`, .94));
    state.exportBlob = blob; state.exportKey = key;
    return blob;
  } finally { worker.terminate(); }
}
async function saveImage(share) {
  if (!state.ready || state.exporting) return;
  // Sharing needs a fresh user gesture. Prepare first, then let the user tap again.
  const key = `${state.style}/${state.strength}/${$('save-size').value}/${$('format').value}`;
  if (share && state.exportBlob && state.exportKey === key) {
    const file = new File([state.exportBlob], `photo-artify-${state.style}.${$('format').value === 'jpeg' ? 'jpg' : 'png'}`, { type: state.exportBlob.type });
    try {
      if (!navigator.canShare?.({ files: [file] })) { await saveImage(false); return; }
      await navigator.share({ files: [file] }); status('save-status', 'Image shared.');
    } catch (error) { if (error.name !== 'AbortError') status('save-status', 'Sharing is unavailable. Use Download image instead.'); }
    return;
  }
  state.exporting = true; updateButtons(); status('save-status', 'Preparing your image…');
  try {
    const blob = await getExport();
    if (share) { status('save-status', 'Image ready. Tap Save to Photos again to choose a destination.'); return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url;
    link.download = `photo-artify-${state.style}.${$('format').value === 'jpeg' ? 'jpg' : 'png'}`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    status('save-status', 'Download started.');
  } catch (error) { status('save-status', 'Could not save. Try the Standard save size.'); }
  finally { state.exporting = false; updateButtons(); }
}
function reset() {
  state.importing++; stopPreview();
  if (state.url) URL.revokeObjectURL(state.url);
  Object.assign(state, { image: null, url: null, style: 'oil', strength: 80, ready: false, exportBlob: null, exportKey: null });
  $('source-preview').removeAttribute('src'); $('photo-picker').value = '';
  $('photo-metadata').replaceChildren();
  status('metadata-status', '');
  $('photo-details').setAttribute('aria-busy', 'false');
  $('import-button').hidden = false; $('imported-photo').hidden = true;
  $('result-content').hidden = true; $('result-empty').hidden = false;
  $('strength').value = '80'; $('strength-value').value = '80%'; $('save-size').value = '1200'; $('format').value = 'png';
  $('result-panel').setAttribute('aria-busy', 'false');
  status('import-status', ''); status('save-status', ''); status('result-status', 'Your next little masterpiece.');
  drawStyleCards(); updateButtons();
}
Object.entries(styleNames).forEach(([id, name]) => {
  const button = document.createElement('button'); button.className = 'style-option'; button.dataset.style = id; button.type = 'button';
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span'); label.dataset.i18n = name; label.textContent = t(name);
  button.append(canvas, label); button.addEventListener('click', () => { state.style = id; drawStyleCards(); schedulePreview(); status('save-status', ''); });
  $('style-options').append(button);
});
$('import-button').onclick = $('replace-button').onclick = () => $('photo-picker').click();
$('photo-picker').onchange = () => { importPhoto($('photo-picker').files[0]); $('photo-picker').value = ''; };
const importPanel = $('import-title').closest('section');
['dragenter', 'dragover'].forEach((event) => importPanel.addEventListener(event, (e) => { e.preventDefault(); importPanel.classList.add('dragging'); }));
importPanel.addEventListener('dragleave', (e) => { if (!importPanel.contains(e.relatedTarget)) importPanel.classList.remove('dragging'); });
importPanel.addEventListener('drop', (e) => { e.preventDefault(); importPanel.classList.remove('dragging'); importPhoto(e.dataTransfer.files[0]); });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());
$('strength').oninput = () => { state.strength = Number($('strength').value); $('strength-value').value = `${state.strength}%`; schedulePreview(); status('save-status', ''); };
$('compare').oninput = updateComparison;
['save-size', 'format'].forEach((id) => $(id).onchange = () => { state.exportBlob = null; updateButtons(); status('save-status', ''); });
$('download-button').onclick = () => saveImage(false);
$('share-button').onclick = () => saveImage(true);
$('share-button').hidden = !navigator.share || !navigator.canShare;
$('reset-button').onclick = reset;
let shareAppResetTimer;
function resetShareAppLabel() {
  clearTimeout(shareAppResetTimer);
  status('share-app-label', 'Share this app');
}
$('about-button').onclick = () => {
  resetShareAppLabel();
  status('share-app-status', '');
  $('share-app-link').hidden = true;
  $('about-dialog').showModal();
};
$('share-app-button').onclick = async () => {
  const button = $('share-app-button');
  const link = $('share-app-link');
  const url = location.href;
  resetShareAppLabel();
  button.disabled = true;
  status('share-app-status', '');
  link.hidden = true;
  try {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isMobile && navigator.share) {
      try {
        await navigator.share({ title: 'PhotoArtify', url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
        // Fall back to copying the link if native sharing fails.
      }
    }
    await navigator.clipboard.writeText(url);
    status('share-app-label', 'Link Copied');
    shareAppResetTimer = setTimeout(resetShareAppLabel, 1000);
  } catch {
    status('share-app-status', 'Please copy the link below.');
    link.value = url;
    link.hidden = false;
    link.focus();
    link.select();
  } finally {
    button.disabled = false;
  }
};
$('language-button').onclick = () => PhotoArtifyI18n.toggle();
PhotoArtifyI18n.apply(); drawStyleCards(); updateButtons(); updateComparison();
