(() => {
  const video = document.querySelector('#film video');
  const scenes = [...document.querySelectorAll('[data-time]')];
  function update() {
    const current = scenes.filter(button => +button.dataset.time <= video.currentTime).at(-1);
    for (const button of scenes) button.setAttribute('aria-current', String(button === current));
  }
  for (const button of scenes) {
    button.disabled = false;
    button.addEventListener('click', () => {
      // Land halfway through the shot to avoid the transition on either side.
      video.pause();
      video.currentTime = Number(button.dataset.time) + 1.5;
      update();
    });
  }
  video.addEventListener('timeupdate', update);
  video.addEventListener('seeked', update);
  update();
})();
