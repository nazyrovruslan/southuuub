(() => {
    'use strict';
    const hero = document.querySelector('.hero');
    const scene = hero.querySelector('.scene');
    const layer = scene.querySelector('.warmth');
    const ctx = layer.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const life = 1450;
    const trail = [];
    let width, height, radius, frame, pending, lastScroll, previous;

    function reset() {
        cancelAnimationFrame(frame);
        frame = 0;
        pending = previous = null;
        trail.length = 0;
        ctx.clearRect(0, 0, layer.width, layer.height);
    }

    function measure() {
        reset();
        width = hero.clientWidth;
        height = hero.clientHeight;
        // Only a soft colour mask is rasterised here. The photo stays sharp.
        const scale = Math.min(.5, 720 / Math.max(width, height));
        layer.width = Math.max(1, Math.round(width * scale));
        layer.height = Math.max(1, Math.round(height * scale));
        ctx.setTransform(layer.width / width, 0, 0, layer.height / height, 0, 0);
        radius = Math.max(100, Math.min(265, Math.min(width, height) * .28));
        lastScroll = window.scrollY;
    }

    function queue(x, y, source) {
        if (reduced.matches || document.hidden || window.scrollY <= 0) return;
        pending = {x, y, source};
        if (!frame) frame = requestAnimationFrame(render);
    }

    function render(now) {
        frame = 0;
        if (pending) {
            const point = pending;
            pending = null;
            // Keep the stroke continuous even with a fast mouse or trackpad.
            const from = previous && previous.source === point.source && now - previous.time < 110
                ? previous : point;
            const distance = Math.hypot(point.x - from.x, point.y - from.y);
            const steps = Math.min(18, Math.ceil(distance / (radius * .22)));
            if (from === point || distance > radius * .07 || now - from.time > 70) {
                for (let i = 1; i < steps; i++) {
                    trail.push({x: from.x + (point.x - from.x) * i / steps,
                        y: from.y + (point.y - from.y) * i / steps, time: now});
                }
                previous = {...point, time: now};
                trail.push(previous);
            }
        }
        while (trail.length > 64 || (trail.length && now - trail[0].time >= life)) trail.shift();
        ctx.clearRect(0, 0, width, height);
        // Lighten limits the intensity where several strokes cross.
        ctx.globalCompositeOperation = 'lighten';
        for (const point of trail) {
            const heat = 1 - (now - point.time) / life;
            const r = radius * (.55 + .45 * heat);
            const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, r);
            glow.addColorStop(0, 'rgba(255,195,91,.83)');
            glow.addColorStop(.24, 'rgba(255,137,53,.62)');
            glow.addColorStop(.58, 'rgba(245,91,42,.25)');
            glow.addColorStop(1, 'rgba(246,90,36,0)');
            ctx.globalAlpha = heat * heat;
            ctx.fillStyle = glow;
            ctx.fillRect(point.x-r, point.y-r, 2*r, 2*r);
        }
        ctx.globalAlpha = 1;
        if (trail.length) frame = requestAnimationFrame(render);
    }

    function follow(event) {
        const rect = hero.getBoundingClientRect();
        queue(event.clientX - rect.left, event.clientY - rect.top, 'pointer');
    }
    hero.addEventListener('pointermove', follow, {passive:true});
    hero.addEventListener('pointerdown', follow, {passive:true});
    // Native scrolling cancels touch pointers. Carry the warmth along the
    // river at the same height as the moving pixel-stretch boundary.
    window.addEventListener('scroll', () => {
        if (window.scrollY === lastScroll) return;
        lastScroll = window.scrollY;
        const rect = hero.parentElement.getBoundingClientRect();
        const p = -rect.top / Math.max(1, rect.height - height);
        if (p <= 0) { reset(); return; }
        if (p > 1 || pending?.source === 'pointer') return;
        const t = p * (1 + p - p * p);
        const x = width < height ? .8 - .65 * Math.sin(Math.PI * p) : .2 + .65 * p;
        queue(width * x, height * .756806 * t, 'river');
    }, {passive:true});
    measure();
    new ResizeObserver(measure).observe(hero);
    reduced.addEventListener('change', reset);
    document.addEventListener('visibilitychange', reset);
})();
