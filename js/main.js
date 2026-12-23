(() => {
  'use strict';
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const pad = value => String(value).padStart(2, '0');
  const replaceLink = link => {
    const button = document.createElement('button');
    for (const attr of link.attributes) {
      if (attr.name !== 'href') button.setAttribute(attr.name, attr.value);
    }
    button.type = 'button';
    button.append(...link.childNodes);
    link.replaceWith(button);
    return button;
  };
  one('#year').textContent = new Date().getFullYear();

  // Native links and the full case study remain available without JavaScript.
  const menu = one('.menu-toggle');
  const mobile = matchMedia('(max-width: 680px)');
  function closeMenu() { menu.setAttribute('aria-expanded', 'false'); }
  function resetMenu() {
    menu.hidden = !mobile.matches;
    closeMenu();
  }
  resetMenu();
  mobile.addEventListener('change', resetMenu);
  menu.addEventListener('click', () => {
    menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
  });
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menu.focus();
    }
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('.nav-inner')) closeMenu();
  });

  const caseButton = replaceLink(one('#case-toggle'));
  const details = one('#case-details');
  const closeCase = replaceLink(one('.collapse'));
  function toggleCase(show, moveFocus = false) {
    details.hidden = !show;
    caseButton.setAttribute('aria-expanded', String(show));
    one('span', caseButton).textContent = show ? 'Close case study' : 'View case study';
    if (!moveFocus) return;
    const target = show ? details : caseButton;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:show ? 'start' : 'center'});
  }
  toggleCase(location.hash === '#case-details');
  if (location.hash === '#b11') one('.infra-details').open = true;
  caseButton.addEventListener('click', () => toggleCase(details.hidden, true));
  closeCase.addEventListener('click', () => toggleCase(false, true));

  const filters = one('.filters');
  const projects = all('[data-category]');
  function filter(category) {
    let count = 0;
    for (const project of projects) {
      project.hidden = category !== 'all' && category !== project.dataset.category;
      if (!project.hidden) count++;
    }
    for (const button of all('button', filters)) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === category));
    }
    one('#result-count').textContent = count + ' projects shown';
  }
  filters.hidden = false;
  filters.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    filter(button.dataset.filter);
    if (['#b11', '#battery', '#case-details'].includes(location.hash)) {
      history.replaceState(null, '', '#projects');
    }
  });
  window.addEventListener('hashchange', () => {
    if (['#b11', '#battery', '#case-details'].includes(location.hash)) {
      filter('all');
      if (location.hash === '#case-details') toggleCase(true);
      if (location.hash === '#b11') one('.infra-details').open = true;
      document.getElementById(location.hash.slice(1)).scrollIntoView();
    }
  });

  function controls(root, change) {
    one('.prev', root).addEventListener('click', () => change(-1));
    one('.next', root).addEventListener('click', () => change(1));
    root.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      change(e.key === 'ArrowRight' ? 1 : -1);
    });
  }
  function swipe(root, change) {
    let point = null;
    root.addEventListener('touchstart', e => {
      point = e.touches.length === 1 ? e.touches[0] : null;
    }, {passive:true});
    root.addEventListener('touchcancel', () => { point = null; });
    root.addEventListener('touchend', e => {
      if (!point) return;
      const dx = e.changedTouches[0].clientX - point.clientX;
      const dy = e.changedTouches[0].clientY - point.clientY;
      point = null;
      if (Math.abs(dx) > 52 && Math.abs(dx) > 1.6 * Math.abs(dy)) {
        if (e.cancelable) e.preventDefault();
        change(dx < 0 ? 1 : -1);
      }
    }, {passive:false});
  }
  const dialog = one('#gallery');
  if (typeof dialog.showModal !== 'function') return;
  const stage = one('#stage');
  const title = one('#gallery-title');
  let items = [];
  let current = 0;
  let opener;
  const descriptions = {
    'actuator-fixture.mp4':'Twisted-string actuator during a fatigue test.',
    'actuator-fixture-2.jpg':'Fixture linkage and mounting hardware.',
    'actuator-fixture-3.jpg':'Side view of the actuator fixture and test load.',
    'actuator-fixture-4.jpg':'A closer look at the drive end of the fixture.',
    'actuator-fixture-5.jpg':'Control electronics for the test fixture.',
    'stirling-engine-1.mp4':'The assembled Stirling engine running.',
    'stirling-engine-3.jpg':'Machining components at the mill.',
    'jig-1.jpg':'MDF fixture locating the mounting tabs on the tubular chassis.',
    'vtt-electrical-test.jpg':'Electrical bench test with the controller, leads and geared motor.',
    'charge-cart-1.jpg':'The charge cart with the lid installed.',
    'charge-cart-2.jpg':'Charge cart wiring and connectors.',
    'jig-2.jpg':'Mounting tab fixture and spacers.',
    'jig-3.jpg':'Checking the fixture below the frame tubes.',
    'jig-4.jpg':'A jig at the intersection of the chassis tubes.',
    'jig-5.jpg':'Bolted fixture around a tube junction.',
    'instron-1.jpg':'Suspension control-arm compression testing.'
  };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let pausedForViewer = [];

  function playClip(video) {
    video.play().catch(() => {
      // A browser may block autoplay. The clip itself remains a play button.
    });
  }

  function startClips(root) {
    for (const video of all('video', root)) {
      if (video.autoplay) playClip(video);
    }
  }

  function createClip(item) {
    const video = document.createElement('video');
    video.controls = false;
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    video.disablePictureInPicture = true;
    video.autoplay = !reducedMotion.matches;
    video.preload = video.autoplay ? 'auto' : 'metadata';
    video.src = item.src;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'clip';
    toggle.append(video);
    function updateLabel() {
      const action = video.paused ? 'Play' : 'Pause';
      toggle.setAttribute('aria-label', action + ' video. ' + item.caption);
    }
    updateLabel();
    video.addEventListener('play', updateLabel);
    video.addEventListener('pause', updateLabel);
    toggle.addEventListener('click', () => {
      if (video.paused) playClip(video);
      else video.pause();
    });
    return toggle;
  }

  function emptyStage() {
    const video = one('video',stage);
    if (video) video.pause();
    stage.replaceChildren();
  }
  function showItem(step) {
    current = (current + step + items.length) % items.length;
    const item = items[current];
    emptyStage();
    if (item.src.endsWith('.mp4')) {
      stage.append(createClip(item));
      startClips(stage);
    } else {
      const image = document.createElement('img');
      image.alt = item.alt || item.caption;
      image.src = item.src;
      stage.append(image);
    }
    one('#ordinal').textContent = items.length > 1 ? pad(current+1)+' / '+pad(items.length) : '';
    one('#caption').textContent = item.caption;
    one('.controls',dialog).hidden = items.length < 2;
  }
  function showGallery(link, name, media, index) {
    opener = link;
    items = media;
    current = index;
    title.textContent = name;
    showItem(0);
    dialog.showModal();
  }
  function enhance(link, open) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      open();
    });
  }
  controls(dialog, showItem);
  swipe(stage, showItem);
  one('.dismiss',dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    emptyStage();
    if (mosaic.open) pausedForViewer.forEach(playClip);
    pausedForViewer = [];
    if (opener) opener.focus({preventScroll:true});
  });

  // Share a single gallery across the summary and full case. Keep each asset once.
  const links = all('[data-group="battery"]');
  const batteryMedia = new Map();
  for (const link of links) {
    const src = link.getAttribute('href');
    const image = one('img',link);
    const { alt } = image;
    const width = Number(image.getAttribute('width'));
    const height = Number(image.getAttribute('height'));
    const caption = link.dataset.caption || one('figcaption',link.parentElement)?.textContent.trim() || alt;
    if (!batteryMedia.has(src)) batteryMedia.set(src, {src, alt, caption, width, height});
  }
  const ordered = ['pack-in-chassis.png','pack-assembly.png','primary-container.png','exploded-view.png',
    'per/divider-fixture.jpg','per/container-clamped.jpg','per/bottom-panel-welds.jpg',
    'per/welded-container.jpg','per/container-in-chassis.jpg','per/container-mounts.jpg',
    'per/drilling-stock.jpg','per/drilled-angles.jpg','management-enclosure.png',
    'per/enclosure-second-print.jpg','per/enclosure-hardware-fit.jpg','per/enclosure-board-fit.jpg'
  ].map(name => 'images/' + name);
  const battery = Array.from(new Set([...ordered,...batteryMedia.keys()]))
    .filter(src => batteryMedia.has(src)).map(src => batteryMedia.get(src));
  for (const link of links) {
    const index = battery.findIndex(item => item.src === link.getAttribute('href'));
    enhance(link, () => showMosaic(link, 'High-voltage battery pack', battery, index));
  }
  const mosaic = one('#project-gallery');
  const viewport = one('.gallery-scroll', mosaic);
  const grid = one('.gallery-grid', mosaic);
  let cardLink;
  function showMosaic(link, name, media, startIndex = 0) {
    cardLink = link;
    one('#project-gallery-title').textContent = name;
    grid.replaceChildren();
    for (const [index,item] of media.entries()) {
      if (item.src.endsWith('.mp4')) {
        grid.append(createClip(item));
      } else {
        const zoom = document.createElement('button');
        zoom.type = 'button';
        zoom.setAttribute('aria-label','Enlarge photo. ' + item.caption);
        zoom.setAttribute('aria-haspopup','dialog');
        const img = document.createElement('img');
        if (item.width && item.height) {
          img.width = item.width;
          img.height = item.height;
          img.loading = 'lazy';
        }
        img.src = item.src;
        img.alt = item.alt || item.caption;
        zoom.append(img);
        zoom.addEventListener('click', () => {
          pausedForViewer = all('video', grid).filter(video => !video.paused);
          for (const video of pausedForViewer) video.pause();
          showGallery(zoom, name, media, index);
        });
        grid.append(zoom);
      }
    }
    mosaic.showModal();
    startClips(grid);
    viewport.scrollTop = 0;
    if (startIndex > 0) {
      // Keep the selected case study photo in view without scrolling the page.
      const selected = grid.children[startIndex].getBoundingClientRect();
      const bounds = viewport.getBoundingClientRect();
      viewport.scrollTop = selected.top - bounds.top - (bounds.height - selected.height) / 2;
    }
  }
  one('.gallery-close',mosaic).addEventListener('click', () => mosaic.close());
  mosaic.addEventListener('click', e => { if (e.target === mosaic) mosaic.close(); });
  mosaic.addEventListener('close', () => {
    for (const clip of all('video',grid)) clip.pause();
    grid.replaceChildren();
    if (cardLink) cardLink.focus({preventScroll:true});
  });
  for (const card of all('.project')) {
    const link = one('.cover',card);
    const media = [{src:link.getAttribute('href'),caption:one('img',link).alt}];
    if (card.dataset.gallery) {
      for (const src of card.dataset.gallery.split(',')) {
        media.push({src,caption:descriptions[src.split('/').pop()] || one('h3',card).textContent});
      }
    }
    const name = one('h3', card).textContent;
    const open = () => media.length > 1 ? showMosaic(link, name, media) : showGallery(link, name, media, 0);
    enhance(link, open);
    card.classList.add('has-gallery');
    card.addEventListener('click', e => {
      if (link.contains(e.target) || e.button !== 0 || e.metaKey || e.altKey || e.shiftKey || e.ctrlKey) return;
      if (!window.getSelection()?.isCollapsed) return;
      open();
    });
  }
})();
