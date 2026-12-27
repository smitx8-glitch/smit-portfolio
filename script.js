(() => {
  const html = document.documentElement;

  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);
  window.addEventListener('load', () => window.scrollTo(0, 0));

  // 0. Originkit Tiles Loader (Forced 1 -> 100% wait in seconds + diagonal wave reveal)
  const preloader = document.getElementById('preloader');
  const tilesGrid = document.getElementById('tilesGrid');
  const tilesCount = document.getElementById('tilesCount');
  const tilesNum = document.getElementById('tilesNum');

  if (preloader && tilesGrid) {
    const WAIT_SECONDS = 1.8; // Forced waiting time in seconds (1% -> 100%)
    const REVEAL_S = 0.55;
    const INK_WINDOW = 0.14;

    const edRand = (seed) => {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };

    const edSeg = (v, a, b) => Math.max(0, Math.min(1, (v - a) / Math.max(0.0001, b - a)));
    const edOutCubic = (x) => 1 - Math.pow(1 - x, 3);
    const edInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const tilePx = Math.max(32, Math.min(w, h) / 7);
    const cols = Math.max(2, Math.round(w / tilePx));
    const rows = Math.max(2, Math.round(h / tilePx));
    const count = cols * rows;

    const rng = edRand(42);
    const order = Array.from({ length: count }, () => rng() * (1 - INK_WINDOW));
    const tileEls = [];
    const paperEls = [];

    for (let i = 0; i < count; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const cell = document.createElement('div');
      cell.className = 'tiles-cell';
      cell.style.left = `${(c * 100) / cols}%`;
      cell.style.top = `${(r * 100) / rows}%`;
      cell.style.width = `calc(${100 / cols}% + 1px)`;
      cell.style.height = `calc(${100 / rows}% + 1px)`;

      const paper = document.createElement('div');
      paper.className = 'tiles-paper';
      cell.appendChild(paper);
      tilesGrid.appendChild(cell);

      tileEls.push(cell);
      paperEls.push(paper);
    }

    let startMs = null;
    let revealed = false;

    function tickTiles(now) {
      if (!startMs) startMs = now;
      const t = (now - startMs) / 1000;
      const progress = Math.min(1, t / WAIT_SECONDS);
      const reveal = progress >= 1 ? Math.min(1, (t - WAIT_SECONDS) / REVEAL_S) : 0;

      for (let i = 0; i < count; i++) {
        paperEls[i].style.opacity = String(1 - edSeg(progress, order[i], order[i] + INK_WINDOW));
        const c = i % cols;
        const r = Math.floor(i / cols);
        const d = 0.5 * (cols > 1 ? c / (cols - 1) : 0) + 0.5 * (rows > 1 ? (rows - 1 - r) / (rows - 1) : 0);
        const e = edInOutCubic(edSeg(reveal, d * 0.55, d * 0.55 + 0.45));
        tileEls[i].style.transform = `scale(${1 - e})`;
      }

      const pct = Math.max(1, Math.min(100, Math.round(progress * 100)));
      if (tilesNum && tilesNum.textContent !== String(pct)) {
        tilesNum.textContent = String(pct);
      }
      if (tilesCount) {
        tilesCount.style.opacity = String(edOutCubic(edSeg(t, 0.08, 0.6)) * (1 - edSeg(reveal, 0, 0.15)));
      }

      if (reveal >= 1) {
        if (!revealed) {
          revealed = true;
          document.body.classList.add('ready');
          preloader.classList.add('is-done');
        }
        return;
      }
      requestAnimationFrame(tickTiles);
    }

    requestAnimationFrame(tickTiles);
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
      driveFolderUrl: 'https://drive.google.com/drive/folders/smit-video-editing',
      items: [
        'Narrative assembly & pacing',
        'Color correction & cinematic grading',
        'Sound design & audio mastering',
        'Short-form reels & YouTube cuts',
        'Multi-aspect ratio exports',
      ],
      projects: [
        {
          meta: '2026 · COMMERCIAL CUT',
          title: 'Brand Documentary & Highlight Cut',
          desc: 'Tightly paced story edit with custom sound design and filmic color grade.',
          tags: ['Premiere Pro', 'DaVinci Resolve'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-ve-documentary',
        },
        {
          meta: '2026 · SHORT-FORM',
          title: 'High-Retention Social Reels Pack',
          desc: 'Fast-cut vertical edits engineered for Instagram Reels and YouTube Shorts.',
          tags: ['Reels', 'Pacing'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-ve-reels',
        },
        {
          meta: '2026 · MUSIC VIDEO',
          title: 'Rhythm-Synced Performance Edit',
          desc: 'Beat-matched multi-cam performance cut with speed ramps and halation.',
          tags: ['Multi-Cam', 'Color'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-ve-music',
        },
        {
          meta: '2025 · AFTERMOVIE',
          title: 'Live Festival Recap Film',
          desc: 'High-energy crowd and stage montage mixed with live stems.',
          tags: ['Aftermovie', 'Sound Design'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-ve-aftermovie',
        },
        {
          meta: '2025 · YOUTUBE',
          title: 'Creator Long-Form Retention Edit',
          desc: 'Clean narrative pacing, B-roll layering, and custom audio mastering.',
          tags: ['YouTube', 'Storytelling'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-ve-youtube',
        },
        {
          meta: '2025 · COLOR',
          title: 'DaVinci Resolve Showreel Grade',
          desc: 'Film-emulation color pipeline matching A-cam and drone footage.',
          tags: ['DaVinci', 'Grading'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-ve-color',
        },
      ],
    },
    'graphic-design': {
      eyebrow: '03 · GRAPHIC DESIGN',
      title: 'Graphic Design',
      sub: 'Visual content true to the brand',
      driveFolderUrl: 'https://drive.google.com/drive/folders/smit-graphic-design',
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
      driveFolderUrl: 'https://drive.google.com/drive/folders/smit-motion-graphics',
      items: [
        'Kinetic typography & title sequences',
        'Logo reveals & brand stings',
        'Lower thirds & broadcast packages',
        '3D / 2.5D compositing',
        'Smooth seamless transitions',
      ],
      projects: [
        {
          meta: '2026 · TITLE SEQUENCE',
          title: 'Showreel & Kinetic Type Package',
          desc: 'Custom After Effects typography, lower thirds, and brand stings.',
          tags: ['After Effects', 'Kinetic Type'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-mg-showreel',
        },
        {
          meta: '2026 · EXPLAINER',
          title: 'Product Launch Motion Teaser',
          desc: 'High-energy 30-second motion teaser for product announcements.',
          tags: ['Motion', '3D'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-mg-teaser',
        },
        {
          meta: '2026 · BROADCAST',
          title: 'Live Stream Overlay Pack',
          desc: 'Animated lower thirds, stingers, and countdown scenes.',
          tags: ['Broadcast', 'HUD'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-mg-broadcast',
        },
        {
          meta: '2025 · LOGO STING',
          title: '3D Metallic Logo Reveal',
          desc: 'Lighting-driven 3D emblem intro with custom sound design.',
          tags: ['3D', 'Sound'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-mg-logo',
        },
        {
          meta: '2025 · SOCIAL REELS',
          title: 'Animated Lyric & Hook Kit',
          desc: 'Fast-paced kinetic captions and seamless whip transitions.',
          tags: ['Reels', 'Transitions'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-mg-reels',
        },
        {
          meta: '2025 · VFX',
          title: 'Screen Replacement & Tracking',
          desc: 'Clean 3D camera tracking and compositing for commercial spots.',
          tags: ['VFX', 'Compositing'],
          driveUrl: 'https://drive.google.com/drive/folders/smit-mg-vfx',
        },
      ],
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
      driveFolderUrl: 'https://drive.google.com/drive/folders/1aU9WPO1FzoBNl4vIiCHMqKe2RqqwCGIm?usp=sharing',
      items: [
        'RAW color grading & tone matching',
        'Skin & product retouching',
        'Composite & background cleanup',
        'Consistent presets across galleries',
        'Print & web-optimized exports',
      ],
      galleryPhotos: [
        { id: '12oAvlUUCHPdtVjHYHC1OllfidOFgWRke', name: 'AB7785.jpg' },
        { id: '1jkRAQJZ_wpTBFLaxTHF6nOJDw5pk2LO-', name: 'ab8526.png' },
        { id: '10fKgrH0zfHGDhTyGCLpmRKiPgrN-vucF', name: 'AB8978.jpg' },
        { id: '1Gu0FGYeVCJQoU7jYdtARQsbDVGnghgbp', name: 'AB9472.jpg' },
        { id: '16BoRmJ_wYfuwuz15rkBk-WUeH8rvO8Zg', name: 'AC 9119.png' },
      ],
    },
  };

  const doorsSec = document.getElementById('works');
  const doorways = Array.from(document.querySelectorAll('.doorway'));

  if (doorsSec) {
    const doorsObs = new IntersectionObserver((entries) => {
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

  function stopFanCarousel() {
    clearInterval(fanTimer);
    fanTimer = null;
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

  function populateRoomView(key) {
    stopFanCarousel();
    const d = disciplines[key];
    if (!d || !roomView) return;
    roomViewEyebrow.textContent = d.eyebrow;
    roomViewTitle.textContent = d.title;
    roomViewSub.textContent = d.sub;
    if (roomDriveFolderBtn) roomDriveFolderBtn.href = d.driveFolderUrl || 'https://drive.google.com/';
    roomViewScope.innerHTML = d.items.map((item) => `<span class="scope-pill">${item}</span>`).join('');

    if (d.galleryPhotos && d.galleryPhotos.length) {
      roomProjectsGrid.innerHTML = `
        <section class="fan-carousel-section">
          <div class="fan-carousel" id="fanCarousel">
            ${d.galleryPhotos
              .map(
                (photo) => `
              <div class="fan-card">
                ${photo.id ? `<img src="https://drive.google.com/thumbnail?id=${photo.id}&sz=w900" alt="${photo.name}" loading="lazy" draggable="false" />` : `<div class="fan-card__empty"></div>`}
                <span class="fan-card__label">${photo.name}</span>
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
    roomProjectsGrid.innerHTML = `
      <div class="proj-stage" id="projStage">
        <h4 class="proj-heading" id="projHeading">PROJECTS.</h4>
        <div class="proj-grid" id="projGrid">
          ${(d.projects || [])
            .map(
              (p) => `
            <article class="proj-card">
              <div>
                <div class="proj-card__meta">${p.meta}</div>
                <h4 class="proj-card__title">${p.title}</h4>
                <p class="proj-card__desc">${p.desc}</p>
                <div class="proj-card__tags">${p.tags.map((t) => `<span>${t}</span>`).join('')}</div>
              </div>
              <a class="proj-card__link" href="${p.driveUrl}" target="_blank" rel="noopener noreferrer">
                <span>Open in Google Drive</span>
                <span aria-hidden="true">↗</span>
              </a>
            </article>`
            )
            .join('')}
        </div>
      </div>`;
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
    populateRoomView(key);
    startEmbers();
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
    passageVeil?.classList.remove('is-active');
    doorsSec?.classList.remove('through', 'focus');
    doorways.forEach((d) => d.classList.remove('entering', 'on'));
    document.body.style.overflow = '';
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
