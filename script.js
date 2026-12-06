/* DATABASE DES PJ */
const projectsData = {
    interaction: [
        { img: 'assets/p_luckygate1.webp',  link: 'p_luckygate.html' },
        { img: 'assets/p_yeti1.webp',  link: 'p_yeti.html' },
    ],
    uiux: [
        { img: 'assets/p_paperlab2.webp',  link: 'p_paperlab.html' },
        { img: 'assets/p_chenevert1.webp',  link: 'p_chenevert.html' },
    ],
    livre: [
        { img: 'assets/p_jardin1.webp',  link: 'p_jardin.html' },
        { img: 'assets/p_cirque1.webp',  link: 'p_cirque.html' },
    ],
    illustration: [
        { img: 'assets/illustration1.webp'},
        { img: 'assets/illustration2.webp'},
        //{ img: 'assets/illustration3.webp'},
        { img: 'assets/illustration4.webp'},
        { img: 'assets/illustration5.webp'}
    ]
};


const mascotImages = {
    neutral: 'assets/apple_neutral.png',
    hungry:  'assets/apple_gourmand.png',
    sleep:   'assets/apple_sleep.png',
    wink:    'assets/apple_wink.png',
    ouch:    'assets/apple_ouch.png',
    angry:   'assets/apple_angry.png'
};


const FILTER_CLASSES = ['active', ...Object.keys(projectsData).map(c => `active-${c}`)];
const CONFETTI_COLORS = ['#FF502D', '#3BD6FF', '#FFE545', '#8BFF3B'];
const MAX_CONFETTI = 150;


const $ = id => document.getElementById(id);

const isOver = (x, y, r) => x > r.left && x < r.right && y > r.top && y < r.bottom;

function trackPointer(onMove, onEnd) {
    const end = e => {
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', end);
        document.removeEventListener('pointercancel', end);
        onEnd(e);
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
}


/* ILLUSTS OVERLAY PREVIEW */
const previewOverlay = $('preview-overlay');
const previewImage = $('preview-image');

function openPreview(src) {
    if (!previewOverlay) return;
    previewImage.src = src;
    previewOverlay.classList.add('open');
}

function closePreview() {
    previewOverlay?.classList.remove('open');
}

if (previewOverlay) {
    previewOverlay.addEventListener('click', e => {
        if (e.target !== previewImage) closePreview();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closePreview();
    });
}


/* CERCLES + CONFETTIS MOUSE REPULSION */
const circles = [];
const confettis = [];

function createCircles() {
    const layer = $('circle-layer');
    if (!layer) return;

    const COLS = 4, ROWS = 2;
    const cellW = 100 / COLS, cellH = 100 / ROWS;

    for (let i = 0; i < COLS * ROWS; i++) {
        const el = document.createElement('div');
        el.className = 'circle';
        el.style.width = el.style.height = '25px';
        el.style.background = CONFETTI_COLORS[i % 4];
        el.style.left = (i % COLS) * cellW + 5 + Math.random() * (cellW - 15) + 'vw';
        el.style.top = Math.floor(i / COLS) * cellH + 5 + Math.random() * (cellH - 15) + 'vh';
        layer.appendChild(el);
        circles.push({ el, x: 0, y: 0, pushed: false });
    }
    measureCircles();
}

function measureCircles() {
    circles.forEach(c => {
        c.x = c.el.offsetLeft + c.el.offsetWidth / 2;
        c.y = c.el.offsetTop + c.el.offsetHeight / 2;
    });
}

function repel(items, mouseX, mouseY, radius, strength) {
    for (const item of items) {
        const dx = item.x - mouseX;
        const dy = item.y - mouseY;
        const distance = Math.hypot(dx, dy);

        if (distance > 0 && distance < radius) {
            const k = (radius - distance) / radius * strength / distance;
            item.el.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
            item.pushed = true;
        } else if (item.pushed) {
            item.el.style.transform = '';
            item.pushed = false;
        }
    }
}

function spawnConfetti(rect) {
    const angle = Math.random() * Math.PI * 2;
    const start = Math.max(rect.width, rect.height) / 2 * (0.9 + Math.random() * 0.2);
    const travel = 40 + Math.random() * 100;
    const cos = Math.cos(angle), sin = Math.sin(angle);

    const x = rect.left + rect.width / 2 + cos * start;
    const y = rect.top + rect.height / 2 + sin * start;

    const el = document.createElement('div');
    el.className = 'mascot-confetti';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    el.style.setProperty('--cx', `${cos * travel}px`);
    el.style.setProperty('--cy', `${sin * travel}px`);
    document.body.appendChild(el);

    el.addEventListener('animationend', () => {
        const finalX = x + cos * travel, finalY = y + sin * travel;
        el.style.animation = 'none';
        el.style.left = finalX + 'px';
        el.style.top = finalY + 'px';
        confettis.push({ el, x: finalX + 12.5, y: finalY + 12.5, pushed: false });
        // remove confettis
        if (confettis.length > MAX_CONFETTI) confettis.shift().el.remove();
    }, { once: true });
}


/* MASCOTTE + BULLES */
function createMascot() {
    const mascot = $('mascot');
    const img = $('mascot-img');
    const container = $('bubble-container');
    if (!mascot || !container) return null;

    Object.values(mascotImages).forEach(src => { new Image().src = src; });

    const DRAG_THRESHOLD = 5;
    const CLICK_TIME_MAX = 120;
    const SHAKE_DECAY = 0.85;
    const SHAKE_THRESHOLD = 200;

    let sleepTimer, stateTimer, openTimer;
    let locked = false;
    let draggedBubble = null;
    let draggingMascot = false;
    const pos = { x: 0, y: 0 };

    const setImage = key => {
        if (img.getAttribute('src') !== mascotImages[key]) img.src = mascotImages[key];
    };

    const move = (x, y) => {
        mascot.style.setProperty('--mx', `${x}px`);
        mascot.style.setProperty('--my', `${y}px`);
    };

    function clearTimers() {
        clearTimeout(sleepTimer);
        clearTimeout(stateTimer);
    }

    function rest() {
        mascot.classList.remove('ouch-shaking', 'winking');
        locked = false;
        wake();
    }

    function wake() {
        clearTimeout(sleepTimer);
        if (locked) return;
        setImage('neutral');
        sleepTimer = setTimeout(() => setImage('sleep'), 5000);
    }

    function setTemporaryState(key, shake, duration) {
        clearTimers();
        locked = true;
        setImage(key);
        mascot.classList.toggle('ouch-shaking', shake);
        mascot.classList.toggle('winking', key === 'wink');
        stateTimer = setTimeout(rest, duration);
    }

    /* glisser mascotte */
    mascot.addEventListener('pointerdown', e => {
        if (e.button !== 0 || draggedBubble) return;
        e.preventDefault();

        const rect = mascot.getBoundingClientRect();
        const offsetX = e.clientX - rect.left, offsetY = e.clientY - rect.top;
        const startX = e.clientX, startY = e.clientY, startTime = Date.now();
        let lastX = startX, lastY = startY, lastTime = performance.now();
        let shake = 0, loopId = null;

        clearTimers();
        draggingMascot = true;

        const confettiLoop = () => {
            shake *= SHAKE_DECAY;
            if (shake > SHAKE_THRESHOLD) {
                spawnConfetti(mascot.getBoundingClientRect());
                shake -= SHAKE_THRESHOLD * 0.8;
            }
            loopId = requestAnimationFrame(confettiLoop);
        };

        trackPointer(ev => {
            if (!loopId) {
                if (Math.hypot(ev.clientX - startX, ev.clientY - startY) <= DRAG_THRESHOLD) return;
                locked = true;
                setImage('ouch');
                mascot.classList.add('dragging-mascot', 'ouch-shaking');
                loopId = requestAnimationFrame(confettiLoop);
            }

            pos.x = ev.clientX - offsetX - window.innerWidth / 2 + mascot.offsetWidth / 2;
            pos.y = ev.clientY - offsetY - window.innerHeight / 2 + mascot.offsetHeight / 2;
            move(pos.x, pos.y);

            const now = performance.now();
            const speed = Math.hypot(ev.clientX - lastX, ev.clientY - lastY) / Math.max(now - lastTime, 1) * 1000;
            shake = Math.max(shake, speed * 0.1);
            lastX = ev.clientX; lastY = ev.clientY; lastTime = now;
        }, () => {
            draggingMascot = false;
            cancelAnimationFrame(loopId);
            mascot.classList.remove('dragging-mascot');
            if (!loopId && Date.now() - startTime < CLICK_TIME_MAX) setTemporaryState('wink', false, 150);
            else rest();
        });
    });

    /* glisser bulle */
    function startDrag(e) {
        if (e.button !== 0) return;
        e.preventDefault();

        const bubble = e.currentTarget;
        const rect = bubble.getBoundingClientRect();
        const offsetX = e.clientX - rect.left, offsetY = e.clientY - rect.top;

        draggedBubble = bubble;
        clearTimers();
        clearTimeout(openTimer);
        locked = true;
        setImage('hungry');
        mascot.classList.remove('ouch-shaking', 'winking');
        bubble.style.left = rect.left + 'px';
        bubble.style.top = rect.top + 'px';
        bubble.classList.add('dragging');

        trackPointer(ev => {
            bubble.style.left = ev.clientX - offsetX + 'px';
            bubble.style.top = ev.clientY - offsetY + 'px';
            document.body.classList.toggle('is-over-mascot',
                isOver(ev.clientX, ev.clientY, mascot.getBoundingClientRect()));
        }, ev => {
            const b = bubble.getBoundingClientRect();
            const fed = ev.type === 'pointerup' &&
                isOver(b.left + b.width / 2, b.top + b.height / 2, mascot.getBoundingClientRect());

            draggedBubble = null;
            document.body.classList.remove('is-over-mascot');
            keepPosition(bubble);
            bubble.classList.remove('dragging');

            if (!fed) return setTemporaryState('angry', true, 800);

            setTemporaryState('hungry', false, 800);
            openTimer = setTimeout(() => {
                const { preview, link } = bubble.dataset;
                if (preview) openPreview(preview);
                else if (link) window.location.href = link;
            }, 800);
        });
    }

    /* responsive bubble */
    function keepPosition(bubble) {
        const size = bubble.offsetWidth;
        const clamp = v => Math.min(Math.max(v, 0), 1);
        bubble.style.setProperty('--x', clamp(parseFloat(bubble.style.left) / (window.innerWidth - size)));
        bubble.style.setProperty('--y', clamp((parseFloat(bubble.style.top) - 90) / (window.innerHeight - size - 170)));
        bubble.style.left = bubble.style.top = '';
    }

    /* bubbles on sides */
    function scatter(count) {
        const W = window.innerWidth, H = window.innerHeight;
        const size = Math.min(Math.max(Math.min(W * 0.14, H * 0.22), 72), 200);
        const r = size / 2;
        const spanX = Math.max(W - size, 1), spanY = Math.max(H - size - 170, 1);

        const obstacles = ['.main-title', '.consigne', '.home-sidebar', '.nav-links', '.mode-toggle']
            .map(sel => document.querySelector(sel)?.getBoundingClientRect()).filter(Boolean);
        const hitsObstacle = (cx, cy) => obstacles.some(o => {
            const nx = Math.min(Math.max(cx, o.left), o.right), ny = Math.min(Math.max(cy, o.top), o.bottom);
            return Math.hypot(cx - nx, cy - ny) < r + 8;
        });
        const appleHalf = mascot.getBoundingClientRect().width / 2 * 0.75;
        const inCenter = cx => Math.abs(cx - W / 2) < appleHalf + r * 0.2;

        const placed = [];
        for (let i = 0; i < count; i++) {
            const left = placed.filter(p => p.cx < W / 2).length;
            const right = placed.length - left;
            const wantLeft = left === right ? Math.random() < 0.5 : left < right;
            const rules = [
                (cx, cy) => (cx < W / 2) === wantLeft && !inCenter(cx) && !hitsObstacle(cx, cy),
                (cx, cy) => !inCenter(cx) && !hitsObstacle(cx, cy),
                (cx, cy) => !hitsObstacle(cx, cy),
                () => true
            ];
            let best = null;
            for (const ok of rules) {
                let bestDist = -1;
                for (let t = 0; t < 80; t++) {
                    const x = Math.random(), y = Math.random();
                    const cx = x * spanX + r, cy = 90 + y * spanY + r;
                    if (!ok(cx, cy)) continue;
                    const d = placed.reduce((m, p) => Math.min(m, Math.hypot(cx - p.cx, cy - p.cy)), Infinity);
                    if (d > bestDist) { bestDist = d; best = { x, y, cx, cy }; }
                }
                if (best) break;
            }
            placed.push(best);
        }
        return placed;
    }

    function createBubble(project, category, spot) {
        const bubble = document.createElement('div');
        bubble.className = `bubble-project bubble-${category}`;
        bubble.style.backgroundImage = `url('${project.img}')`;
        bubble.style.setProperty('--x', spot.x);
        bubble.style.setProperty('--y', spot.y);
        bubble.style.animationDuration = 4 + Math.random() * 3 + 's';
        if (project.link) bubble.dataset.link = project.link;
        else bubble.dataset.preview = project.img;
        bubble.addEventListener('pointerdown', startDrag);
        return bubble;
    }

    window.addEventListener('resize', () => {
        pos.x = pos.y = 0;
        move(0, 0);
    });

    wake();

    return {
        render(list) {
            const spots = scatter(list.length);
            container.replaceChildren(...list.map(([project, cat], i) => createBubble(project, cat, spots[i])));
        },
        /* mascotte suit mouse */
        follow(e) {
            if (draggingMascot || (locked && !draggedBubble)) return;
            const divisor = draggedBubble ? 15 : 50;
            move((e.clientX - window.innerWidth / 2) / divisor + pos.x,
                 (e.clientY - window.innerHeight / 2) / divisor + pos.y);
            if (!draggedBubble) wake();
        }
    };
}


/* GRILLE (mode standard) */
function createCard([project, category], index, single) {
    const card = document.createElement('a');
    card.className = `project-card card-${category}${!single || index === 0 ? ' hero' : ''}`;
    card.style.backgroundImage = `url('${project.img}')`;
    card.href = project.link || '#';
    card.setAttribute('aria-label', `Projet ${category} ${index + 1}`);
    if (!project.link) {
        card.addEventListener('click', e => {
            e.preventDefault();
            openPreview(project.img);
        });
    }
    return card;
}


/* INITIALISATION */
createCircles();
const mascot = createMascot();
const homeGrid = $('home-grid');
const modeToggle = $('mode-toggle');
const filterButtons = document.querySelectorAll('.filter-btn');

const selected = { experimental: null, standard: null };
const currentMode = () => document.body.classList.contains('mode-standard') ? 'standard' : 'experimental';

function projectList(category) {
    const cats = category ? [category] : Object.keys(projectsData);
    return cats.flatMap(cat => projectsData[cat].map(p => [p, cat]));
}

function render() {
    const mode = currentMode();
    const category = selected[mode];
    if (mode === 'standard') {
        homeGrid.replaceChildren(...projectList(category).map((item, i) => createCard(item, i, category)));
    } else {
        mascot?.render(projectList(category));
    }
}

function highlightFilter() {
    const category = selected[currentMode()];
    filterButtons.forEach(btn => {
        btn.classList.remove(...FILTER_CLASSES);
        if (btn.dataset.filter === category) btn.classList.add('active', `active-${category}`);
    });
}

filterButtons.forEach(btn => btn.addEventListener('click', () => {
    const mode = currentMode();
    selected[mode] = selected[mode] === btn.dataset.filter ? null : btn.dataset.filter;
    highlightFilter();
    render();
}));

if (modeToggle && homeGrid) {
    modeToggle.addEventListener('click', () => {
        const standard = document.body.classList.toggle('mode-standard');
        modeToggle.textContent = standard ? 'mode expérimental ()' : 'mode standard ()';
        if (standard) selected.standard = null;
        highlightFilter();
        if (standard) render();
    });
    render();
}


let pointer = null;
document.addEventListener('pointermove', e => {
    const waiting = pointer !== null;
    pointer = e;
    if (waiting) return;
    requestAnimationFrame(() => {
        mascot?.follow(pointer);
        repel(circles, pointer.clientX, pointer.clientY, 150, 40);
        repel(confettis, pointer.clientX, pointer.clientY, 80, 20);
        pointer = null;
    });
});

window.addEventListener('resize', measureCircles);