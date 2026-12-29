(() => {
  const html = document.documentElement;
  const params = new URLSearchParams(window.location.search);
  const skipIntro = params.get('skipIntro') === '1';
  const exitDoor = params.get('exitDoor');
  let isExitingDoor = Boolean(exitDoor);

  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  if (!skipIntro) {
    window.scrollTo(0, 0);
    window.addEventListener('load', () => window.scrollTo(0, 0));
  } else {
    const cleanHash = window.location.hash || '#works';
    history.replaceState(null, '', window.location.pathname);

    const runReverseExit = () => {
      const target = document.querySelector(cleanHash);
      target?.scrollIntoView({ behavior: 'auto' });

      if (exitDoor) {
        const worksEl = document.getElementById('works');
        const stageEl = document.querySelector('.doors__stage');
        const veilEl = document.getElementById('passageVeil');
        const doorEl = document.querySelector(`.doorway[data-door-open="${exitDoor}"]`);
        const doorInner = doorEl?.querySelector('.door');

        if (worksEl && stageEl && doorEl && doorInner) {
          const sRect = stageEl.getBoundingClientRect();
          const dRect = doorEl.getBoundingClientRect();
          const ox = ((dRect.left + dRect.width / 2 - sRect.left) / sRect.width) * 100;
          const oy = ((dRect.top + dRect.height * 0.55 - sRect.top) / sRect.height) * 100;

          worksEl.classList.add('in', 'no-enter');
          worksEl.classList.remove('pre');
          veilEl?.classList.add('is-active');

          // Start instantly zoomed into the open door (no transition on initial setup)
          stageEl.style.transition = 'none';
          stageEl.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;
          stageEl.style.transform = 'scale(2.65)';
          stageEl.style.opacity = '1';

          doorInner.style.transition = 'none';
          doorEl.classList.add('entering');
          void stageEl.offsetWidth;

          // After first paint, animate the exact reverse: zoom back out & swing door shut
          requestAnimationFrame(() => {
            setTimeout(() => {
              stageEl.style.transition = 'transform 1.15s cubic-bezier(0.22, 1, 0.36, 1)';
              doorInner.style.transition = 'transform 1.05s cubic-bezier(0.22, 1, 0.36, 1)';
              veilEl?.classList.remove('is-active');
              stageEl.style.transform = 'scale(1)';

              setTimeout(() => {
                doorEl.classList.remove('entering', 'on');
              }, 220);

              setTimeout(() => {
                stageEl.style.transition = '';
                stageEl.style.transform = '';
                stageEl.style.opacity = '';
                doorInner.style.transition = '';
                worksEl.classList.remove('no-enter');
                isExitingDoor = false;
              }, 1350);
            }, 90);
          });
        } else {
          isExitingDoor = false;
        }
      }
    };

    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', runReverseExit);
    } else {
      runReverseExit();
    }
  }

  // 0. Video Preloader (plays on reload/initial visit, skipped when returning via <- Smit)
  const preloader = document.getElementById('preloader');
  const loaderVideo = document.getElementById('loaderVideo');

  if (skipIntro && preloader) {
    preloader.style.display = 'none';
    preloader.classList.add('is-done');
    document.body.classList.add('ready');
  } else if (preloader && loaderVideo) {
    let finished = false;
    let fallbackTimer = setTimeout(() => finishLoader(), 12000);

    const finishLoader = () => {
      if (finished) return;
      finished = true;
      clearTimeout(fallbackTimer);
      document.body.classList.add('ready');
      preloader.classList.add('is-done');
    };

    const startVideo = () => {
      finished = false;
      document.body.classList.remove('ready');
      preloader.classList.remove('is-done');
      loaderVideo.muted = true;
      try {
        loaderVideo.currentTime = 0;
      } catch (_) {}
      const playPromise = loaderVideo.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(finishLoader);
      }
    };

    loaderVideo.addEventListener('playing', () => {
      clearTimeout(fallbackTimer);
      fallbackTimer = setTimeout(finishLoader, 6000);
    }, { once: true });

    loaderVideo.addEventListener('ended', finishLoader);
    loaderVideo.addEventListener('error', finishLoader);

    window.addEventListener('pageshow', (e) => {
      if (e.persisted) startVideo();
    });

    startVideo();
  } else {
    document.body.classList.add('ready');
  }

  // 1. Live Clock
  const clockEl = document.getElementById('liveClock');
  const dateEl = document.getElementById('liveDate');
  const menuClockEl = document.getElementById('menuClock');
  const footerClockEl = document.getElementById('footerClock');

  function updateClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase().replace(' ', '');
    const dateStr = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    if (clockEl) clockEl.textContent = timeStr;
    if (dateEl) dateEl.textContent = dateStr;
    if (menuClockEl) menuClockEl.textContent = timeStr;
    if (footerClockEl) footerClockEl.textContent = timeStr;
  }
  updateClock();
  setInterval(updateClock, 15000);

  // 2. Pull Cord Dark Mode Toggle + Pointer Drag Physics + View Transition
  const cordWrap = document.getElementById('pullCordWrap');
  const cordCanvas = document.getElementById('pullCordCanvas');
  const cordBtn = document.getElementById('pullCordBtn');
  const savedMode = localStorage.getItem('smit-mode');
  if (savedMode === 'dark') {
    html.setAttribute('data-mode', 'dark');
    if (cordBtn) cordBtn.setAttribute('aria-checked', 'true');
  }

  let pullOffset = 0;
  let velocity = 0;
  let isDragging = false;
  let dragStartY = 0;
  let didDragToggle = false;

  function applyModeToggle() {
    const next = html.getAttribute('data-mode') === 'dark' ? 'light' : 'dark';
    const commit = () => {
      html.setAttribute('data-mode', next);
      localStorage.setItem('smit-mode', next);
      if (cordBtn) cordBtn.setAttribute('aria-checked', String(next === 'dark'));
    };
    if (document.startViewTransition) {
      document.startViewTransition(commit);
    } else {
      commit();
    }
    velocity = 14;
  }

  if (cordBtn) {
    cordBtn.addEventListener('pointerdown', (e) => {
      isDragging = true;
      didDragToggle = false;
      dragStartY = e.clientY;
      cordWrap?.classList.add('dragging');
      cordBtn.setPointerCapture(e.pointerId);
    });

    cordBtn.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dy = Math.max(0, Math.min(130, e.clientY - dragStartY));
      pullOffset = dy;
      if (dy > 60 && !didDragToggle) {
        didDragToggle = true;
        applyModeToggle();
      }
    });

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      cordWrap?.classList.remove('dragging');
      if (!didDragToggle && pullOffset < 10) {
        applyModeToggle();
      }
    };

    cordBtn.addEventListener('pointerup', endDrag);
    cordBtn.addEventListener('pointercancel', endDrag);
  }

  if (cordCanvas) {
    const ctx = cordCanvas.getContext('2d');
    function drawCord(t) {
      const w = cordCanvas.width;
      const h = cordCanvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!isDragging) {
        const force = -0.18 * pullOffset;
        velocity = (velocity + force) * 0.82;
        pullOffset += velocity;
      }
      const sway = isDragging ? 0 : Math.sin(t * 0.0018) * 3;

      const anchorX = w - 42;
      const len = 185 + pullOffset;
      const knobX = anchorX + sway;
      const knobY = len;

      ctx.beginPath();
      ctx.moveTo(anchorX, 0);
      ctx.quadraticCurveTo(anchorX + sway * 0.5, len * 0.5, knobX, knobY);
      ctx.strokeStyle = html.getAttribute('data-mode') === 'dark' ? '#9e9185' : '#b2a69a';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.translate(knobX, knobY + 14);
      const grad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 18);
      grad.addColorStop(0, '#a86b3e');
      grad.addColorStop(1, '#3d2212');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.bezierCurveTo(10, -4, 12, 12, 0, 16);
      ctx.bezierCurveTo(-12, 12, -10, -4, 0, -14);
      ctx.fill();
      ctx.restore();

      if (cordBtn) cordBtn.style.top = `${Math.max(120, knobY - 16)}px`;
      requestAnimationFrame(drawCord);
    }
    requestAnimationFrame(drawCord);
  }

  // 3. 3D Flip Calendar
  const roles = [
    { role: 'Videographer', count: '01 / 09' },
    { role: 'Photographer', count: '02 / 09' },
    { role: 'Video Editor', count: '03 / 09' },
    { role: 'Graphic Designer', count: '04 / 09' },
    { role: 'Motion Graphics Artist', count: '05 / 09' },
    { role: 'Live Broadcaster', count: '06 / 09' },
    { role: 'Event Coverage Specialist', count: '07 / 09' },
    { role: 'Drone Pilot', count: '08 / 09' },
    { role: 'Photo Editor', count: '09 / 09' },
  ];
  let roleIdx = 0;
  let isFlipping = false;
  const flipCal = document.getElementById('flipCal');
  const calStack = document.querySelector('.cal__stack');
  const calLeaf = document.getElementById('calLeaf');
  const calRole = document.getElementById('calRole');
  const calCount = document.getElementById('calCount');
  const calUnderRole = document.getElementById('calUnderRole');
  const calUnderCount = document.getElementById('calUnderCount');

  function measureRoleWidth(text) {
    if (!calRole) return null;
    const probe = document.createElement('span');
    probe.style.cssText = 'position:fixed;visibility:hidden;white-space:nowrap;pointer-events:none;';
    probe.style.font = getComputedStyle(calRole).font;
    probe.style.letterSpacing = getComputedStyle(calRole).letterSpacing;
    probe.textContent = text;
    document.body.appendChild(probe);
    const pad = parseFloat(getComputedStyle(calRole.parentElement).paddingLeft) * 2;
    const w = Math.ceil(probe.getBoundingClientRect().width + pad + 8);
    probe.remove();
    return w;
  }

  function syncFixedBookletWidth() {
    if (!calStack) return;
    const maxW = roles.reduce((best, r) => Math.max(best, measureRoleWidth(r.role) || 0), 0);
    if (maxW) calStack.style.setProperty('--cal-w', `${maxW}px`);
  }

  syncFixedBookletWidth();
  window.addEventListener('resize', syncFixedBookletWidth);

  function nextRole() {
    if (isFlipping || !calLeaf) return;
    isFlipping = true;
    const nextIdx = (roleIdx + 1) % roles.length;
    if (calUnderRole) calUnderRole.textContent = roles[nextIdx].role;
    if (calUnderCount) calUnderCount.textContent = roles[nextIdx].count;

    calLeaf.classList.remove('is-flipping');
    void calLeaf.offsetWidth;
    calLeaf.classList.add('is-flipping');

    const onEnd = () => {
      calLeaf.removeEventListener('animationend', onEnd);
      roleIdx = nextIdx;
      if (calRole) calRole.textContent = roles[roleIdx].role;
      if (calCount) calCount.textContent = roles[roleIdx].count;
      calLeaf.classList.remove('is-flipping');
      isFlipping = false;
    };
    calLeaf.addEventListener('animationend', onEnd);
  }

  if (flipCal) {
    flipCal.addEventListener('click', nextRole);
    flipCal.addEventListener('mouseenter', nextRole);
  }
  setInterval(nextRole, 3500);

  // 4. Menu Overlay
  const menuOverlay = document.getElementById('menuOverlay');
  const menuOpenBtn = document.getElementById('menuOpenBtn');
  const menuCloseBtn = document.getElementById('menuCloseBtn');

  function openMenu() {
    if (!menuOverlay) return;
    menuOverlay.classList.add('is-open');
    menuOverlay.setAttribute('aria-hidden', 'false');
    if (menuOpenBtn) menuOpenBtn.setAttribute('aria-expanded', 'true');
  }
  function closeMenu() {
    if (!menuOverlay) return;
    menuOverlay.classList.remove('is-open');
    menuOverlay.setAttribute('aria-hidden', 'true');
    if (menuOpenBtn) menuOpenBtn.setAttribute('aria-expanded', 'false');
  }

  if (menuOpenBtn) menuOpenBtn.addEventListener('click', openMenu);
  if (menuCloseBtn) menuCloseBtn.addEventListener('click', closeMenu);
  document.querySelectorAll('[data-menu-link]').forEach((el) => el.addEventListener('click', closeMenu));

  // 5. Doors Scroll Entrance + 3D Hover Focus & Side Info
  // Replace the Google Drive folder/file URLs below with Smit's real Google Drive links.
  const disciplines = {
    'video-photo': {
      eyebrow: '01 · VIDEOGRAPHY & PHOTOGRAPHY',
      title: 'Videography & Photography',
      sub: 'Cinematic storytelling in motion and stills',
      driveFolderUrl: 'https://drive.google.com/drive/folders/smit-videography-photography',
      items: [
        'Creative direction & shot lists',
        '4K cinema camera & lighting setup',
        'Brand, product & portrait shoots',
        'Commercial & social reels',
        'Raw & color-graded delivery',
      ],
      projects: [
        {
          meta: '2026 · BRAND FILM & STILLS',
          title: 'Commercial Product Launch Shoot',
          desc: '4K cinematic video commercial paired with editorial product photography.',
          tags: ['4K Cinema', 'Lighting', 'Editorial Stills'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-vp-commercial',
        },
        {
          meta: '2026 · PORTRAITS',
          title: 'Studio Portrait & Lifestyle Series',
          desc: 'High-contrast studio and natural-light portrait sessions for creators and founders.',
          tags: ['Portraits', 'Studio', 'Color'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-vp-portraits',
        },
      ],
    },
    'video-editing': {
      eyebrow: '02 · VIDEO EDITING',
      title: 'Video Editing',
      sub: 'Rhythm, pacing, sound design & color',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1DXcs8Xo7qDNAsELIfm687yIDT9_w-NTf',
      items: [
        'Narrative assembly & pacing',
        'Color correction & cinematic grading',
        'Sound design & audio mastering',
        'Short-form reels & YouTube cuts',
        'Multi-aspect ratio exports',
      ],
      projects: [
        { id: '1SXTnEE9f9PMS3I1r9Myz9BtuvCqAuv5z', meta: 'MP4 · 4.5 MB', title: '@capturee.momentsss - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1SXTnEE9f9PMS3I1r9Myz9BtuvCqAuv5z/view' },
        { id: '1r-W0J-NH3ToDJUh0qE7IjEFyCKIbm6Ej', meta: 'MP4 · 12.2 MB', title: '@creatorpd - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1r-W0J-NH3ToDJUh0qE7IjEFyCKIbm6Ej/view' },
        { id: '17-JHDlT04QqsMAdgmM70JwoJulhz2pZF', meta: 'MP4 · 4.5 MB', title: '@d_capture_23 - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/17-JHDlT04QqsMAdgmM70JwoJulhz2pZF/view' },
        { id: '1aYaqoJOwOJZDa4NlFz4PpcDv8c2CvU2a', meta: 'MP4 · 4.6 MB', title: '@divx_06 - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1aYaqoJOwOJZDa4NlFz4PpcDv8c2CvU2a/view' },
        { id: '1_fW6iliwk4AJgROO-IA9OAYXnAcS2VOd', meta: 'MP4 · 6.9 MB', title: '@filmbyjal - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1_fW6iliwk4AJgROO-IA9OAYXnAcS2VOd/view' },
        { id: '1cL7chxNvwmdXrBfkw5NB3kITejJ6tuh0', meta: 'MP4 · 5.9 MB', title: '@filmedby_bhavesh - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1cL7chxNvwmdXrBfkw5NB3kITejJ6tuh0/view' },
        { id: '1msKu1ZX680tzPRdd0w-0J0VbX_3mUXbD', meta: 'MP4 · 10.8 MB', title: '@keshvi_studio_ - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1msKu1ZX680tzPRdd0w-0J0VbX_3mUXbD/view' },
        { id: '18sA5RNCbnu187dkJZk_PgDgLPwkxZVQH', meta: 'MP4 · 6.6 MB', title: '@r07qxo  - R⤓Download 2.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/18sA5RNCbnu187dkJZk_PgDgLPwkxZVQH/view' },
        { id: '18xoZJwdgU5T_yWIYfw_gAEFlfAORTOHn', meta: 'MP4 · 8.4 MB', title: '@r07qxo  - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/18xoZJwdgU5T_yWIYfw_gAEFlfAORTOHn/view' },
        { id: '1HPAbtPSzBBFFzVYB6yBTfCChMuy1Di3q', meta: 'MP4 · 5.5 MB', title: '@teamipf - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1HPAbtPSzBBFFzVYB6yBTfCChMuy1Di3q/view' },
        { id: '1uWIBRcDtxLWFV_36yQb7-Ch7XQ78apvE', meta: 'MP4 · 1.4 MB', title: '@vishalcreation8584 - R⤓Download 2.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1uWIBRcDtxLWFV_36yQb7-Ch7XQ78apvE/view' },
        { id: '1R9Cc7dfEeS9wUrX-WN3LPHFHTBRBFpp-', meta: 'MP4 · 6.5 MB', title: '@vishalcreation8584 - R⤓Download.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1R9Cc7dfEeS9wUrX-WN3LPHFHTBRBFpp-/view' },
        { id: '18G8_BLA5go34PJKWMvKmkyuniWChtE3Y', meta: 'MP4 · 9.1 MB', title: 'IMG_5622.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/18G8_BLA5go34PJKWMvKmkyuniWChtE3Y/view' },
        { id: '1wxamyfwgC-PjfyGGIGMvzxj_1r8oGNG-', meta: 'MP4 · 12.6 MB', title: 'MLJ2fQ1au3jTVJY.MP4', desc: 'Video Editing · Google Drive', tags: ['MP4', 'Video Edit'], driveUrl: 'https://drive.google.com/file/d/1wxamyfwgC-PjfyGGIGMvzxj_1r8oGNG-/view' },
      ],
    },
    'graphic-design': {
      eyebrow: '03 · GRAPHIC DESIGN',
      title: 'Graphic Design',
      sub: 'Visual content true to the brand',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1cGv0hf6HU1Ms3kz4-kuxsstH99IN9vbA',
      items: [
        'Brand, audience & tone analysis',
        'Built around brand guidelines',
        'Posters & social media creatives',
        'Strong type & clear hierarchy',
        'Every format each platform needs',
      ],
      galleryPhotos: [
        { id: '', name: 'Graphic Design 01' },
        { id: '', name: 'Graphic Design 02' },
        { id: '', name: 'Graphic Design 03' },
        { id: '', name: 'Graphic Design 04' },
        { id: '', name: 'Graphic Design 05' },
      ],
    },
    'motion-graphics': {
      eyebrow: '04 · MOTION GRAPHICS',
      title: 'Motion Graphics',
      sub: 'Dynamic titles, VFX & animated visuals',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1LnDtfd00FyLLjbjlRPKZBa7kfISXzZ1X',
      items: [
        'Kinetic typography & title sequences',
        'Logo reveals & brand stings',
        'Lower thirds & broadcast packages',
        '3D / 2.5D compositing',
        'Smooth seamless transitions',
      ],
      projects: Array.from({ length: 6 }, (_, i) => ({
        meta: 'MOTION GRAPHICS',
        title: `Slot ${String(i + 1).padStart(2, '0')}`,
        desc: 'Add files to the Motion Graphics Drive folder to display them here.',
        tags: ['Motion'],
        driveUrl: 'https://drive.google.com/drive/folders/1LnDtfd00FyLLjbjlRPKZBa7kfISXzZ1X',
      })),
    },
    'live-broadcasting': {
      eyebrow: '05 · LIVE BROADCASTING',
      title: 'Live Broadcasting',
      sub: 'Multi-cam switching & rock-solid streams',
      driveFolderUrl: 'https://drive.google.com/drive/folders/smit-live-broadcasting',
      items: [
        'Multi-camera live switching',
        'YouTube, Twitch & RTMP streaming',
        'Live lower-thirds & scoreboard overlays',
        'Redundant audio & network setup',
        'Instant VOD recording & highlights',
      ],
      projects: [
        {
          meta: '2026 · MULTI-CAM STREAM',
          title: 'Conference & Keynote Livestream',
          desc: '3-camera live broadcast with real-time graphics, wireless audio, and zero-drop encoding.',
          tags: ['OBS / vMix', 'Multi-Cam', 'RTMP'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-lb-conference',
        },
      ],
    },
    'event-coverage': {
      eyebrow: '06 · EVENT COVERAGE',
      title: 'Event Coverage',
      sub: 'Every key moment, captured as it happens',
      driveFolderUrl: 'https://drive.google.com/drive/folders/smit-event-coverage',
      items: [
        'Concerts, conferences & weddings',
        'Same-day social media highlights',
        'Multi-shooter photo & video teams',
        'Candid & stage photography',
        'Full aftermovie production',
      ],
      projects: [
        {
          meta: '2026 · AFTERMOVIE',
          title: 'Festival & Live Stage Aftermovie',
          desc: 'Full-day photo + video coverage with a next-day recap reel and full gallery.',
          tags: ['Aftermovie', 'Stage', 'Fast Turnaround'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-ec-festival',
        },
      ],
    },
    'drone-shots': {
      eyebrow: '07 · DRONE SHOTS',
      title: 'Drone Shots',
      sub: 'Sweeping aerial perspectives in 4K',
      driveFolderUrl: 'https://drive.google.com/drive/folders/smit-drone-shots',
      items: [
        'Cinematic aerial establishing shots',
        'FPV & stabilized gimbal sweeps',
        'Real estate & venue flyovers',
        'Outdoor event & landscape tracking',
        'Color-matched to ground cameras',
      ],
      projects: [
        {
          meta: '2026 · AERIAL REEL',
          title: 'Architectural & Landscape Aerials',
          desc: 'Smooth 4K drone flyovers and golden-hour reveals for real estate and tourism.',
          tags: ['4K Aerial', 'Gimbal', 'Color Match'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-ds-aerial',
        },
      ],
    },
    'photo-editing': {
      eyebrow: '08 · PHOTO EDITING',
      title: 'Photo Editing',
      sub: 'Color grading, retouching & clean finishing',
      driveFolderUrl: 'https://drive.google.com/drive/folders/1tOHcr7-Ya-WTnqiZOlEXQdAzM1Al1dVe',
      items: [
        'RAW color grading & tone matching',
        'Skin & product retouching',
        'Composite & background cleanup',
        'Consistent presets across galleries',
        'Print & web-optimized exports',
      ],
      galleryPhotos: [
        { id: '11bYFgzOH1l5v1BDUzmYCj9o1HOnRm1TW', name: '@dip__edition - R⤓Download 2.JPEG' },
        { id: '1VO904CHHZ2aE8yNeCy8KietgtQhptQUF', name: '@dip__edition - R⤓Download 3.JPEG' },
        { id: '1HCf25Yg2I-suDGfX20nBCt6XZtUgYtmb', name: '@dip__edition - R⤓Download 4.JPEG' },
        { id: '1vLPeHcM0hgfmjKrAAcENE-7mEA9UUbJt', name: '@dip__edition - R⤓Download 5.JPEG' },
        { id: '1tXZ5Zl_Dj-Ujs_MTZ_meGbZCXDD_79QV', name: '@dip__edition - R⤓Download 6.JPEG' },
        { id: '1y_xt1Yqb5XnvqBLhYLf0OQjB9Q3n6Xr5', name: '@dip__edition - R⤓Download 7.JPEG' },
        { id: '1K3wMNa9rRlURk3D8NodFuR1J2lHHiuY7', name: '@dip__edition - R⤓Download 8.JPEG' },
        { id: '1wcd2rCvP7T9oCN1FwlDh_T9-H6XPwc9B', name: '@dip__edition - R⤓Download.JPEG' },
        { id: '1caY9empSnB2UxOZaV7jYP0nWl-GbVmzp', name: '@prabhu_.premi - R⤓Download.JPEG' },
        { id: '15JAGwRqu0RhAGk08GEmzKyWFuu1wV40B', name: '@r07qxo  - R⤓Download 2.JPEG' },
        { id: '1YR8ha0LRRMMTwTiAnckSEGYaQwPFecUq', name: '@r07qxo  - R⤓Download 3.JPEG' },
        { id: '1qvNKNkrX-iG6sF3q4XAX26Oj57ZY3aXD', name: '@r07qxo  - R⤓Download 4.JPEG' },
        { id: '1B3CG7cBD8TLLG8II407zNUirS1U0AAgF', name: '@r07qxo  - R⤓Download 5.JPEG' },
        { id: '19nVyZydUmEuJ1A0RXCiXRRoceqTkWU-w', name: '@r07qxo  - R⤓Download 6.JPEG' },
        { id: '1zPqKY_hVqyAD_mYPctdrSv0_U0e2Svcv', name: '@r07qxo  - R⤓Download 7.JPEG' },
        { id: '1VBJrJcfV74CS40SO0Tm_Hxj4xF9syY2b', name: '@r07qxo  - R⤓Download 8.JPEG' },
        { id: '1zdGIVpBQ538V2HCUsmuhYJsaxqqFdreg', name: '@r07qxo  - R⤓Download 9.JPEG' },
        { id: '1Hr1-u29L_TdD_euSBxqwQZJd9ADEKWAI', name: '@r07qxo  - R⤓Download.JPEG' },
        { id: '1EpgX98z8Uh8JqrHgLOt-DLBtV0yZOY5A', name: '86FDFFF5-71B2-4A29-91A7-83A07E27A1EC.JPG' },
        { id: '1LhuPWS0WhCwqUeLhMiDSFNv_c_a2S109', name: 'CBAB00E3-C7E2-4790-BD97-52D0A7DDF668.JPG' },
        { id: '1iUkaWedGtY5POFiVpUn883yu5SmglgRc', name: 'IMG_6662.JPG' },
        { id: '1_lgqQoBzWVKSCjeMeTITKS6vhE2Q6En_', name: 'IMG_6663.JPG' },
        { id: '1AaElByNIIP2WA9b2K0s99a_hP51RP6al', name: 'IMG_6664.JPG' },
        { id: '1A5yQkG9LuI6ah7vxn_W7d-IzGsPOuDBz', name: 'IMG_6665.JPG' },
        { id: '1sVvu_vOcSlSEVTDdZglVq4xwNinURTZ0', name: 'IMG_6666.JPG' },
        { id: '17YOR7sSuUwRcMJl6Jp9rP5er_uo51N0A', name: 'IMG_6688.jpg' },
        { id: '1FL5aHgWXCcJo39tkTnx9JiRvTiPyOvj5', name: 'IMG_6689.jpg' },
        { id: '13D40uDi9-xw6Xis5YFIUWaSPOh6xr70a', name: 'IMG_6690.jpg' },
        { id: '1d04EvqjrrPGALxm4rkXXKl1Um0Wqv344', name: 'IMG_6691.jpg' },
        { id: '1T0Z7xnpz620gOiA9w05OPk3DBXRdALuW', name: 'IMG_6692.jpg' },
      ],
    },
  };

  const doorsSec = document.getElementById('works');
  const doorways = Array.from(document.querySelectorAll('.doorway'));

  if (doorsSec) {
    const doorsObs = new IntersectionObserver((entries) => {
      if (isExitingDoor) return;
      const visible = entries[0].isIntersecting;
      doorsSec.classList.toggle('in', visible);
      doorsSec.classList.toggle('pre', !visible);
    }, { threshold: 0.12 });
    doorsObs.observe(doorsSec);
  }

  doorways.forEach((dw) => {
    dw.addEventListener('mouseenter', () => {
      doorsSec?.classList.add('focus');
      doorways.forEach((x) => x.classList.toggle('on', x === dw));
    });

    dw.addEventListener('mouseleave', () => {
      doorsSec?.classList.remove('focus');
      dw.classList.remove('on');
    });
  });

  // 6. Story Timeline Scroll Spy + Odometer Year + Scroll Progress
  const storySec = document.getElementById('about');
  const chapters = Array.from(document.querySelectorAll('.ch'));
  const digitCols = Array.from(document.querySelectorAll('#storyYear .dg__c'));
  const storyWhen = document.getElementById('storyWhen');
  const storyCount = document.getElementById('storyCount');
  const storyDot = document.getElementById('storyDot');

  function setOdometerYear(yrStr) {
    const digits = String(yrStr).padStart(4, '0').split('');
    digitCols.forEach((col, i) => {
      col.style.setProperty('--d', digits[i] || '0');
    });
  }

  const chObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const activeIdx = chapters.indexOf(entry.target);
        chapters.forEach((c, idx) => {
          c.classList.toggle('on', idx === activeIdx);
          c.classList.toggle('is-past', idx < activeIdx);
        });
        const ch = entry.target;
        setOdometerYear(ch.dataset.year || '2026');
        if (storyWhen) storyWhen.textContent = ch.dataset.when || '';
        if (storyCount) storyCount.textContent = ch.dataset.idx || '01 / 05';
        if (storySec) storySec.setAttribute('data-ch', ch.dataset.ch || '0');
        if (storyDot) storyDot.classList.toggle('is-now', ch.dataset.now === 'true');
      }
    });
  }, { rootMargin: '-35% 0px -45% 0px', threshold: 0.1 });

  chapters.forEach((ch) => chObserver.observe(ch));

  const heroSec = document.getElementById('home');
  const footerSheet = document.querySelector('.sf');

  if (footerSheet) {
    const sfObs = new IntersectionObserver((entries) => {
      footerSheet.classList.toggle('in', entries[0].isIntersecting);
    }, { threshold: 0.12 });
    sfObs.observe(footerSheet);
  }

  function updateScrollAnimations() {
    if (heroSec) {
      const hRect = heroSec.getBoundingClientRect();
      const hp = Math.max(0, Math.min(1, -hRect.top / Math.max(1, hRect.height)));
      heroSec.style.setProperty('--hero-p', hp.toFixed(4));
    }
    if (storySec) {
      const rect = storySec.getBoundingClientRect();
      const total = Math.max(1, rect.height - window.innerHeight);
      const p = Math.max(0, Math.min(1, -rect.top / total));
      storySec.style.setProperty('--p', p.toFixed(4));
    }
    if (footerSheet) {
      const fRect = footerSheet.getBoundingClientRect();
      const fp = Math.max(0, Math.min(1, (window.innerHeight - fRect.top) / Math.max(1, window.innerHeight * 0.75)));
      footerSheet.style.setProperty('--sf-p', fp.toFixed(4));
    }
  }
  window.addEventListener('scroll', updateScrollAnimations, { passive: true });
  updateScrollAnimations();

  // 7. Discipline Room View (Zoom-In Walk-Through + Google Drive Projects)
  const doorsStage = document.querySelector('.doors__stage');
  const passageVeil = document.getElementById('passageVeil');
  const roomView = document.getElementById('roomView');
  const roomBackBtn = document.getElementById('roomBackBtn');
  const roomDriveFolderBtn = document.getElementById('roomDriveFolderBtn');
  const roomViewEyebrow = document.getElementById('roomViewEyebrow');
  const roomViewTitle = document.getElementById('roomViewTitle');
  const roomViewSub = document.getElementById('roomViewSub');
  const roomViewScope = document.getElementById('roomViewScope');
  const roomProjectsGrid = document.getElementById('roomProjectsGrid');

  // Tunable config for the 3D Fly-In Projects section (Video Editing & Motion Graphics)
  const FLY_IN_CONFIG = {
    phase1Duration: 1.0,
    phase2Duration: 1.5,
    phase3Duration: 1.5,
    stagger: 0.12,
    particleCount: 55,
    orbCount: 6,
    mobileParticleCount: 24,
    mobileOrbCount: 3,
    colors: {
      emberNear: '255, 76, 38',
      emberFar: '255, 130, 82',
      orb: '220, 38, 28',
    },
  };

  let fanTimer = null;
  let fanKeyHandler = null;
  let fanVisHandler = null;
  let flyInTl = null;
  let csRaf = null;

  function stopCreativeSpace() {
    if (csRaf) {
      cancelAnimationFrame(csRaf);
      csRaf = null;
    }
  }

  function stopFanCarousel() {
    clearInterval(fanTimer);
    fanTimer = null;
    stopCreativeSpace();
    if (flyInTl) {
      flyInTl.kill();
      flyInTl = null;
    }
    if (fanKeyHandler) {
      document.removeEventListener('keydown', fanKeyHandler);
      fanKeyHandler = null;
    }
    if (fanVisHandler) {
      document.removeEventListener('visibilitychange', fanVisHandler);
      fanVisHandler = null;
    }
  }

  function formatPhotoTitle(rawName, idx) {
    const clean = String(rawName || '')
      .replace(/\.jpe?g$/i, '')
      .replace(/\s*-\s*R⤓Download/gi, '')
      .replace(/^@/, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    if (!clean || /^[0-9a-f]{8,}$/i.test(clean.replace(/\s+/g, ''))) {
      return `Studio Retouch · Frame ${String(idx + 1).padStart(2, '0')}`;
    }
    return clean.replace(/\s+/g, ' ');
  }

  function renderCreativeSpace(d) {
    const photos = (d.galleryPhotos || []).filter((p) => p && p.id);
    // Pick 14 varied upright thumbnails evenly across the Drive collection for an airy organic ring
    const step = Math.max(1, Math.floor(photos.length / 14));
    const curated = [];
    for (let i = 0; i < photos.length && curated.length < 14; i += step) {
      curated.push(photos[i]);
    }

    // Organic uneven thumbnail footprints & irregular radial/angular offsets (all stay upright)
    const sizePresets = [
      { w: 76, h: 102 }, { w: 112, h: 80 }, { w: 70, h: 90 }, { w: 104, h: 122 },
      { w: 92, h: 72 }, { w: 86, h: 114 }, { w: 118, h: 84 }, { w: 74, h: 98 },
      { w: 100, h: 76 }, { w: 82, h: 110 }, { w: 110, h: 82 }, { w: 78, h: 100 },
      { w: 96, h: 118 }, { w: 106, h: 78 },
    ];
    const angleJitters = [0.08, -0.09, 0.12, -0.05, 0.1, -0.11, 0.06, -0.08, 0.11, -0.06, 0.07, -0.1, 0.05, -0.07];
    const radialMults = [0.88, 1.08, 0.94, 1.13, 0.85, 1.04, 0.92, 1.11, 0.87, 1.06, 0.95, 1.1, 0.9, 1.03];

    const numCount = Math.min(6, curated.length);

    roomProjectsGrid.innerHTML = `
      <section class="cs-space" id="creativeSpace">
        <div class="cs-bar">
          <div class="cs-bar__left">
            <span class="cs-brand">SMIT</span>
            <span class="cs-space-tag">Creative Space</span>
          </div>
          <div class="cs-nums" role="toolbar" aria-label="Featured photo chapters">
            ${Array.from({ length: numCount }, (_, i) => `
              <button type="button" class="cs-num-btn" data-cs-num="${i}">${String(i + 1).padStart(2, '0')}</button>
            `).join('')}
            <button type="button" class="cs-num-btn is-active" id="csAutoBtn" title="Toggle calm auto rhythm">Auto</button>
          </div>
        </div>

        <div class="cs-stage" id="csStage">
          <div class="cs-ring" id="csRing">
            ${curated.map((p, idx) => `
              <button type="button" class="cs-thumb" data-cs-idx="${idx}" aria-label="${formatPhotoTitle(p.name, idx)}">
                <img src="https://drive.google.com/thumbnail?id=${p.id}&sz=w900" alt="${formatPhotoTitle(p.name, idx)}" loading="eager" draggable="false" />
              </button>
            `).join('')}
          </div>

          <div class="cs-center-caption" id="csCaption">
            <span class="cs-center-caption__title" id="csCaptionTitle"></span>
            <button type="button" class="cs-center-caption__btn" id="csOpenProjectBtn">Project Info ↗</button>
          </div>

          <div class="cs-project" id="csProject" aria-hidden="true">
            <div class="cs-project__bar">
              <button type="button" class="cs-project__btn is-dark" id="csProjectInfoBtn">Project Info</button>
              <button type="button" class="cs-project__btn" id="csBackToRingBtn">← Back to Ring</button>
            </div>

            <div class="cs-project__body">
              <div class="cs-project__info-drawer" id="csInfoDrawer">
                <h4 id="csInfoHeading">Photo Editing · Showcase</h4>
                <p id="csInfoCopy">RAW color grading, tonal balancing, skin &amp; texture retouching, and final print/web finishing crafted by Smit.</p>
                <a class="cs-project__btn is-dark" id="csDriveDirectLink" href="${d.driveFolderUrl || 'https://drive.google.com/'}" target="_blank" rel="noopener noreferrer">Open in Drive ↗</a>
              </div>

              <div class="cs-laptop">
                <div class="cs-laptop__lid">
                  <div class="cs-laptop__cam"></div>
                  <div class="cs-laptop__screen">
                    <img id="csLaptopImg" src="" alt="" />
                  </div>
                </div>
                <div class="cs-laptop__base"></div>
              </div>
            </div>

            <div class="cs-project__foot">
              <span class="cs-project__title" id="csProjectTitle"></span>
              <span class="cs-project__meta">SMIT · Color Grading &amp; Retouching</span>
            </div>
          </div>
        </div>
      </section>`;

    const stage = document.getElementById('csStage');
    const ringEl = document.getElementById('csRing');
    const captionEl = document.getElementById('csCaption');
    const captionTitleEl = document.getElementById('csCaptionTitle');
    const openProjBtn = document.getElementById('csOpenProjectBtn');
    const projectEl = document.getElementById('csProject');
    const laptopImg = document.getElementById('csLaptopImg');
    const projectTitleEl = document.getElementById('csProjectTitle');
    const infoHeadingEl = document.getElementById('csInfoHeading');
    const infoDrawerEl = document.getElementById('csInfoDrawer');
    const infoBtn = document.getElementById('csProjectInfoBtn');
    const backToRingBtn = document.getElementById('csBackToRingBtn');
    const driveDirectLink = document.getElementById('csDriveDirectLink');
    const autoBtn = document.getElementById('csAutoBtn');
    const numBtns = Array.from(document.querySelectorAll('[data-cs-num]'));
    const thumbEls = Array.from(ringEl.querySelectorAll('.cs-thumb'));

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let orbitAngle = 0;
    let mode = 'ring'; // 'ring' | 'expanded' | 'project'
    let activeIdx = -1;
    let autoPlay = !reducedMotion;
    let cycleClock = 0;

    const states = curated.map((photo, idx) => {
      const preset = sizePresets[idx % sizePresets.length];
      const angle = (idx / curated.length) * Math.PI * 2 + (angleJitters[idx % angleJitters.length] || 0);
      const rMult = radialMults[idx % radialMults.length] || 1;
      const el = thumbEls[idx];
      const title = formatPhotoTitle(photo.name, idx);
      return {
        idx,
        photo,
        title,
        el,
        baseW: preset.w,
        baseH: preset.h,
        angle,
        rMult,
        x: 0,
        y: 0,
        w: preset.w,
        h: preset.h,
        opacity: 1,
        seeded: false,
      };
    });

    function syncProjectData(st) {
      if (!st) return;
      const highRes = `https://drive.google.com/thumbnail?id=${st.photo.id}&sz=w1400`;
      if (laptopImg) {
        laptopImg.src = highRes;
        laptopImg.alt = st.title;
      }
      if (projectTitleEl) projectTitleEl.textContent = st.title;
      if (infoHeadingEl) infoHeadingEl.textContent = st.title;
      if (driveDirectLink) driveDirectLink.href = `https://drive.google.com/file/d/${st.photo.id}/view`;
    }

    function setNumberActive(idx) {
      numBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === idx));
    }

    function enterRing() {
      mode = 'ring';
      activeIdx = -1;
      setNumberActive(-1);
      captionEl?.classList.remove('is-visible');
      ringEl?.classList.remove('is-sliding-up');
      projectEl?.classList.remove('is-open');
      projectEl?.setAttribute('aria-hidden', 'true');
      infoDrawerEl?.classList.remove('is-open');
      states.forEach((s) => s.el.classList.remove('is-center'));
    }

    function enterExpanded(idx) {
      const target = states[idx];
      if (!target) return;
      mode = 'expanded';
      activeIdx = idx;
      setNumberActive(idx < numCount ? idx : -1);
      ringEl?.classList.remove('is-sliding-up');
      projectEl?.classList.remove('is-open');
      projectEl?.setAttribute('aria-hidden', 'true');
      infoDrawerEl?.classList.remove('is-open');
      if (captionTitleEl) captionTitleEl.textContent = target.title;
      captionEl?.classList.add('is-visible');
      states.forEach((s, i) => s.el.classList.toggle('is-center', i === idx));
      syncProjectData(target);
      // Preload high-res image for smooth slide-up transition
      const pre = new Image();
      pre.src = `https://drive.google.com/thumbnail?id=${target.photo.id}&sz=w1400`;
    }

    function enterProject(idx) {
      const targetIdx = idx >= 0 ? idx : 0;
      const target = states[targetIdx];
      if (!target) return;
      activeIdx = targetIdx;
      mode = 'project';
      setNumberActive(targetIdx < numCount ? targetIdx : -1);
      syncProjectData(target);
      captionEl?.classList.remove('is-visible');
      ringEl?.classList.add('is-sliding-up');
      projectEl?.classList.add('is-open');
      projectEl?.setAttribute('aria-hidden', 'false');
    }

    function updateAutoToggleUi() {
      if (!autoBtn) return;
      autoBtn.textContent = autoPlay ? 'Auto' : 'Paused';
      autoBtn.classList.toggle('is-active', autoPlay);
    }

    autoBtn?.addEventListener('click', () => {
      autoPlay = !autoPlay;
      updateAutoToggleUi();
      if (autoPlay && mode !== 'ring') enterRing();
    });

    numBtns.forEach((btn, i) => {
      btn.addEventListener('click', () => {
        autoPlay = false;
        updateAutoToggleUi();
        if (mode === 'expanded' && activeIdx === i) {
          enterProject(i);
        } else {
          enterExpanded(i);
        }
      });
    });

    states.forEach((st) => {
      st.el.addEventListener('click', () => {
        autoPlay = false;
        updateAutoToggleUi();
        if (mode === 'expanded' && activeIdx === st.idx) {
          enterProject(st.idx);
        } else {
          enterExpanded(st.idx);
        }
      });
    });

    openProjBtn?.addEventListener('click', () => {
      autoPlay = false;
      updateAutoToggleUi();
      enterProject(activeIdx);
    });

    infoBtn?.addEventListener('click', () => {
      autoPlay = false;
      updateAutoToggleUi();
      infoDrawerEl?.classList.toggle('is-open');
    });

    backToRingBtn?.addEventListener('click', () => {
      autoPlay = false;
      updateAutoToggleUi();
      enterRing();
    });

    // Calm 32s rhythm loop: rotate (0-12s) -> expand #1 (12-15.2s) -> ring (15.2-16.8s)
    // -> expand #2 (16.8-19s) -> slide-up Project View (19-23.5s) -> ring (23.5-24.8s)
    // -> expand #3 (24.8-27.8s) -> ring (27.8-28.8s) -> expand #4 (28.8-31.4s) -> ring
    function applyAutoChoreography(t) {
      const cyc = t % 32.5;
      if (cyc < 10.5) {
        if (mode !== 'ring') enterRing();
      } else if (cyc < 13.8) {
        if (mode !== 'expanded' || activeIdx !== 0) enterExpanded(0);
      } else if (cyc < 15.3) {
        if (mode !== 'ring') enterRing();
      } else if (cyc < 17.5) {
        if (mode !== 'expanded' || activeIdx !== 1) enterExpanded(1);
      } else if (cyc < 22.2) {
        if (mode !== 'project' || activeIdx !== 1) enterProject(1);
      } else if (cyc < 23.8) {
        if (mode !== 'ring') enterRing();
      } else if (cyc < 26.8) {
        if (mode !== 'expanded' || activeIdx !== 2) enterExpanded(2);
      } else if (cyc < 28.0) {
        if (mode !== 'ring') enterRing();
      } else if (cyc < 30.8) {
        if (mode !== 'expanded' || activeIdx !== 3) enterExpanded(3);
      } else {
        if (mode !== 'ring') enterRing();
      }
    }

    let lastTs = performance.now();
    function tick(now) {
      if (!document.body.contains(stage)) {
        csRaf = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (autoPlay) {
        cycleClock += dt;
        applyAutoChoreography(cycleClock);
      }

      if (mode === 'ring' && !reducedMotion) {
        orbitAngle += dt * 0.13;
      }

      const sw = stage.clientWidth || 800;
      const sh = stage.clientHeight || 540;
      const cx = sw * 0.5;
      const cy = sh * 0.5;
      const scaleFactor = Math.max(0.68, Math.min(1.12, sw / 960));
      const rx = Math.min(sw * 0.34, 340);
      const ry = Math.min(sh * 0.33, 205);
      const centerW = Math.min(sw * 0.52, 420);
      const centerH = Math.min(sh * 0.62, 390);
      const damp = reducedMotion ? 1 : 1 - Math.exp(-6.2 * dt);

      for (const st of states) {
        const isTarget = (mode === 'expanded' || mode === 'project') && st.idx === activeIdx;
        const pushed = (mode === 'expanded' || mode === 'project') && st.idx !== activeIdx;
        const rFactor = pushed ? 1.48 : 1;

        const tx = isTarget ? cx : cx + Math.cos(st.angle + orbitAngle) * rx * st.rMult * rFactor;
        const ty = isTarget ? cy : cy + Math.sin(st.angle + orbitAngle) * ry * st.rMult * rFactor;
        const tw = isTarget ? centerW : st.baseW * scaleFactor * (pushed ? 0.92 : 1);
        const th = isTarget ? centerH : st.baseH * scaleFactor * (pushed ? 0.92 : 1);
        const to = pushed ? 0.08 : 1;

        if (!st.seeded) {
          st.x = tx;
          st.y = ty;
          st.w = tw;
          st.h = th;
          st.opacity = to;
          st.seeded = true;
        } else {
          st.x += (tx - st.x) * damp;
          st.y += (ty - st.y) * damp;
          st.w += (tw - st.w) * damp;
          st.h += (th - st.h) * damp;
          st.opacity += (to - st.opacity) * damp;
        }

        st.el.style.width = `${st.w.toFixed(1)}px`;
        st.el.style.height = `${st.h.toFixed(1)}px`;
        st.el.style.opacity = st.opacity.toFixed(3);
        st.el.style.zIndex = isTarget ? '20' : '5';
        st.el.style.transform = `translate3d(${(st.x - st.w / 2).toFixed(1)}px, ${(st.y - st.h / 2).toFixed(1)}px, 0)`;
      }

      csRaf = requestAnimationFrame(tick);
    }

    csRaf = requestAnimationFrame(tick);
  }

  function populateRoomView(key) {
    stopFanCarousel();
    const d = disciplines[key];
    if (!d || !roomView) return;
    roomViewEyebrow.textContent = d.eyebrow;
    roomViewTitle.textContent = d.title;
    roomViewSub.textContent = d.sub;
    if (roomDriveFolderBtn) roomDriveFolderBtn.href = d.driveFolderUrl || 'https://drive.google.com/';
    roomViewScope.innerHTML = d.items.map((item) => `<span class="scope-pill">${item}</span>`).join('');

    if (key === 'photo-editing') {
      renderCreativeSpace(d);
      return;
    }

    if (d.galleryPhotos && d.galleryPhotos.length) {
      roomProjectsGrid.innerHTML = `
        <section class="fan-carousel-section">
          <div class="fan-carousel" id="fanCarousel">
            ${d.galleryPhotos
              .map(
                (photo) => `
              <div class="fan-card">
                ${photo.id ? `<img src="https://drive.google.com/thumbnail?id=${photo.id}&sz=w900" alt="" loading="lazy" draggable="false" />` : `<div class="fan-card__empty"></div>`}
              </div>`
              )
              .join('')}
          </div>
          <div class="fan-controls">
            <button type="button" id="fanPrev" aria-label="Previous">←</button>
            <button type="button" id="fanNext" aria-label="Next">→</button>
          </div>
        </section>`;

      const carousel = document.getElementById('fanCarousel');
      const section = carousel.closest('.fan-carousel-section');
      const cards = Array.from(carousel.querySelectorAll('.fan-card'));
      let activeIndex = 0;

      function updateCarousel() {
        const total = cards.length;
        cards.forEach((card, index) => {
          let offset = (index - activeIndex + total) % total;
          if (offset > Math.floor(total / 2)) offset -= total;

          let position;
          if (offset === 0) position = 'active';
          else if (offset === 1) position = 'right-1';
          else if (offset === 2) position = 'right-2';
          else if (offset === 3) position = 'right-3';
          else if (offset === -1) position = 'left-1';
          else if (offset === -2) position = 'left-2';
          else position = 'left-3';

          card.className = `fan-card ${position}`;
        });
      }

      function nextSlide() {
        activeIndex = (activeIndex + 1) % cards.length;
        updateCarousel();
      }

      function previousSlide() {
        activeIndex = (activeIndex - 1 + cards.length) % cards.length;
        updateCarousel();
      }

      function stopAutoPlay() {
        if (fanTimer !== null) {
          clearInterval(fanTimer);
          fanTimer = null;
        }
      }

      function startAutoPlay() {
        stopAutoPlay();
        fanTimer = setInterval(nextSlide, 2400);
      }

      section.querySelector('#fanNext')?.addEventListener('click', () => {
        nextSlide();
        startAutoPlay();
      });

      section.querySelector('#fanPrev')?.addEventListener('click', () => {
        previousSlide();
        startAutoPlay();
      });

      cards.forEach((card, idx) => {
        card.addEventListener('click', () => {
          activeIndex = idx;
          updateCarousel();
          startAutoPlay();
        });
      });

      fanVisHandler = () => {
        if (document.hidden) stopAutoPlay();
        else startAutoPlay();
      };
      document.addEventListener('visibilitychange', fanVisHandler);

      fanKeyHandler = (event) => {
        if (!roomView.classList.contains('is-open')) return;
        if (event.key === 'ArrowRight') {
          nextSlide();
          startAutoPlay();
        }
        if (event.key === 'ArrowLeft') {
          previousSlide();
          startAutoPlay();
        }
      };
      document.addEventListener('keydown', fanKeyHandler);

      updateCarousel();
      startAutoPlay();
      return;
    }

    // Video Editing & Motion Graphics: GSAP 3D Fly-In Projects
    // Slide 1: 6 videos (full-width 3x2 horizontal grid, no details)
    // Slide 2: 3 videos (full-width stacked cards, no details)
    const allProjects = d.projects || [];
    const slide1 = allProjects.slice(0, 6);
    const slide2 = allProjects.slice(6, 9);

    const renderMediaCard = (p, idx, extraClass = 'proj-card proj-card--media') =>
      p.id
        ? `
        <article class="${extraClass}">
          <div class="proj-card__thumb">
            <video src="videos/v${idx + 1}.mp4" poster="https://drive.google.com/thumbnail?id=${p.id}&sz=w900" autoplay muted loop playsinline preload="auto"></video>
          </div>
        </article>`
        : `
        <article class="proj-card">
          <div>
            <div class="proj-card__meta">${p.meta}</div>
            <h4 class="proj-card__title">${p.title}</h4>
            <p class="proj-card__desc">${p.desc}</p>
            <div class="proj-card__tags">${p.tags.map((t) => `<span>${t}</span>`).join('')}</div>
          </div>
          <a class="proj-card__link" href="${p.driveUrl}" target="_blank" rel="noopener noreferrer">
            <span>Open Folder</span>
            <span aria-hidden="true">↗</span>
          </a>
        </article>`;

    roomProjectsGrid.innerHTML = `
      <div class="proj-stage" id="projStage">
        <h4 class="proj-heading" id="projHeading">PROJECTS.</h4>
        <div class="proj-grid" id="projGrid">
          ${slide1.map((p, idx) => renderMediaCard(p, idx)).join('')}
        </div>
        ${
          slide2.length
            ? `<div class="proj-stack" id="projStack">
                ${slide2.map((p, idx) => renderMediaCard(p, idx + 6, 'proj-stack__card')).join('')}
              </div>`
            : ''
        }
      </div>`;

    roomProjectsGrid.querySelectorAll('video').forEach((vid) => {
      vid.muted = true;
      vid.loop = true;
      vid.addEventListener('loadedmetadata', () => {
        if (vid.videoWidth && vid.videoHeight && vid.videoWidth < vid.videoHeight) {
          vid.classList.add('is-rotated');
        }
        const p = vid.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      });
      const p = vid.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    });
  }

  function playProjectsFlyIn() {
    const stage = document.getElementById('projStage');
    const heading = document.getElementById('projHeading');
    const cards = Array.from(document.querySelectorAll('#projGrid .proj-card'));
    if (!stage || !cards.length) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || typeof window.gsap === 'undefined') {
      if (window.gsap) {
        window.gsap.fromTo(cards, { opacity: 0 }, { opacity: 1, duration: 0.6, stagger: 0.08 });
      }
      return;
    }

    const gsap = window.gsap;
    if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);

    const isMobile = window.innerWidth < 700;
    const spreadX = isMobile ? 60 : 190;
    const swoopX = isMobile ? 90 : 280;
    const swoopY = isMobile ? 45 : 130;

    // Phase 1 initial state: tiny, far away near the center, scattered in Z depth
    cards.forEach((card, i) => {
      const mid = (cards.length - 1) / 2;
      gsap.set(card, {
        x: (mid - i) * (spreadX * 0.45),
        y: (i % 2 === 0 ? -1 : 1) * 18,
        z: -650 - (i % 3) * 110,
        scale: 0.06,
        opacity: 0,
        rotateX: (i % 2 === 0 ? 1 : -1) * 14,
        rotateY: (mid - i) * 6,
        filter: isMobile ? 'none' : 'blur(6px)',
      });
    });

    flyInTl = gsap.timeline({
      scrollTrigger: window.ScrollTrigger
        ? {
            trigger: stage,
            scroller: roomView,
            start: 'top 95%',
            once: true,
          }
        : undefined,
    });

    if (heading) {
      flyInTl.fromTo(heading, { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0);
    }

    // Phase 1 (~1.0s): appear tiny in deep center
    flyInTl.to(
      cards,
      {
        opacity: 0.95,
        scale: 0.14,
        duration: FLY_IN_CONFIG.phase1Duration,
        stagger: 0.06,
        ease: 'power2.out',
      },
      0
    );

    // Phase 2 (~1.5s): rush toward camera on curved, different paths with tilt & motion blur
    cards.forEach((card, i) => {
      const dirX = i % 2 === 0 ? -1 : 1;
      const dirY = i < 3 ? -0.4 : 0.85;
      flyInTl.to(
        card,
        {
          x: dirX * swoopX * (0.75 + (i % 3) * 0.25),
          y: dirY * swoopY,
          z: isMobile ? 120 : 280,
          scale: isMobile ? 1.08 : 1.32,
          rotateX: dirY * -18,
          rotateY: dirX * 22,
          filter: isMobile ? 'none' : 'blur(3px)',
          duration: FLY_IN_CONFIG.phase2Duration,
          ease: 'power2.inOut',
        },
        FLY_IN_CONFIG.phase1Duration * 0.65 + i * 0.08
      );
    });

    // Phase 3 (~1.5s): pull back & settle left-to-right, top-to-bottom into 3-col grid
    flyInTl.to(
      cards,
      {
        x: 0,
        y: 0,
        z: 0,
        scale: 1,
        rotateX: 0,
        rotateY: 0,
        opacity: 1,
        filter: 'blur(0px)',
        duration: FLY_IN_CONFIG.phase3Duration,
        stagger: FLY_IN_CONFIG.stagger,
        ease: 'power3.out',
        clearProps: 'filter',
      },
      FLY_IN_CONFIG.phase1Duration + FLY_IN_CONFIG.phase2Duration * 0.72
    );
  }

  // Floating Crimson Embers Canvas inside #roomView
  const roomEmbersCanvas = document.getElementById('roomEmbers');
  let embersRaf = null;

  function startEmbers() {
    if (!roomEmbersCanvas) return;
    const ctx = roomEmbersCanvas.getContext('2d');
    const resize = () => {
      roomEmbersCanvas.width = window.innerWidth;
      roomEmbersCanvas.height = window.innerHeight;
    };
    resize();
    const isMobile = window.innerWidth < 700;
    const pCount = isMobile ? FLY_IN_CONFIG.mobileParticleCount : FLY_IN_CONFIG.particleCount;
    const oCount = isMobile ? FLY_IN_CONFIG.mobileOrbCount : FLY_IN_CONFIG.orbCount;

    const sparks = Array.from({ length: pCount }, () => {
      const depth = Math.random(); // 0 = far/sharp, 1 = near/larger & blurred
      return {
        x: Math.random() * roomEmbersCanvas.width,
        y: Math.random() * roomEmbersCanvas.height,
        r: depth > 0.72 ? 3 + depth * 3.5 : 0.8 + depth * 1.6,
        near: depth > 0.72,
        vx: (Math.random() - 0.5) * (0.25 + depth * 0.45),
        vy: -(0.18 + depth * 0.75),
        a: 0.25 + depth * 0.65,
      };
    });

    const orbs = Array.from({ length: oCount }, (_, i) => ({
      x: Math.random() * roomEmbersCanvas.width,
      y: Math.random() * roomEmbersCanvas.height,
      r: isMobile ? 22 : 28 + Math.random() * 24,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -(0.12 + Math.random() * 0.22),
      phase: i * 1.3,
    }));

    function drawEmbers(t) {
      ctx.clearRect(0, 0, roomEmbersCanvas.width, roomEmbersCanvas.height);

      for (const o of orbs) {
        o.x += o.vx;
        o.y += o.vy;
        if (o.y < -60) {
          o.y = roomEmbersCanvas.height + 60;
          o.x = Math.random() * roomEmbersCanvas.width;
        }
        const pulse = 0.1 + 0.08 * Math.sin(t * 0.0018 + o.phase);
        const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
        g.addColorStop(0, `rgba(${FLY_IN_CONFIG.colors.orb}, ${pulse})`);
        g.addColorStop(1, `rgba(${FLY_IN_CONFIG.colors.orb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -20) {
          s.y = roomEmbersCanvas.height + 20;
          s.x = Math.random() * roomEmbersCanvas.width;
        }
        if (s.near) {
          const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.2);
          g.addColorStop(0, `rgba(${FLY_IN_CONFIG.colors.emberNear}, ${s.a})`);
          g.addColorStop(1, `rgba(${FLY_IN_CONFIG.colors.emberNear}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${FLY_IN_CONFIG.colors.emberFar}, ${s.a})`;
          ctx.fill();
        }
      }
      embersRaf = requestAnimationFrame(drawEmbers);
    }
    cancelAnimationFrame(embersRaf);
    embersRaf = requestAnimationFrame(drawEmbers);
  }

  function stopEmbers() {
    cancelAnimationFrame(embersRaf);
    embersRaf = null;
  }

  function openRoomView(key, sourceDoorEl) {
    if (key === 'video-editing') {
      if (sourceDoorEl && doorsStage && doorsSec) {
        const stageRect = doorsStage.getBoundingClientRect();
        const doorRect = sourceDoorEl.getBoundingClientRect();
        const ox = ((doorRect.left + doorRect.width / 2 - stageRect.left) / stageRect.width) * 100;
        const oy = ((doorRect.top + doorRect.height * 0.55 - stageRect.top) / stageRect.height) * 100;
        doorsStage.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;
        sourceDoorEl.classList.add('entering');
        doorsSec.classList.add('through');
        passageVeil?.classList.add('is-active');
        setTimeout(() => {
          window.location.href = 'video-editing.html?v=20';
        }, 700);
      } else {
        window.location.href = 'video-editing.html?v=20';
      }
      return;
    }
    roomView?.classList.toggle('is-white-theme', key === 'photo-editing');
    populateRoomView(key);
    if (key !== 'photo-editing') startEmbers();
    else stopEmbers();
    if (sourceDoorEl && doorsStage && doorsSec) {
      const stageRect = doorsStage.getBoundingClientRect();
      const doorRect = sourceDoorEl.getBoundingClientRect();
      const ox = ((doorRect.left + doorRect.width / 2 - stageRect.left) / stageRect.width) * 100;
      const oy = ((doorRect.top + doorRect.height * 0.55 - stageRect.top) / stageRect.height) * 100;
      doorsStage.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;

      sourceDoorEl.classList.add('entering');
      doorsSec.classList.add('through');
      passageVeil?.classList.add('is-active');

      setTimeout(() => {
        roomView.classList.add('is-open');
        roomView.setAttribute('aria-hidden', 'false');
        roomView.scrollTop = 0;
        document.body.style.overflow = 'hidden';
        if (key === 'video-editing' || key === 'motion-graphics') {
          playProjectsFlyIn();
        }
      }, 950);
    } else {
      passageVeil?.classList.add('is-active');
      roomView.classList.add('is-open');
      roomView.setAttribute('aria-hidden', 'false');
      roomView.scrollTop = 0;
      document.body.style.overflow = 'hidden';
      if (key === 'video-editing' || key === 'motion-graphics') {
        playProjectsFlyIn();
      }
    }
  }

  function closeRoomView() {
    if (!roomView?.classList.contains('is-open')) return;
    stopFanCarousel();
    stopEmbers();
    roomView.classList.remove('is-open');
    roomView.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    setTimeout(() => {
      passageVeil?.classList.remove('is-active');
      doorsSec?.classList.remove('through', 'focus');
      doorways.forEach((d) => d.classList.remove('entering', 'on'));
    }, 260);
  }

  roomBackBtn?.addEventListener('click', closeRoomView);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeRoomView();
      closeAllModals();
      closeMenu();
    }
  });

  function openModal(modal) {
    if (!modal) return;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
  }
  function closeAllModals() {
    document.querySelectorAll('.modal').forEach((m) => {
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
    });
  }

  document.querySelectorAll('[data-close-modal]').forEach((el) => el.addEventListener('click', closeAllModals));

  document.querySelectorAll('[data-door-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenu();
      const sourceDoor = btn.classList.contains('doorway') ? btn : null;
      openRoomView(btn.dataset.doorOpen, sourceDoor);
    });
  });

  // 8. Ability Card Modal (Loader -> Ornate Collectible Card + 3D Tilt)
  const abilityBtn = document.getElementById('abilityBtn');
  const abilityModal = document.getElementById('abilityModal');
  const abilityLoader = document.getElementById('abilityLoader');
  const abilityLoaderBar = document.getElementById('abilityLoaderBar');
  const abilityLoaderPct = document.getElementById('abilityLoaderPct');
  const abilityCardWrap = document.getElementById('abilityCardWrap');
  const tcgCard = document.getElementById('tcgCard');
  let abilityTimer = null;
  let rotX = 0;
  let rotY = 0;
  let targetRotX = 0;
  let targetRotY = 0;
  let spinStartX = 0;
  let spinStartY = 0;
  let startRotX = 0;
  let startRotY = 0;
  let isSpinningCard = false;
  let spinRaf = null;

  function tickCardRotation() {
    rotX += (targetRotX - rotX) * 0.12;
    rotY += (targetRotY - rotY) * 0.12;
    if (tcgCard) {
      tcgCard.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
    }
    if (Math.abs(targetRotX - rotX) > 0.05 || Math.abs(targetRotY - rotY) > 0.05 || isSpinningCard) {
      spinRaf = requestAnimationFrame(tickCardRotation);
    } else {
      spinRaf = null;
    }
  }

  function startSpinLoop() {
    if (!spinRaf) spinRaf = requestAnimationFrame(tickCardRotation);
  }

  function openAbilityCardFlow() {
    if (!abilityModal) return;
    clearInterval(abilityTimer);
    cancelAnimationFrame(spinRaf);
    spinRaf = null;
    rotX = 0;
    rotY = 0;
    targetRotX = 0;
    targetRotY = 0;
    if (tcgCard) tcgCard.style.transform = 'rotateX(0deg) rotateY(0deg)';
    if (abilityLoader) abilityLoader.hidden = false;
    if (abilityCardWrap) abilityCardWrap.classList.remove('is-visible');
    if (abilityLoaderBar) abilityLoaderBar.style.transform = 'scaleX(0)';
    if (abilityLoaderPct) abilityLoaderPct.textContent = '0%';
    openModal(abilityModal);

    let pct = 0;
    abilityTimer = setInterval(() => {
      pct = Math.min(100, pct + Math.floor(Math.random() * 14 + 9));
      if (abilityLoaderBar) abilityLoaderBar.style.transform = `scaleX(${pct / 100})`;
      if (abilityLoaderPct) abilityLoaderPct.textContent = `${pct}%`;
      if (pct >= 100) {
        clearInterval(abilityTimer);
        setTimeout(() => {
          if (abilityLoader) abilityLoader.hidden = true;
          if (abilityCardWrap) abilityCardWrap.classList.add('is-visible');
        }, 180);
      }
    }, 35);
  }

  abilityBtn?.addEventListener('click', openAbilityCardFlow);
  document.querySelector('.fig__img')?.addEventListener('click', openAbilityCardFlow);

  const abilityBackdrop = document.getElementById('abilityBackdrop');
  let didDragCard = false;

  abilityModal?.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.tcg-close') || !abilityCardWrap?.classList.contains('is-visible')) return;
    isSpinningCard = true;
    didDragCard = false;
    spinStartX = e.clientX;
    spinStartY = e.clientY;
    startRotX = targetRotX;
    startRotY = targetRotY;
    abilityCardWrap?.classList.add('is-dragging');
    startSpinLoop();
  });

  window.addEventListener('pointermove', (e) => {
    if (isSpinningCard) {
      const dx = e.clientX - spinStartX;
      const dy = e.clientY - spinStartY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) didDragCard = true;
      targetRotY = startRotY + dx * 0.22;
      targetRotX = Math.max(-40, Math.min(40, startRotX - dy * 0.14));
      startSpinLoop();
      return;
    }
    if (tcgCard && abilityCardWrap?.classList.contains('is-visible')) {
      const r = tcgCard.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      tcgCard.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      tcgCard.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    }
  });

  const endCardSpin = (e) => {
    if (!isSpinningCard) return;
    isSpinningCard = false;
    abilityCardWrap?.classList.remove('is-dragging');
    if (!didDragCard && e.target === abilityBackdrop) {
      closeAllModals();
    }
  };

  window.addEventListener('pointerup', endCardSpin);
  window.addEventListener('pointercancel', endCardSpin);

  // 9. 5-Step Hire Me Modal
  const hireModal = document.getElementById('hireModal');
  const hireStepLabel = document.getElementById('hireStepLabel');
  const hireTitle = document.getElementById('hireTitle');
  const hireBody = document.getElementById('hireBody');
  const hireBackBtn = document.getElementById('hireBackBtn');
  const hireNextBtn = document.getElementById('hireNextBtn');

  const hireSteps = [
    {
      label: 'STEP 1 OF 5',
      title: 'What do you need?',
      type: 'options',
      key: 'service',
      options: [
        'Videography',
        'Photography',
        'Video Editing',
        'Graphic Design',
        'Motion Graphics',
        'Live Broadcasting',
        'Event Coverage',
        'Drone Shots',
        'Photo Editing',
      ],
    },
    {
      label: 'STEP 2 OF 5',
      title: 'What is your timeline?',
      type: 'options',
      key: 'timeline',
      options: ['As soon as possible', 'Within 1 month', '1–3 months', 'Flexible'],
    },
    {
      label: 'STEP 3 OF 5',
      title: 'Estimated budget?',
      type: 'options',
      key: 'budget',
      options: ['₹45,000 – ₹90,000', '₹90,000 – ₹2,00,000', '₹2,00,000+', 'Not sure yet'],
    },
    {
      label: 'STEP 4 OF 5',
      title: 'Your name & email',
      type: 'input',
      key: 'contact',
      placeholder: 'e.g. Alex · alex@company.com',
    },
    {
      label: 'STEP 5 OF 5',
      title: 'Anything else to share?',
      type: 'input',
      key: 'notes',
      placeholder: 'Brief overview of your project or goals...',
    },
  ];

  let hireStep = 0;
  const hireAnswers = {};

  function renderHireStep() {
    if (hireStep >= hireSteps.length) {
      hireStepLabel.textContent = 'SENT';
      hireTitle.textContent = 'Thanks! Smit will be in touch.';
      hireBody.innerHTML = `<p class="modal__sub">Your inquiry for <strong>${hireAnswers.service || 'your project'}</strong> has been recorded. Expect a reply within one business day.</p>`;
      hireBackBtn.hidden = true;
      hireNextBtn.querySelector('.pill__text').textContent = 'Done';
      return;
    }

    const s = hireSteps[hireStep];
    hireStepLabel.textContent = s.label;
    hireTitle.textContent = s.title;
    hireBackBtn.hidden = hireStep === 0;
    hireNextBtn.querySelector('.pill__text').textContent = hireStep === hireSteps.length - 1 ? 'Send' : 'Next';

    if (s.type === 'options') {
      const current = hireAnswers[s.key] || s.options[0];
      hireAnswers[s.key] = current;
      hireBody.innerHTML = `<div class="hire-options">${s.options
        .map((opt) => `<button type="button" class="hire-opt ${opt === current ? 'is-selected' : ''}" data-opt="${opt}">${opt}</button>`)
        .join('')}</div>`;
      hireBody.querySelectorAll('.hire-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          hireAnswers[s.key] = btn.dataset.opt;
          renderHireStep();
        });
      });
    } else {
      const val = hireAnswers[s.key] || '';
      hireBody.innerHTML = `<input class="hire-input" type="text" placeholder="${s.placeholder}" value="${val.replace(/"/g, '&quot;')}" />`;
      const input = hireBody.querySelector('input');
      input.addEventListener('input', () => { hireAnswers[s.key] = input.value; });
    }
  }

  document.querySelectorAll('[data-open-hire]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMenu();
      closeAllModals();
      hireStep = 0;
      renderHireStep();
      openModal(hireModal);
    });
  });

  hireBackBtn?.addEventListener('click', () => {
    if (hireStep > 0) {
      hireStep -= 1;
      renderHireStep();
    }
  });

  hireNextBtn?.addEventListener('click', () => {
    if (hireStep >= hireSteps.length) {
      closeAllModals();
      return;
    }
    hireStep += 1;
    renderHireStep();
  });

  // 10. Back to Top & Cookie Banner
  const backToTopBtn = document.getElementById('backToTopBtn');
  window.addEventListener('scroll', () => {
    if (backToTopBtn) backToTopBtn.classList.toggle('is-visible', window.scrollY > 400);
  }, { passive: true });
  backToTopBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  const cookieBanner = document.getElementById('cookieBanner');
  if (localStorage.getItem('smit-cookie') && cookieBanner) cookieBanner.hidden = true;
  document.getElementById('cookieNoBtn')?.addEventListener('click', () => {
    localStorage.setItem('smit-cookie', 'declined');
    if (cookieBanner) cookieBanner.hidden = true;
  });
  document.getElementById('cookieYesBtn')?.addEventListener('click', () => {
    localStorage.setItem('smit-cookie', 'allowed');
    if (cookieBanner) cookieBanner.hidden = true;
  });
})();
