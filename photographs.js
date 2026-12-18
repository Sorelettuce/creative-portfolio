(() => {
  const dialog = document.querySelector('#photo-viewer');
  if (!dialog?.showModal) return;
  const links = [...document.querySelectorAll('[data-print]')];
  const stage = dialog.querySelector('.photo-stage');
  const photo = new Image();
  const zoom = dialog.querySelector('[data-zoom]');
  const colors = dialog.querySelector('.frame-colors');
  const status = dialog.querySelector('[role="status"]');
  const save = dialog.querySelector('[download]');
  const palettes = new WeakMap();
  let selected;
  let gesture;
  let moved = false;
  document.querySelector('.open-tip').hidden = false;

  function sample(img) {
    if (palettes.has(img)) return palettes.get(img);
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = Math.round(160 * img.naturalHeight / img.naturalWidth);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const palette = photoPalette(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
    palettes.set(img, palette);
    return palette;
  }

  function showPalette(link) {
    const img = link.querySelector('img');
    if (!img.naturalWidth) return;
    let swatches;
    try {
      swatches = sample(img);
    } catch {
      // Some browsers block canvas sampling for non-embedded file:// photos.
      if (selected === link) status.textContent = 'Preview colors from the embedded copy or local server.';
      return;
    }
    const strip = link.nextElementSibling.querySelector('i');
    if (!strip.childElementCount) {
      for (const color of swatches) {
        const chip = document.createElement('span');
        chip.style.backgroundColor = color;
        strip.append(chip);
      }
    }
    if (selected !== link) return;
    const rows = [];
    colors.replaceChildren();
    for (const color of swatches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.color = color;
      button.style.setProperty('--chip', color);
      button.textContent = color;
      button.setAttribute('aria-label', 'Copy ' + color);
      button.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(color);
          if (selected === link) status.textContent = color + ' copied';
        } catch {
          if (selected !== link) return;
          const range = document.createRange();
          range.selectNodeContents(button);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          status.textContent = 'Copy with Ctrl+C or ⌘C';
        }
      });
      colors.append(button);
      const rgb = color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
      rows.push(rgb.join(' ') + '\t' + color);
    }
    const header = ['GIMP Palette', 'Name: ' + link.dataset.print, 'Columns: ' + rows.length, '#'];
    save.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent([...header, ...rows, ''].join('\n'));
    save.download = link.dataset.print.toLowerCase().replace(/ +/g, '-') + '.gpl';
    save.hidden = false;
    status.textContent = 'Select a color to copy it';
  }

  function setZoom(active, x, y) {
    zoom.setAttribute('aria-pressed', String(active));
    zoom.textContent = active ? 'Fit image' : 'Zoom 2×';
    const frame = stage.getBoundingClientRect();
    const bounds = photo.getBoundingClientRect();
    if (active) {
      photo.style.width = bounds.width * 2 + 'px';
      photo.style.height = bounds.height * 2 + 'px';
    } else {
      photo.style.width = photo.style.height = '';
    }
    stage.classList.toggle('enlarged', active);
    stage.scrollLeft = active ? ((x ?? frame.left + frame.width / 2) - bounds.left) * 2 - frame.width / 2 : 0;
    stage.scrollTop = active ? ((y ?? frame.top + frame.height / 2) - bounds.top) * 2 - frame.height / 2 : 0;
  }

  function display(link) {
    selected = link;
    const visible = links.filter(a => !a.closest('details:not([open])'));
    const img = link.querySelector('img');
    setZoom(false);
    colors.replaceChildren();
    status.textContent = '';
    save.hidden = true;
    photo.src = img.src;
    photo.alt = img.alt;
    photo.draggable = false;
    stage.replaceChildren(photo);
    dialog.querySelector('#frame-no').textContent = (visible.indexOf(link) + 1) + ' / ' + visible.length;
    dialog.querySelector('#frame-title').textContent = link.dataset.print;
    if (!dialog.open) dialog.showModal();
    if (!img.complete) img.loading = 'eager';
    showPalette(link);
  }

  function move(step) {
    const visible = links.filter(a => !a.closest('details:not([open])'));
    display(visible[(visible.indexOf(selected) + step + visible.length) % visible.length]);
  }

  for (const link of links) {
    const img = link.querySelector('img');
    img.addEventListener('load', () => showPalette(link));
    if (img.complete) showPalette(link);
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      display(link);
    });
  }
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.querySelector('[data-prev]').onclick = () => move(-1);
  dialog.querySelector('[data-next]').onclick = () => move(1);
  zoom.onclick = () => setZoom(!stage.classList.contains('enlarged'));
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (document.activeElement === stage && stage.classList.contains('enlarged')) return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    moved = false;
    gesture = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (!gesture || !event.isPrimary) return;
    const dx = gesture.x - event.clientX, dy = gesture.y - event.clientY;
    if (Math.hypot(dx, dy) > 6) moved = true;
    if (stage.classList.contains('enlarged')) {
      stage.scrollLeft = gesture.left + dx;
      stage.scrollTop = gesture.top + dy;
    }
  });
  stage.onpointercancel = () => { gesture = null; };
  stage.addEventListener('pointerup', event => {
    if (!gesture || !event.isPrimary) return;
    const dx = gesture.x - event.clientX, dy = gesture.y - event.clientY;
    gesture = null;
    if (!moved) setZoom(!stage.classList.contains('enlarged'), event.clientX, event.clientY);
    else if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) && !stage.classList.contains('enlarged')) {
      move(Math.sign(dx));
    }
  });
  window.addEventListener('resize', () => { if (dialog.open) setZoom(false); });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    photo.removeAttribute('src');
    stage.replaceChildren();
    selected = null;
    gesture = null;
  });
})();
