(() => {
  const canvas = document.getElementById('sequence-canvas');
  if (!canvas) return;

  const picker = document.getElementById('sequence-design');
  const poster = document.getElementById('sequence-poster');
  const slider = document.getElementById('sequence-progress');
  const progress = document.getElementById('sequence-value');
  const details = document.getElementById('sequence-details');
  const note = document.getElementById('sequence-note');
  const play = document.getElementById('sequence-play');
  const context = canvas.getContext('2d');
  const steps = Number(slider.max);
  const tile = canvas.width;
  const columns = 5;
  const atlases = new Map();

  let atlas = null;
  let timer = null;
  let request = 0;

  function stop() {
    clearInterval(timer);
    timer = null;
    play.textContent = 'Play stitch sequence';
  }

  function draw() {
    const step = Number(slider.value);
    const stitchCount = Number(picker.selectedOptions[0].dataset.stitches);
    const percent = `${Math.round(100 * step / steps)}%`;
    const reached = Math.round(stitchCount * step / steps).toLocaleString('en-US');
    progress.textContent = `${percent} · ${reached} stitches`;
    slider.setAttribute('aria-valuetext', `${percent}, ${reached} stitches`);
    if (!atlas) return;

    const sourceX = step % columns * tile;
    const sourceY = Math.floor(step / columns) * tile;
    // The source tiles are always 400px. Only the drawing buffer scales.
    const size = Math.round((canvas.clientWidth || tile) * Math.min(globalThis.devicePixelRatio || 1, 3));
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
      context.imageSmoothingQuality = 'high';
    }
    context.drawImage(atlas, sourceX, sourceY, tile, tile, 0, 0, size, size);
    canvas.setAttribute('aria-label', `${picker.selectedOptions[0].textContent} stitch sequence at ${percent}`);
  }

  function loadImage(url) {
    if (!atlases.has(url)) {
      const image = new Image();
      image.src = url;
      atlases.set(url, image.decode().then(() => image));
    }
    return atlases.get(url);
  }

  function selectDesign() {
    stop();
    ++request;
    const { preview, dimensions, credit, format, stitches } = picker.selectedOptions[0].dataset;
    atlas = null;
    canvas.hidden = true;
    poster.src = preview;
    poster.alt = `Complete stitch path for ${picker.selectedOptions[0].textContent}`;
    poster.hidden = false;
    slider.disabled = !context;
    play.disabled = !context;
    slider.value = String(steps);
    details.textContent = `${format} · ${dimensions} mm · ${Number(stitches).toLocaleString('en-US')} playback stitches`;
    note.textContent = credit;
    draw();
    if (!context) {
      note.textContent = `${credit} Playback needs canvas support. The still preview is shown instead.`;
    }
  }

  async function preparePlayback() {
    const token = ++request;
    const { atlas: source, credit } = picker.selectedOptions[0].dataset;
    play.disabled = true;
    play.textContent = 'Loading playback…';
    try {
      const loaded = await loadImage(source);
      if (token !== request) return false;
      atlas = loaded;
      canvas.hidden = false;
      poster.hidden = true;
      draw();
      slider.disabled = false;
      note.textContent = credit;
      return true;
    } catch {
      atlases.delete(source);
      if (token !== request) return false;
      atlas = null;
      canvas.hidden = true;
      poster.hidden = false;
      slider.disabled = true;
      slider.value = String(steps);
      draw();
      note.textContent = `${credit} Playback could not load. The still preview remains available. Press Play to retry.`;
      return false;
    } finally {
      if (token === request) {
        play.disabled = false;
        stop();
      }
    }
  }

  picker.addEventListener('change', selectDesign);
  slider.addEventListener('input', () => {
    stop();
    if (atlas) draw();
    else preparePlayback();
  });
  play.addEventListener('click', async () => {
    if (timer !== null) {
      stop();
      return;
    }
    if (!atlas && !(await preparePlayback())) return;
    if (document.hidden) return;
    if (Number(slider.value) === steps) slider.value = '0';
    draw();
    play.textContent = 'Pause stitch sequence';
    timer = setInterval(() => {
      slider.value = String(Number(slider.value) + 1);
      draw();
      if (Number(slider.value) === steps) stop();
    }, 250);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });

  if (globalThis.ResizeObserver) new ResizeObserver(draw).observe(canvas);
  globalThis.addEventListener?.('resize', draw);
  selectDesign();
})();
