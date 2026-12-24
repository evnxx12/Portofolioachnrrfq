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

    let scrollRafId = 0;

    function syncScrollState() {
        scrollRafId = 0;
        const y = window.scrollY;

        if (!smoothScrollState.active) {
            smoothScrollState.currentY = y;
            smoothScrollState.targetY = y;
        }

        if (header) {
            header.classList.toggle('is-scrolled', y > 12);
        }

        if (scrollTopBtn) {
            scrollTopBtn.classList.toggle('show', y > 300);
        }

        if (!supportsCssScrollTimeline) {
            const maxScroll = getMaxScroll();
            const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0;
            document.documentElement.style.setProperty('--scroll-progress', ratio.toFixed(4));
        }

        renderBackgroundParallax();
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

    // Embedded 64x64 crisp pixel-art sprite derived from plane.png so it loads
    // instantly with zero 404 risk and minimal GPU texture overhead on mobile & desktop.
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

    // Pre-allocated pool of contrail puffs updated purely with GPU transforms & opacity.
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

    const PLANE_GAP = 42; // distance (px) the plane keeps behind the cursor/touch
    const FOLLOW_EASE = 0.14; // 60fps reference easing; lower = lazier chase
    const TURN_EASE = 0.18; // 60fps reference easing; lower = smoother turning
    const TAIL_OFFSET = 20; // contrail origin behind the plane center

    const follower = {
        mouseX: 0,
        mouseY: 0,
        x: 0,
        y: 0,
        angle: 0,
        bank: 0,
        started: false,
        rafId: null,
        lastTime: 0,
        lastPuff: 0,
        puffCursor: 0,
        activePuffs: 0,
        dotDirty: false,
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
                setFollowerVisible(false, false);
                setDotPressed(false);
                clearPuffs();
                if (follower.rafId) {
                    cancelAnimationFrame(follower.rafId);
                    follower.rafId = null;
                }
                follower.lastTime = 0;
                follower.started = false;
            }
        }
        return allowed;
    }

    function renderPlane() {
        const squash = 1 - Math.min(Math.abs(follower.bank), 40) / 160;
        planeFollower.style.transform =
            `translate3d(${follower.x.toFixed(1)}px, ${follower.y.toFixed(1)}px, 0) translate(-50%, -50%) ` +
            `rotate(${follower.angle.toFixed(2)}deg) scaleX(${squash.toFixed(3)})`;
    }

    function ensureTickRunning() {
        if (!follower.rafId) {
            follower.lastTime = 0;
            follower.rafId = requestAnimationFrame(followerTick);
        }
    }

    function updateFollowerTarget(clientX, clientY, target, isTouch, checkHover) {
        setFollowerMode(isTouch ? 'touch' : 'mouse');

        follower.mouseX = clientX;
        follower.mouseY = clientY;
        follower.dotDirty = true;

        if (!follower.started) {
            follower.started = true;
            const startBelow = clientY + PLANE_GAP <= window.innerHeight - 24;
            follower.x = clientX;
            follower.y = startBelow ? clientY + PLANE_GAP : Math.max(24, clientY - PLANE_GAP);
            follower.angle = startBelow ? 0 : 180;
            follower.bank = 0;
            renderPlane();
        }

        setFollowerVisible(true, true);
        if (checkHover) {
            updateHoverClasses(target);
        }

        ensureTickRunning();
    }

    function followerTick(now) {
        const dt = follower.lastTime
            ? Math.min(0.05, Math.max(0.001, (now - follower.lastTime) / 1000))
            : 1 / 60;
        follower.lastTime = now;

        if (follower.dotDirty) {
            follower.dotDirty = false;
            cursorDot.style.transform = `translate3d(${follower.mouseX.toFixed(1)}px, ${follower.mouseY.toFixed(1)}px, 0)`;
        }

        const frameScale = dt * 60;
        const followStep = 1 - Math.pow(1 - FOLLOW_EASE, frameScale);
        const turnStep = 1 - Math.pow(1 - TURN_EASE, frameScale);

        const dx = follower.mouseX - follower.x;
        const dy = follower.mouseY - follower.y;
        const dist = Math.hypot(dx, dy);
        const currentHeadingRad = ((follower.angle - 90) * Math.PI) / 180;
        const ux = dist > 0.5 ? dx / dist : Math.cos(currentHeadingRad);
        const uy = dist > 0.5 ? dy / dist : Math.sin(currentHeadingRad);

        const prevX = follower.x;
        const prevY = follower.y;
        const targetX = follower.mouseX - ux * PLANE_GAP;
        const targetY = follower.mouseY - uy * PLANE_GAP;
        follower.x += (targetX - follower.x) * followStep;
        follower.y += (targetY - follower.y) * followStep;

        // The sprite's nose points up, so add 90deg to screen-space heading.
        let turn = 0;
        if (dist > PLANE_GAP * 0.5) {
            const targetAngle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
            turn = ((targetAngle - follower.angle + 540) % 360) - 180;
            follower.angle += turn * turnStep;
        }
        follower.bank += (Math.max(-40, Math.min(40, turn)) - follower.bank) * turnStep;

        const stepDist = Math.hypot(follower.x - prevX, follower.y - prevY);
        const speedPerFrame = stepDist / Math.max(frameScale, 0.2);
        if (speedPerFrame > 1.4 && now - follower.lastPuff > 45) {
            follower.lastPuff = now;
            const heading = ((follower.angle - 90) * Math.PI) / 180;
            spawnPuff(
                follower.x - Math.cos(heading) * TAIL_OFFSET,
                follower.y - Math.sin(heading) * TAIL_OFFSET
            );
        }

        tickPuffs(dt);

        const remaining = Math.hypot(targetX - follower.x, targetY - follower.y);
        const settled = remaining < 0.2 && Math.abs(turn) < 0.3 && Math.abs(follower.bank) < 0.3;
        if (settled) {
            follower.x = targetX;
            follower.y = targetY;
            follower.bank = 0;
        }
        renderPlane();

        if (settled && follower.activePuffs === 0) {
            follower.rafId = null;
            follower.lastTime = 0;
            return;
        }
        follower.rafId = requestAnimationFrame(followerTick);
    }

    syncFollowerState();

    // Desktop mouse & pen input (Pointer Events reliably distinguish mouse/pen from touch).
    if ('PointerEvent' in window) {
        window.addEventListener(
            'pointermove',
            (e) => {
                if (e.pointerType === 'touch') return;
                if (!follower.allowed && !syncFollowerState()) return;
                updateFollowerTarget(e.clientX, e.clientY, e.target, false, true);
            },
            { passive: true }
        );
        window.addEventListener(
            'pointerdown',
            (e) => {
                if (e.pointerType === 'touch') return;
                setDotPressed(true);
            },
            { passive: true }
        );
        window.addEventListener(
            'pointerup',
            (e) => {
                if (e.pointerType === 'touch') return;
                setDotPressed(false);
            },
            { passive: true }
        );
    } else {
        window.addEventListener(
            'mousemove',
            (e) => {
                if (!follower.allowed && !syncFollowerState()) return;
                updateFollowerTarget(e.clientX, e.clientY, e.target, false, true);
            },
            { passive: true }
        );
        window.addEventListener('mousedown', () => setDotPressed(true), { passive: true });
        window.addEventListener('mouseup', () => setDotPressed(false), { passive: true });
    }

    // Mobile & touchscreen input (passive touch listeners keep native scroll silky smooth).
    window.addEventListener(
        'touchstart',
        (e) => {
            if (!follower.allowed && !syncFollowerState()) return;
            const touch = e.touches && e.touches[0];
            if (!touch) return;
            updateFollowerTarget(touch.clientX, touch.clientY, e.target, true, true);
        },
        { passive: true }
    );

    window.addEventListener(
        'touchmove',
        (e) => {
            if (!follower.allowed) return;
            if (e.touches && e.touches.length > 1) return;
            const touch = e.touches && e.touches[0];
            if (!touch) return;
            // Skip DOM hit-testing during touchmove to avoid forced layout/reflow jank.
            updateFollowerTarget(touch.clientX, touch.clientY, null, true, false);
        },
        { passive: true }
    );

    function handleTouchEnd(e) {
        if (!follower.allowed || !follower.started) return;
        if (e.touches && e.touches.length > 0) return;
        setDotPressed(false);
        if (follower.isHover) {
            follower.isHover = false;
            follower.lastHoverEl = null;
            cursorDot.classList.remove('is-hover');
        }
        // Keep the plane visible at its last position after the finger lifts.
        setFollowerVisible(true, false);
    }

    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    document.addEventListener('mouseout', (e) => {
        if (follower.mode === 'touch') return;
        if (!e.relatedTarget) setFollowerVisible(false, false);
    });
    window.addEventListener('blur', () => {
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
            follower.x = Math.min(maxX, Math.max(24, follower.x));
            follower.y = Math.min(maxY, Math.max(24, follower.y));
            if (!follower.rafId) renderPlane();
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
