// Gallery pages: each photo is a link to its full-size file, so it still opens
// without JavaScript. With it, the photo opens in a modal <dialog> instead.
const lightbox = document.getElementById('lightbox');

if (lightbox) {
  const links = [...document.querySelectorAll('.gallery a')];
  const image = lightbox.querySelector('.lightbox-img');
  const caption = lightbox.querySelector('.lightbox-caption');
  const prev = lightbox.querySelector('.lightbox-prev');
  const next = lightbox.querySelector('.lightbox-next');
  let index = 0;

  function show(i) {
    index = (i + links.length) % links.length;
    const thumb = links[index].querySelector('img');
    image.src = links[index].href;
    image.alt = thumb.alt;
    caption.textContent = `${thumb.alt} (${index + 1} of ${links.length})`;
  }

  links.forEach((link, i) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      show(i);
      lightbox.showModal();
    });
  });

  if (links.length < 2) {
    prev.hidden = true;
    next.hidden = true;
  }
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  lightbox.querySelector('.lightbox-close').addEventListener('click', () => lightbox.close());

  lightbox.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  // The dialog fills the screen: a click on its empty area is a click outside the photo.
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target.classList.contains('lightbox-figure')) lightbox.close();
  });

  // Esc closes the dialog natively; either way, return focus to the photo last shown.
  lightbox.addEventListener('close', () => links[index].focus());
}
