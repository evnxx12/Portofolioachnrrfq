document.addEventListener('DOMContentLoaded', () => {
    const reducedMotionQuery = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const finePointerQuery = window.matchMedia
        ? window.matchMedia('(pointer: fine)')
        : null;

    function isMotionDisabled() {
        return (
            Boolean(reducedMotionQuery && reducedMotionQuery.matches) ||
            document.documentElement.classList.contains('motion-paused')
        );
    }

    const header = document.querySelector('.header');
    const menuToggle = document.getElementById('menu-toggle');
    const navLinks = document.getElementById('nav-links');
    const allNavLinks = document.querySelectorAll('.nav-link');

    function setMenuOpen(isOpen, restoreFocus = false) {
        if (!menuToggle || !navLinks) return;
        navLinks.classList.toggle('active', isOpen);
        menuToggle.setAttribute('aria-expanded', String(isOpen));
        menuToggle.setAttribute('aria-label', isOpen ? 'Tutup Menu Navigasi' : 'Buka Menu Navigasi');
        if (!isOpen && restoreFocus) {
            menuToggle.focus();
        }
    }

    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = !navLinks.classList.contains('active');
            setMenuOpen(willOpen);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && navLinks.classList.contains('active')) {
                setMenuOpen(false, true);
            }
        });

        document.addEventListener('click', (e) => {
            if (navLinks.classList.contains('active') && header && !header.contains(e.target)) {
                setMenuOpen(false);
            }
        });
    }

    allNavLinks.forEach((link) => {
        link.addEventListener('click', () => setMenuOpen(false));
    });

    // Global pause control for continuous background and ticker animations.
    const motionToggleBtn = document.getElementById('motion-toggle-btn');
    const bgShapes = document.querySelectorAll('.bg-shape');

    if (motionToggleBtn) {
        motionToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const paused = document.documentElement.classList.toggle('motion-paused');
            motionToggleBtn.setAttribute('aria-pressed', String(paused));
            motionToggleBtn.setAttribute(
                'aria-label',
                paused ? 'Putar animasi latar' : 'Jeda animasi latar'
            );
            motionToggleBtn.setAttribute(
                'title',
                paused ? 'Putar kembali animasi latar' : 'Jeda animasi latar'
            );

            if (paused) {
                bgShapes.forEach((shape) => {
                    shape.style.setProperty('--px', '0px');
                    shape.style.setProperty('--py', '0px');
                });
            }
        });
    }

    // Keep the active navbar indicator synced with the visible section.
    const sections = document.querySelectorAll('main section[id]');
    if ('IntersectionObserver' in window && sections.length > 0) {
        const navObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    const id = entry.target.getAttribute('id');
                    allNavLinks.forEach((link) => {
                        const isMatch = link.getAttribute('href') === `#${id}`;
                        link.classList.toggle('active', isMatch);
                        if (isMatch) {
                            link.setAttribute('aria-current', 'page');
                        } else {
                            link.removeAttribute('aria-current');
                        }
                    });
                });
            },
            { rootMargin: '-35% 0px -55% 0px' }
        );

        sections.forEach((section) => navObserver.observe(section));
    }

    // Marquee pause/play control so continuous motion can always be stopped.
    const marqueeStrip = document.getElementById('marquee-strip');
    const marqueeToggle = document.getElementById('marquee-toggle');

    if (marqueeStrip && marqueeToggle) {
        marqueeToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            const isPaused = marqueeStrip.classList.toggle('is-paused');
            marqueeToggle.setAttribute('aria-pressed', String(isPaused));
            marqueeToggle.setAttribute(
                'aria-label',
                isPaused ? 'Lanjutkan teks berjalan' : 'Jeda teks berjalan'
            );
        });
    }

    const btnCopy = document.getElementById('btn-copy');
    const emailAddress = document.getElementById('email-address');
    const copyStatus = document.getElementById('copy-status');

    function copyTextFallback(text) {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(helper);
        return ok;
    }

    function announceCopy(message) {
        if (!copyStatus) return;
        copyStatus.textContent = '';
        requestAnimationFrame(() => {
            copyStatus.textContent = message;
        });
    }

    if (btnCopy && emailAddress) {
        let copyTimer = null;
        const originalHTML = btnCopy.innerHTML;

        btnCopy.addEventListener('click', async (e) => {
            e.stopPropagation();
            const emailText = emailAddress.textContent.trim();
            let copied = false;

            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(emailText);
                    copied = true;
                } else {
                    copied = copyTextFallback(emailText);
                }
            } catch {
                copied = copyTextFallback(emailText);
            }

            if (copyTimer) clearTimeout(copyTimer);

            if (copied) {
                btnCopy.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Disalin!';
                btnCopy.classList.add('copied');
                announceCopy(`Alamat email ${emailText} disalin ke papan klip.`);

                const rect = btnCopy.getBoundingClientRect();
                createGeometricBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 8);

                copyTimer = setTimeout(() => {
                    btnCopy.innerHTML = originalHTML;
                    btnCopy.classList.remove('copied');
                }, 2200);
            } else {
                announceCopy(`Gagal menyalin otomatis. Email: ${emailText}`);
            }
        });
    }

    const scrollTopBtn = document.getElementById('scroll-top-btn');
    const supportsCssScrollTimeline =
        typeof CSS !== 'undefined' &&
        typeof CSS.supports === 'function' &&
        CSS.supports('animation-timeline: scroll()');

    // Frame-rate-independent damped scroll for desktop mouse wheels and anchor jumps.
    const smoothScrollState = {
        active: false,
        currentY: window.scrollY,
        targetY: window.scrollY,
        rafId: 0,
        lastTime: 0
    };

    const bgParallaxState = {
        currentX: 0,
        currentY: 0,
        targetX: 0,
        targetY: 0,
        rafId: 0
    };

    function getMaxScroll() {
        return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function clampScroll(y) {
        return Math.min(getMaxScroll(), Math.max(0, y));
    }

    function renderBackgroundParallax() {
        if (isMotionDisabled() || bgShapes.length === 0) return;
        const scrollShift = window.scrollY * 0.06;

        bgShapes.forEach((shape) => {
            const depth = parseFloat(shape.getAttribute('data-depth') || '0.02');
            const px = bgParallaxState.currentX * depth * 640;
            const py =
                bgParallaxState.currentY * depth * 640 -
                scrollShift * Math.sign(depth || 1) * 0.35;
            shape.style.setProperty('--px', `${px.toFixed(1)}px`);
            shape.style.setProperty('--py', `${py.toFixed(1)}px`);
        });
    }

    function tickBackgroundParallax() {
        bgParallaxState.rafId = 0;
        if (isMotionDisabled()) return;

        bgParallaxState.currentX += (bgParallaxState.targetX - bgParallaxState.currentX) * 0.12;
        bgParallaxState.currentY += (bgParallaxState.targetY - bgParallaxState.currentY) * 0.12;
        renderBackgroundParallax();

        if (
            Math.abs(bgParallaxState.targetX - bgParallaxState.currentX) > 0.001 ||
            Math.abs(bgParallaxState.targetY - bgParallaxState.currentY) > 0.001
        ) {
            bgParallaxState.rafId = requestAnimationFrame(tickBackgroundParallax);
        }
    }

    function stopSmoothScroll() {
        if (smoothScrollState.rafId) {
            cancelAnimationFrame(smoothScrollState.rafId);
            smoothScrollState.rafId = 0;
        }
        smoothScrollState.active = false;
        smoothScrollState.currentY = window.scrollY;
        smoothScrollState.targetY = window.scrollY;
    }

    function tickSmoothScroll(now) {
        if (isMotionDisabled()) {
            stopSmoothScroll();
            return;
        }

        const dt = smoothScrollState.lastTime
            ? Math.min(0.05, (now - smoothScrollState.lastTime) / 1000)
            : 1 / 60;
        smoothScrollState.lastTime = now;

        const lerpFactor = 1 - Math.exp(-11 * dt);
        smoothScrollState.currentY +=
            (smoothScrollState.targetY - smoothScrollState.currentY) * lerpFactor;

        if (Math.abs(smoothScrollState.targetY - smoothScrollState.currentY) < 0.45) {
            smoothScrollState.currentY = smoothScrollState.targetY;
            window.scrollTo({ top: smoothScrollState.currentY, behavior: 'instant' });
            smoothScrollState.rafId = 0;
            smoothScrollState.active = false;
            return;
        }

        window.scrollTo({ top: smoothScrollState.currentY, behavior: 'instant' });
        smoothScrollState.rafId = requestAnimationFrame(tickSmoothScroll);
    }

    function smoothScrollTo(destinationY) {
        const clamped = clampScroll(destinationY);
        if (isMotionDisabled()) {
            stopSmoothScroll();
            window.scrollTo({ top: clamped, behavior: 'auto' });
            return;
        }

        if (!smoothScrollState.active) {
            smoothScrollState.currentY = window.scrollY;
            smoothScrollState.lastTime = 0;
            smoothScrollState.active = true;
        }
        smoothScrollState.targetY = clamped;

        if (!smoothScrollState.rafId) {
            smoothScrollState.rafId = requestAnimationFrame(tickSmoothScroll);
        }
    }

    // Disable CSS smooth scrolling while JS wheel smoothing manages scrollTo frames.
    if (finePointerQuery && finePointerQuery.matches) {
        document.documentElement.classList.add('js-smooth-scroll');

        window.addEventListener(
            'wheel',
            (e) => {
                if (isMotionDisabled() || e.ctrlKey || e.metaKey || e.shiftKey) return;
                if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

                let deltaY = e.deltaY;
                if (e.deltaMode === 1) deltaY *= 36;
                if (e.deltaMode === 2) deltaY *= window.innerHeight;

                e.preventDefault();
                const base = smoothScrollState.active ? smoothScrollState.targetY : window.scrollY;
                smoothScrollTo(base + deltaY);
            },
            { passive: false }
        );
    }

    // Yield immediately to keyboard, touch, or manual scrollbar interaction.
    window.addEventListener('pointerdown', stopSmoothScroll, { passive: true });
    window.addEventListener('touchstart', stopSmoothScroll, { passive: true });
    window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
            stopSmoothScroll();
        }
    });

    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', (e) => {
            const hash = anchor.getAttribute('href');
            if (!hash || hash === '#') return;
            const target = document.getElementById(hash.slice(1));
            if (!target) return;

            e.preventDefault();
            const headerOffset = header ? header.offsetHeight + 12 : 78;
            const targetTop = target.getBoundingClientRect().top + window.scrollY - headerOffset;
            smoothScrollTo(hash === '#home' ? 0 : targetTop);

            if (hash === '#main-content') {
                target.focus({ preventScroll: true });
            } else if (history.replaceState) {
                history.replaceState(null, '', hash);
            }
        });
    });

    const scrollProgressEl = document.getElementById('scroll-progress');
    let scrollRafId = 0;
    let cachedMaxScroll = getMaxScroll();
    let lastIsScrolled = false;
    let lastShowScrollTop = false;

    window.addEventListener(
        'resize',
        () => {
            cachedMaxScroll = getMaxScroll();
        },
        { passive: true }
    );
    window.addEventListener(
        'load',
        () => {
            cachedMaxScroll = getMaxScroll();
        },
        { passive: true }
    );

    function syncScrollState() {
        scrollRafId = 0;
        const y = window.scrollY;

        if (!smoothScrollState.active) {
            smoothScrollState.currentY = y;
            smoothScrollState.targetY = y;
        }

        const isScrolled = y > 12;
        if (header && lastIsScrolled !== isScrolled) {
            lastIsScrolled = isScrolled;
            header.classList.toggle('is-scrolled', isScrolled);
        }

        const showScrollTop = y > 300;
        if (scrollTopBtn && lastShowScrollTop !== showScrollTop) {
            lastShowScrollTop = showScrollTop;
            scrollTopBtn.classList.toggle('show', showScrollTop);
        }

        if (!supportsCssScrollTimeline && scrollProgressEl) {
            const ratio = cachedMaxScroll > 0 ? Math.min(1, Math.max(0, y / cachedMaxScroll)) : 0;
            scrollProgressEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
        }

        if (finePointerQuery && finePointerQuery.matches) {
            renderBackgroundParallax();
        }
    }

    window.addEventListener(
        'scroll',
        () => {
            if (!scrollRafId) {
                scrollRafId = requestAnimationFrame(syncScrollState);
            }
        },
        { passive: true }
    );
    syncScrollState();

    if (finePointerQuery && finePointerQuery.matches && bgShapes.length > 0) {
        window.addEventListener(
            'pointermove',
            (e) => {
                if (isMotionDisabled()) return;
                bgParallaxState.targetX = e.clientX / window.innerWidth - 0.5;
                bgParallaxState.targetY = e.clientY / window.innerHeight - 0.5;
                if (!bgParallaxState.rafId) {
                    bgParallaxState.rafId = requestAnimationFrame(tickBackgroundParallax);
                }
            },
            { passive: true }
        );
    }

    if (scrollTopBtn) {
        scrollTopBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            smoothScrollTo(0);
        });
    }

    const currentYear = document.getElementById('current-year');
    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    const burstColors = ['#FFD43B', '#C9F233', '#FF6B8B', '#111111', '#FFFFFF'];
    const burstShapes = ['circle', 'square', 'star'];
    const starChars = ['✦', '★', '✸', '✷'];

    function createGeometricBurst(x, y, count = 7) {
        if (isMotionDisabled()) return;

        for (let i = 0; i < count; i++) {
            const particle = document.createElement('span');
            const shapeType = burstShapes[Math.floor(Math.random() * burstShapes.length)];
            const color = burstColors[Math.floor(Math.random() * burstColors.length)];

            particle.className = `art-particle ${shapeType}`;
            const size = Math.floor(Math.random() * 10) + 8;

            if (shapeType === 'star') {
                particle.textContent = starChars[Math.floor(Math.random() * starChars.length)];
                particle.style.color = color;
                particle.style.fontSize = `${size + 4}px`;
            } else {
                particle.style.width = `${size}px`;
                particle.style.height = `${size}px`;
                particle.style.backgroundColor = color;
            }

            particle.style.left = `${x}px`;
            particle.style.top = `${y}px`;
            particle.style.opacity = '1';
            particle.style.transform = 'translate(-50%, -50%) scale(0.6) rotate(0deg)';
            document.body.appendChild(particle);

            const angle = Math.random() * 2 * Math.PI;
            const distance = Math.floor(Math.random() * 64) + 34;
            const destX = Math.cos(angle) * distance;
            const destY = Math.sin(angle) * distance;
            const rot = Math.floor(Math.random() * 360) - 180;

            requestAnimationFrame(() => {
                particle.style.transform = `translate(calc(-50% + ${destX}px), calc(-50% + ${destY}px)) scale(1) rotate(${rot}deg)`;
                particle.style.opacity = '0';
            });

            setTimeout(() => {
                particle.remove();
            }, 640);
        }
    }

    document.addEventListener('click', (e) => {
        if (e.target.closest('a, button, input, textarea')) return;
        createGeometricBurst(e.clientX, e.clientY);
    });

    const audioWave = document.getElementById('audio-wave');
    if (audioWave) {
        const tempoStates = [
            { cls: '', label: 'Tempo Musik: Normal (Andante)' },
            { cls: 'tempo-fast', label: 'Tempo Musik: Cepat (Allegro)' },
            { cls: 'tempo-slow', label: 'Tempo Musik: Santai (Adagio)' },
            { cls: 'tempo-paused', label: 'Visualizer Musik: Dijeda' }
        ];
        let tempoIndex = 0;

        audioWave.addEventListener('click', (e) => {
            e.stopPropagation();
            tempoIndex = (tempoIndex + 1) % tempoStates.length;
            const state = tempoStates[tempoIndex];

            audioWave.classList.remove('tempo-fast', 'tempo-slow', 'tempo-paused');
            if (state.cls) audioWave.classList.add(state.cls);
            audioWave.setAttribute('title', state.label);
            audioWave.setAttribute('aria-label', `${state.label}. Klik untuk ganti tempo`);

            const rect = audioWave.getBoundingClientRect();
            createGeometricBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 7);
        });
    }

    const flowerBadge = document.getElementById('flower-badge');
    if (flowerBadge) {
        let spinTimer = null;
        flowerBadge.addEventListener('click', (e) => {
            e.stopPropagation();
            flowerBadge.classList.add('spin-fast');

            const rect = flowerBadge.getBoundingClientRect();
            createGeometricBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 8);

            if (spinTimer) clearTimeout(spinTimer);
            spinTimer = setTimeout(() => {
                flowerBadge.classList.remove('spin-fast');
            }, 1400);
        });
    }

    const abstractWidget = document.getElementById('abstract-widget');
    if (abstractWidget) {
        abstractWidget.addEventListener('click', (e) => {
            e.stopPropagation();
            const rect = abstractWidget.getBoundingClientRect();
            createGeometricBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 10);
        });
    }

    // Plane follower cursor: a dot/touch ring leads and the airplane chases behind on both Windows and mobile.
    const interactiveSelector =
        'a[href], button, summary, select, label[for], .btn, .nav-link, .link-btn, .btn-copy, ' +
        '.scroll-top-btn, .menu-toggle, .marquee-toggle, .motion-toggle-btn, .audio-wave, ' +
        '.sticker-badge, .abstract-widget, input[type="submit"], input[type="button"], ' +
        '[role="button"], [role="tab"], [role="switch"]';
    const textFieldSelector =
        'input:not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), ' +
        'textarea, [contenteditable="true"]';

    // Embedded 96x96 crisp sprite derived from plane.png: Retina-sharp at 44px,
    // zero 404 risk, and silky-smooth when rotated on both Windows & mobile GPUs.
    const PLANE_SPRITE_DATA_URI =
        'data:image/png;base64,' +
        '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';

    const cursorDot = document.createElement('div');
    cursorDot.className = 'cursor-dot is-hidden';
    cursorDot.setAttribute('aria-hidden', 'true');

    const planeFollower = document.createElement('img');
    planeFollower.className = 'plane-follower is-hidden';
    planeFollower.src = PLANE_SPRITE_DATA_URI;
    planeFollower.alt = '';
    planeFollower.width = 44;
    planeFollower.height = 44;
    planeFollower.draggable = false;
    planeFollower.decoding = 'sync';
    planeFollower.setAttribute('aria-hidden', 'true');

    // Pre-allocated pool of contrail puffs (desktop mouse mode; hidden on coarse touchscreens).
    const PUFF_POOL_SIZE = 10;
    const PUFF_DURATION = 0.42;
    const puffPool = [];
    const followerFragment = document.createDocumentFragment();
    for (let i = 0; i < PUFF_POOL_SIZE; i += 1) {
        const el = document.createElement('span');
        el.className = 'jet-trail-puff';
        el.setAttribute('aria-hidden', 'true');
        followerFragment.appendChild(el);
        puffPool.push({
            el,
            active: false,
            x: 0,
            y: 0,
            baseScale: 0.7,
            age: 0
        });
    }
    followerFragment.append(planeFollower, cursorDot);
    document.body.appendChild(followerFragment);

    const PLANE_GAP = 42; // leash distance (px) the plane keeps behind the cursor/touch
    const PLANE_HALF_SIZE = 22; // half of 44px sprite width/height to avoid % translate each frame
    const SPRING_OMEGA = 11.5; // critically damped spring stiffness (frame-rate independent)
    const ANGLE_RATE = 14; // heading turn speed (1/s)
    const DOT_TOUCH_RATE = 20; // smooth touch ring tracking rate (1/s) for 60Hz & 120Hz displays
    const TAIL_OFFSET = 20; // contrail origin behind the plane center
    const SYNTHETIC_MOUSE_GUARD_MS = 850; // ignore compatibility mouse events fired after touch

    const follower = {
        mouseX: 0,
        mouseY: 0,
        dotX: 0,
        dotY: 0,
        goalX: 0,
        goalY: 0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: 0,
        bank: 0,
        started: false,
        isTouching: false,
        lastScrollY: window.scrollY,
        rafId: null,
        lastTime: 0,
        lastPuff: 0,
        lastTouchTime: -SYNTHETIC_MOUSE_GUARD_MS,
        activeTouchId: null,
        puffCursor: 0,
        activePuffs: 0,
        allowed: false,
        mode: '',
        planeVisible: false,
        dotVisible: false,
        isHover: false,
        isText: false,
        isPressed: false,
        lastHoverEl: null
    };

    function clearPuffs() {
        if (follower.activePuffs === 0) return;
        for (let i = 0; i < puffPool.length; i += 1) {
            if (puffPool[i].active) {
                puffPool[i].active = false;
                puffPool[i].el.style.opacity = '0';
            }
        }
        follower.activePuffs = 0;
    }

    function spawnPuff(x, y) {
        const puff = puffPool[follower.puffCursor];
        follower.puffCursor = (follower.puffCursor + 1) % PUFF_POOL_SIZE;
        if (!puff.active) {
            puff.active = true;
            follower.activePuffs += 1;
        }
        puff.x = x;
        puff.y = y;
        puff.baseScale = 0.55 + Math.random() * 0.45;
        puff.age = 0;
    }

    function tickPuffs(dt) {
        if (follower.activePuffs === 0) return;
        for (let i = 0; i < puffPool.length; i += 1) {
            const puff = puffPool[i];
            if (!puff.active) continue;
            puff.age += dt;
            if (puff.age >= PUFF_DURATION) {
                puff.active = false;
                puff.el.style.opacity = '0';
                follower.activePuffs -= 1;
                continue;
            }
            const progress = puff.age / PUFF_DURATION;
            const eased = 1 - (1 - progress) * (1 - progress);
            const scale = puff.baseScale * (0.65 + eased * 1.15);
            const opacity = 0.72 * (1 - progress);
            puff.el.style.transform = `translate3d(${puff.x.toFixed(1)}px, ${puff.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
            puff.el.style.opacity = opacity.toFixed(3);
        }
    }

    function stopFollowerLoop() {
        if (follower.rafId) {
            cancelAnimationFrame(follower.rafId);
            follower.rafId = null;
        }
        follower.lastTime = 0;
    }

    function ensureFollowerLoop() {
        if (!follower.rafId) {
            follower.lastTime = 0;
            follower.rafId = requestAnimationFrame(followerTick);
        }
    }

    function isSyntheticMouseEvent(e) {
        if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) {
            return true;
        }
        return performance.now() - follower.lastTouchTime < SYNTHETIC_MOUSE_GUARD_MS;
    }

    function findTouchById(touchList, id) {
        if (!touchList || touchList.length === 0) return null;
        if (id !== null) {
            for (let i = 0; i < touchList.length; i += 1) {
                if (touchList[i].identifier === id) return touchList[i];
            }
        }
        return null;
    }

    function setFollowerVisible(planeVisible, dotVisible = planeVisible) {
        if (follower.planeVisible !== planeVisible) {
            follower.planeVisible = planeVisible;
            planeFollower.classList.toggle('is-hidden', !planeVisible);
        }
        if (follower.dotVisible !== dotVisible) {
            follower.dotVisible = dotVisible;
            cursorDot.classList.toggle('is-hidden', !dotVisible);
        }
    }

    function setFollowerMode(nextMode) {
        if (follower.mode === nextMode) return;
        follower.mode = nextMode;
        const isTouch = nextMode === 'touch';
        document.documentElement.classList.toggle('plane-hide-cursor', !isTouch);
        cursorDot.classList.toggle('is-touch', isTouch);
        if (isTouch) {
            clearPuffs();
        }
    }

    function setDotPressed(pressed) {
        if (follower.isPressed === pressed) return;
        follower.isPressed = pressed;
        cursorDot.classList.toggle('is-pressed', pressed);
    }

    function updateHoverClasses(target) {
        if (target === follower.lastHoverEl) return;
        follower.lastHoverEl = target;
        const el = target instanceof Element ? target : null;
        const nextHover = Boolean(el && el.closest(interactiveSelector));
        const nextText = Boolean(el && el.closest(textFieldSelector));
        if (follower.isHover !== nextHover) {
            follower.isHover = nextHover;
            cursorDot.classList.toggle('is-hover', nextHover);
        }
        if (follower.isText !== nextText) {
            follower.isText = nextText;
            cursorDot.classList.toggle('is-text', nextText);
        }
    }

    function syncFollowerState() {
        const allowed = !isMotionDisabled();
        if (follower.allowed !== allowed) {
            follower.allowed = allowed;
            document.documentElement.classList.toggle('plane-follower-on', allowed);
            if (!allowed) {
                document.documentElement.classList.remove('plane-hide-cursor');
                follower.mode = '';
                follower.isTouching = false;
                follower.activeTouchId = null;
                setFollowerVisible(false, false);
                setDotPressed(false);
                clearPuffs();
                stopFollowerLoop();
                follower.started = false;
                follower.vx = 0;
                follower.vy = 0;
            }
        }
        return allowed;
    }

    function renderDot() {
        cursorDot.style.transform = `translate3d(${follower.dotX.toFixed(2)}px, ${follower.dotY.toFixed(2)}px, 0)`;
    }

    function renderPlane() {
        const squash = 1 - Math.min(Math.abs(follower.bank), 36) / 170;
        planeFollower.style.transform =
            `translate3d(${(follower.x - PLANE_HALF_SIZE).toFixed(2)}px, ${(follower.y - PLANE_HALF_SIZE).toFixed(2)}px, 0) ` +
            `rotate(${follower.angle.toFixed(2)}deg) scaleX(${squash.toFixed(3)})`;
    }

    function pullLeashGoal(clientX, clientY) {
        const gdx = clientX - follower.goalX;
        const gdy = clientY - follower.goalY;
        const gdist = Math.hypot(gdx, gdy);
        if (gdist > PLANE_GAP) {
            const pullRatio = (gdist - PLANE_GAP) / gdist;
            follower.goalX += gdx * pullRatio;
            follower.goalY += gdy * pullRatio;
        }
    }

    function initFollowerAt(clientX, clientY) {
        follower.started = true;
        const startBelow = clientY + PLANE_GAP <= window.innerHeight - 24;
        follower.dotX = clientX;
        follower.dotY = clientY;
        follower.goalX = clientX;
        follower.goalY = startBelow ? clientY + PLANE_GAP : Math.max(24, clientY - PLANE_GAP);
        follower.x = follower.goalX;
        follower.y = follower.goalY;
        follower.vx = 0;
        follower.vy = 0;
        follower.angle = startBelow ? 0 : 180;
        follower.bank = 0;
        renderDot();
        renderPlane();
    }

    function updateTouchTarget(clientX, clientY, target, isStart) {
        setFollowerMode('touch');
        follower.isTouching = true;
        follower.lastScrollY = window.scrollY;
        follower.mouseX = clientX;
        follower.mouseY = clientY;

        if (!follower.started) {
            initFollowerAt(clientX, clientY);
        } else if (isStart && !follower.dotVisible) {
            // Place the touch ring directly at a new tap without jumping the plane.
            follower.dotX = clientX;
            follower.dotY = clientY;
            renderDot();
        }

        setFollowerVisible(true, true);
        if (isStart && target) {
            updateHoverClasses(target);
        }

        ensureFollowerLoop();
    }

    function updateMouseTarget(clientX, clientY, target) {
        setFollowerMode('mouse');
        follower.isTouching = false;
        follower.mouseX = clientX;
        follower.mouseY = clientY;

        if (!follower.started) {
            initFollowerAt(clientX, clientY);
        }
        pullLeashGoal(clientX, clientY);
        setFollowerVisible(true, true);
        updateHoverClasses(target);
        ensureFollowerLoop();
    }

    // Single unified requestAnimationFrame loop with delta-time interpolation for both
    // desktop mouse and mobile touch (identical speed on 60Hz & 120Hz screens).
    function followerTick(now) {
        if (!follower.allowed || !follower.started) {
            follower.rafId = null;
            follower.lastTime = 0;
            return;
        }

        const dt = follower.lastTime
            ? Math.min(0.05, Math.max(0.001, (now - follower.lastTime) / 1000))
            : 1 / 60;
        follower.lastTime = now;

        // Bridge Android Chrome's ~200ms async touchmove throttling during active finger scroll:
        // while a finger is dragging the page, 1px of scrollY corresponds to -1px of finger clientY.
        if (follower.mode === 'touch' && follower.isTouching) {
            const currentScrollY = window.scrollY;
            const deltaScrollY = currentScrollY - follower.lastScrollY;
            if (deltaScrollY !== 0) {
                follower.lastScrollY = currentScrollY;
                const maxY = Math.max(24, window.innerHeight - 16);
                follower.mouseY = Math.min(maxY, Math.max(16, follower.mouseY - deltaScrollY));
            }
        }

        let dotRemaining = 0;
        if (follower.mode === 'touch') {
            const dotAlpha = 1 - Math.exp(-DOT_TOUCH_RATE * dt);
            follower.dotX += (follower.mouseX - follower.dotX) * dotAlpha;
            follower.dotY += (follower.mouseY - follower.dotY) * dotAlpha;
            dotRemaining = Math.hypot(follower.mouseX - follower.dotX, follower.mouseY - follower.dotY);
            if (dotRemaining < 0.2) {
                follower.dotX = follower.mouseX;
                follower.dotY = follower.mouseY;
                dotRemaining = 0;
            }
            pullLeashGoal(follower.dotX, follower.dotY);
        } else {
            follower.dotX = follower.mouseX;
            follower.dotY = follower.mouseY;
        }
        renderDot();

        // Exact analytical critically damped spring toward the leash goal (zero overshoot, C1 smooth).
        const exp = Math.exp(-SPRING_OMEGA * dt);
        const ox = follower.x - follower.goalX;
        const oy = follower.y - follower.goalY;
        const ax = follower.vx + SPRING_OMEGA * ox;
        const ay = follower.vy + SPRING_OMEGA * oy;
        const nextX = follower.goalX + (ox + ax * dt) * exp;
        const nextY = follower.goalY + (oy + ay * dt) * exp;
        follower.vx = (follower.vx - SPRING_OMEGA * ax * dt) * exp;
        follower.vy = (follower.vy - SPRING_OMEGA * ay * dt) * exp;
        follower.x = nextX;
        follower.y = nextY;

        const dx = follower.dotX - follower.x;
        const dy = follower.dotY - follower.y;
        const dist = Math.hypot(dx, dy);
        const angleAlpha = 1 - Math.exp(-ANGLE_RATE * dt);
        let turn = 0;
        if (dist > 10) {
            const targetAngle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
            turn = ((targetAngle - follower.angle + 540) % 360) - 180;
            follower.angle += turn * angleAlpha;
        }
        follower.bank += (Math.max(-36, Math.min(36, turn)) - follower.bank) * angleAlpha;

        const speedPxPerSec = Math.hypot(follower.vx, follower.vy);
        if (follower.mode === 'mouse' && speedPxPerSec > 90 && now - follower.lastPuff > 48) {
            follower.lastPuff = now;
            const heading = ((follower.angle - 90) * Math.PI) / 180;
            spawnPuff(
                follower.x - Math.cos(heading) * TAIL_OFFSET,
                follower.y - Math.sin(heading) * TAIL_OFFSET
            );
        }

        tickPuffs(dt);

        const remaining = Math.hypot(follower.goalX - follower.x, follower.goalY - follower.y);
        const settled =
            remaining < 0.25 &&
            speedPxPerSec < 4 &&
            dotRemaining === 0 &&
            Math.abs(turn) < 0.3 &&
            Math.abs(follower.bank) < 0.3;

        if (settled) {
            follower.x = follower.goalX;
            follower.y = follower.goalY;
            follower.vx = 0;
            follower.vy = 0;
            follower.bank = 0;
        }
        renderPlane();

        // Keep the rAF loop alive while a finger is touching so scrollY updates are caught immediately.
        if (settled && follower.activePuffs === 0 && !follower.isTouching) {
            follower.rafId = null;
            follower.lastTime = 0;
            return;
        }
        follower.rafId = requestAnimationFrame(followerTick);
    }

    syncFollowerState();

    // Desktop mouse & pen input, ignoring synthetic mouse events emitted after touch.
    if ('PointerEvent' in window) {
        window.addEventListener(
            'pointermove',
            (e) => {
                if (e.pointerType === 'touch' || isSyntheticMouseEvent(e)) return;
                if (!follower.allowed && !syncFollowerState()) return;
                updateMouseTarget(e.clientX, e.clientY, e.target);
            },
            { passive: true }
        );
        window.addEventListener(
            'pointerdown',
            (e) => {
                if (e.pointerType === 'touch' || isSyntheticMouseEvent(e)) return;
                setDotPressed(true);
            },
            { passive: true }
        );
        window.addEventListener(
            'pointerup',
            (e) => {
                if (e.pointerType === 'touch' || isSyntheticMouseEvent(e)) return;
                setDotPressed(false);
            },
            { passive: true }
        );
    } else {
        window.addEventListener(
            'mousemove',
            (e) => {
                if (isSyntheticMouseEvent(e)) return;
                if (!follower.allowed && !syncFollowerState()) return;
                updateMouseTarget(e.clientX, e.clientY, e.target);
            },
            { passive: true }
        );
        window.addEventListener(
            'mousedown',
            (e) => {
                if (isSyntheticMouseEvent(e)) return;
                setDotPressed(true);
            },
            { passive: true }
        );
        window.addEventListener(
            'mouseup',
            (e) => {
                if (isSyntheticMouseEvent(e)) return;
                setDotPressed(false);
            },
            { passive: true }
        );
    }

    // Mobile & touchscreen input: passive touch events keep native scroll unobstructed
    // while the unified delta-time rAF loop smoothly interpolates dot & plane.
    window.addEventListener(
        'touchstart',
        (e) => {
            follower.lastTouchTime = performance.now();
            if (!follower.allowed && !syncFollowerState()) return;
            const touch = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
            if (!touch) return;
            follower.activeTouchId = touch.identifier;
            updateTouchTarget(touch.clientX, touch.clientY, e.target, true);
        },
        { passive: true }
    );

    window.addEventListener(
        'touchmove',
        (e) => {
            follower.lastTouchTime = performance.now();
            if (!follower.allowed) return;
            const touch =
                findTouchById(e.touches, follower.activeTouchId) ||
                (e.touches && e.touches.length === 1 ? e.touches[0] : null);
            if (!touch) return;
            follower.activeTouchId = touch.identifier;
            updateTouchTarget(touch.clientX, touch.clientY, null, false);
        },
        { passive: true }
    );

    function handleTouchEnd(e) {
        follower.lastTouchTime = performance.now();
        if (!follower.allowed || !follower.started) return;

        const endedTouch = findTouchById(e.changedTouches, follower.activeTouchId);
        if (endedTouch) {
            follower.mouseX = endedTouch.clientX;
            follower.mouseY = endedTouch.clientY;
            follower.lastScrollY = window.scrollY;
            pullLeashGoal(endedTouch.clientX, endedTouch.clientY);
            follower.activeTouchId = null;
        }

        if (e.touches && e.touches.length > 0) {
            if (follower.activeTouchId === null) {
                follower.activeTouchId = e.touches[0].identifier;
            }
            return;
        }

        follower.isTouching = false;
        follower.activeTouchId = null;
        setDotPressed(false);
        if (follower.isHover) {
            follower.isHover = false;
            follower.lastHoverEl = null;
            cursorDot.classList.remove('is-hover');
        }
        // Keep the plane visible and let the rAF spring glide it smoothly to the final touch point.
        setFollowerVisible(true, false);
        ensureFollowerLoop();
    }

    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    document.addEventListener('mouseout', (e) => {
        if (follower.mode === 'touch' || isSyntheticMouseEvent(e)) return;
        if (!e.relatedTarget) setFollowerVisible(false, false);
    });
    window.addEventListener('blur', () => {
        follower.isTouching = false;
        follower.activeTouchId = null;
        setDotPressed(false);
        if (follower.mode === 'touch') {
            setFollowerVisible(follower.planeVisible, false);
            return;
        }
        setFollowerVisible(false, false);
    });
    window.addEventListener(
        'resize',
        () => {
            if (!follower.started) return;
            const maxX = Math.max(24, window.innerWidth - 24);
            const maxY = Math.max(24, window.innerHeight - 24);
            follower.mouseX = Math.min(maxX, Math.max(24, follower.mouseX));
            follower.mouseY = Math.min(maxY, Math.max(24, follower.mouseY));
            follower.dotX = Math.min(maxX, Math.max(24, follower.dotX));
            follower.dotY = Math.min(maxY, Math.max(24, follower.dotY));
            follower.goalX = Math.min(maxX, Math.max(24, follower.goalX));
            follower.goalY = Math.min(maxY, Math.max(24, follower.goalY));
            follower.x = Math.min(maxX, Math.max(24, follower.x));
            follower.y = Math.min(maxY, Math.max(24, follower.y));
            if (!follower.rafId) {
                renderDot();
                renderPlane();
            }
        },
        { passive: true }
    );
    // Re-check after clicks (e.g. the motion pause toggle) and OS motion preference changes.
    window.addEventListener('click', () => setTimeout(syncFollowerState, 0));
    if (reducedMotionQuery && reducedMotionQuery.addEventListener) {
        reducedMotionQuery.addEventListener('change', syncFollowerState);
    }

    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const metaColorScheme = document.querySelector('meta[name="color-scheme"]');

    function getCurrentTheme() {
        const explicit = document.documentElement.getAttribute('data-theme');
        if (explicit === 'dark' || explicit === 'light') {
            return explicit;
        }
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';
    }

    function applyTheme(targetTheme, savePreference = true) {
        document.documentElement.setAttribute('data-theme', targetTheme);
        if (metaColorScheme) {
            metaColorScheme.content = targetTheme;
        }

        if (savePreference) {
            try {
                localStorage.setItem('theme-preference', targetTheme);
            } catch {}
        }

        if (themeToggleBtn) {
            themeToggleBtn.setAttribute('aria-pressed', targetTheme === 'dark' ? 'true' : 'false');
            themeToggleBtn.setAttribute(
                'title',
                targetTheme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'
            );
        }
    }

    // Use native View Transitions for a circular radial theme reveal when supported.
    function switchThemeWithTransition(nextTheme, originEl) {
        if (typeof document.startViewTransition !== 'function' || isMotionDisabled()) {
            applyTheme(nextTheme, true);
            return;
        }

        const rect = originEl.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const endRadius = Math.hypot(
            Math.max(x, window.innerWidth - x),
            Math.max(y, window.innerHeight - y)
        );

        const transition = document.startViewTransition(() => {
            applyTheme(nextTheme, true);
        });

        transition.ready
            .then(() => {
                document.documentElement.animate(
                    {
                        clipPath: [
                            `circle(0px at ${x}px ${y}px)`,
                            `circle(${endRadius}px at ${x}px ${y}px)`
                        ]
                    },
                    {
                        duration: 500,
                        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                        pseudoElement: '::view-transition-new(root)'
                    }
                );
            })
            .catch(() => {});
    }

    if (themeToggleBtn) {
        const initialTheme = getCurrentTheme();
        themeToggleBtn.setAttribute('aria-pressed', initialTheme === 'dark' ? 'true' : 'false');
        themeToggleBtn.setAttribute(
            'title',
            initialTheme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'
        );

        themeToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const nextTheme = getCurrentTheme() === 'dark' ? 'light' : 'dark';
            switchThemeWithTransition(nextTheme, themeToggleBtn);
        });
    }

    if (window.matchMedia) {
        const mediaDark = window.matchMedia('(prefers-color-scheme: dark)');
        mediaDark.addEventListener('change', (e) => {
            try {
                if (!localStorage.getItem('theme-preference')) {
                    applyTheme(e.matches ? 'dark' : 'light', false);
                }
            } catch {}
        });
    }

    window.addEventListener('storage', (e) => {
        if (e.key === 'theme-preference' && (e.newValue === 'dark' || e.newValue === 'light')) {
            applyTheme(e.newValue, false);
        }
    });

    // Subtle tactile magnetic pull on desktop fine pointers only (max 3.5px).
    if (finePointerQuery && finePointerQuery.matches) {
        const magneticTargets = document.querySelectorAll('.btn, .hero-socials a');
        magneticTargets.forEach((el) => {
            el.addEventListener('pointermove', (e) => {
                if (isMotionDisabled()) return;
                const rect = el.getBoundingClientRect();
                const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 7;
                const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 7;
                el.style.setProperty('--mag-x', `${dx.toFixed(2)}px`);
                el.style.setProperty('--mag-y', `${dy.toFixed(2)}px`);
            });

            el.addEventListener('pointerleave', () => {
                el.style.setProperty('--mag-x', '0px');
                el.style.setProperty('--mag-y', '0px');
            });
        });

        // Dynamic hard-shadow tilt makes Neo-Brutalist cards respond physically to pointer angle.
        const tiltCards = document.querySelectorAll('.project-card, .award-card');
        tiltCards.forEach((card) => {
            card.addEventListener('pointermove', (e) => {
                if (isMotionDisabled()) return;
                const rect = card.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / rect.width - 0.5;
                const ny = (e.clientY - rect.top) / rect.height - 0.5;
                card.style.setProperty('--tilt-x', `${(-ny * 4.4).toFixed(2)}deg`);
                card.style.setProperty('--tilt-y', `${(nx * 4.4).toFixed(2)}deg`);
                card.style.setProperty('--sh-x', `${(7 - nx * 7).toFixed(1)}px`);
                card.style.setProperty('--sh-y', `${(7 - ny * 7).toFixed(1)}px`);
            });

            card.addEventListener('pointerleave', () => {
                card.style.setProperty('--tilt-x', '0deg');
                card.style.setProperty('--tilt-y', '0deg');
                card.style.setProperty('--sh-x', '6px');
                card.style.setProperty('--sh-y', '6px');
            });
        });
    }

    // One-shot roll-up on numeric stat cards while keeping exact final values intact.
    const statsRow = document.querySelector('.stats-row');
    if (statsRow && 'IntersectionObserver' in window) {
        const statsObserver = new IntersectionObserver(
            (entries, observer) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    if (!isMotionDisabled()) {
                        statsRow.querySelectorAll('.stat-number').forEach((el) => {
                            const raw = el.textContent.trim();
                            if (!/^\d+$/.test(raw)) return;
                            const target = parseInt(raw, 10);
                            const start = performance.now();
                            const duration = 520;

                            function tick(now) {
                                const progress = Math.min(1, (now - start) / duration);
                                const eased = 1 - Math.pow(1 - progress, 3);
                                el.textContent = String(Math.round(target * eased));
                                if (progress < 1) {
                                    requestAnimationFrame(tick);
                                } else {
                                    el.textContent = raw;
                                }
                            }
                            requestAnimationFrame(tick);
                        });
                    }
                    observer.unobserve(entry.target);
                });
            },
            { threshold: 0.35 }
        );

        statsObserver.observe(statsRow);
    }

    // Guarded behind .js-ready so elements stay visible without observer support.
    const staggerGroups = [
        '.timeline-container .timeline-card',
        '.projects-grid .project-card',
        '.awards-grid .award-card',
        '.contact-items .contact-item',
        '.skills-list .skill-pill'
    ];

    staggerGroups.forEach((selector) => {
        document.querySelectorAll(selector).forEach((el, index) => {
            el.style.setProperty('--stagger', String(Math.min(index, 7)));
        });
    });

    document.querySelectorAll('.timeline-card').forEach((el) => {
        el.classList.add('reveal-left');
    });

    const revealTargets = document.querySelectorAll(
        '.section-title-box, .about-frame, .about-content, .timeline-card, .project-card, .award-card, .contact-item, .skill-pill'
    );

    if ('IntersectionObserver' in window && !isMotionDisabled() && revealTargets.length > 0) {
        document.documentElement.classList.add('js-ready');
        revealTargets.forEach((el) => el.classList.add('reveal-item'));

        const revealObserver = new IntersectionObserver(
            (entries, observer) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                });
            },
            { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
        );

        revealTargets.forEach((el) => revealObserver.observe(el));
    }
});
