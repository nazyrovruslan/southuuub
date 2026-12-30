(function () {
    'use strict';


    /* ---------- 1. настройки ----------
       Ссылки уже стоят в HTML. Чтобы поменять их без правки разметки, перед </body> можно добавить
       <script id="site-config" type="application/json">{"ticketLink": "https://…"}</script>.
       Ключ совпадает с атрибутом data-link у ссылок. */
    var config = { ticketsApiUrl: '', ticketsEventId: 'sh2027' };
    var configEl = document.getElementById('site-config');
    if (configEl) {
        try {
            var cms = JSON.parse(configEl.textContent || '{}');
            Object.keys(cms).forEach(function (key) {
                if (typeof cms[key] !== 'string') return;
                config[key] = cms[key];
                document.querySelectorAll('[data-link="' + key + '"]').forEach(function (a) { a.href = cms[key]; });
            });
        } catch (e) {
            console.warn('site-config: некорректный JSON', e);
        }
    }

    /* ---------- 3. меню и попапы ----------
       Кнопка с data-open="<id>" открывает окно с этим id. Закрывается кнопкой data-close, Esc,
       а попапы ещё и кликом по фону (data-backdrop). Пока окно открыто, страница не прокручивается. */
    var openDialog = null;
    var opener = null;
    var hooks = {};

    function show(id, from) {
        var dlg = document.getElementById(id);
        if (!dlg || dlg === openDialog) return;
        if (openDialog) { from = opener; hide(); }
        document.querySelector('main').inert = true;
        openDialog = dlg;
        opener = from || null;
        if (opener) opener.setAttribute('aria-expanded', 'true');
        document.documentElement.style.overflow = 'hidden';
        dlg.hidden = false;
        // кадр на то, чтобы окно отрисовалось прозрачным, потом плавное появление
        requestAnimationFrame(function () { requestAnimationFrame(function () { if (openDialog === dlg) dlg.classList.add('is-open'); }); });
        // фокус на само окно, а не на крестик: иначе Safari рисует вокруг крестика синюю рамку
        dlg.focus({ preventScroll: true });
        if (hooks[id] && hooks[id].open) hooks[id].open(dlg);
    }

    function hide() {
        var dlg = openDialog;
        if (!dlg) return;
        openDialog = null;
        document.querySelector('main').inert = false;
        dlg.classList.remove('is-open');
        document.documentElement.style.overflow = '';
        if (opener) { opener.removeAttribute('aria-expanded'); opener.focus({ preventScroll: true }); opener = null; }
        var finished = false;
        function onEnd(e) { if (e.target === dlg) finish(); }
        function finish() {
            dlg.removeEventListener('transitionend', onEnd);
            if (finished || dlg.classList.contains('is-open')) return;
            finished = true;
            dlg.hidden = true;
            if (hooks[dlg.id] && hooks[dlg.id].closed) hooks[dlg.id].closed(dlg);
        }
        dlg.addEventListener('transitionend', onEnd);
        setTimeout(finish, 400); // если transitionend не придёт (вкладка в фоне, без анимаций)
    }

    document.addEventListener('click', function (e) {
        var openBtn = e.target.closest('[data-open]');
        if (openBtn) { show(openBtn.dataset.open, openBtn); return; }
        if (!openDialog) return;
        if (e.target.closest('[data-close]') || (e.target === openDialog && openDialog.hasAttribute('data-backdrop'))) hide();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });

    // ролик: видео загружается при открытии и стартует без звука; звук — кнопкой или нажатием на видео,
    // после этого появляются обычные контролы. При закрытии видео выгружается и в следующий раз идёт сначала.
    (function () {
        var reel = document.getElementById('reel');
        if (!reel) return;
        var video = reel.querySelector('video');
        var sound = reel.querySelector('.reel__sound');
        function unmute() {
            if (!video.muted) return;
            video.muted = false;
            var p = video.play();
            if (p && p.catch) p.catch(function () {});
        }
        video.addEventListener('click', unmute);
        sound.addEventListener('click', unmute);
        video.addEventListener('volumechange', function () {
            video.controls = !video.muted;
            sound.hidden = !video.muted;
        });
        hooks.reel = {
            open: function () {
                video.muted = true;
                video.controls = false;
                sound.hidden = false;
                video.src = video.dataset.src;
                var p = video.play();
                if (p && p.catch) p.catch(function () {});
            },
            closed: function () {
                video.pause();
                video.removeAttribute('src');
                video.load();
            },
        };
    })();

    /* ---------- 4. Буквы по логике block-with-u-animate на southhub.ru ---------- */
    function setupPattern() {
        const block = document.querySelector('[data-pattern]');
        if (!block) return;
        const hover = matchMedia('(any-hover: hover)');
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        let active, pulseTimer, resetTimer;
        let visible = false;

        // The logo offsets the first row. Match by actual centre rather
        // than DOM index, without skipping across the slogan or logo.
        function above(cell) {
            const row = cell.parentElement;
            const upper = row.previousElementSibling;
            if (!upper) return null;
            const x = cell.getBoundingClientRect().left;
            const count = row.parentElement.classList.contains('pattern__grid--mob') ? 6 : 12;
            let distance = row.clientWidth / (count - 1) / 2;
            let closest = null;
            for (const candidate of upper.querySelectorAll('.pattern__cell')) {
                const dx = Math.abs(candidate.getBoundingClientRect().left - x);
                if (dx < distance) {
                    closest = candidate;
                    distance = dx;
                }
            }
            return closest;
        }

        let neighbors = [];
        function highlight(cell) {
            active?.classList.remove('is-active');
            neighbors.forEach(el => el.classList.remove('is-neighbor'));
            neighbors = [];
            active = cell;
            if (!cell) return;
            neighbors = [cell.previousElementSibling, cell.nextElementSibling, above(cell)]
                .filter(el => el?.matches('.pattern__cell'));
            cell.classList.add('is-active');
            neighbors.forEach(el => el.classList.add('is-neighbor'));
        }

        // Stable 50px target, independent of the animated image dimensions.
        const cells = Array.from(block.querySelectorAll('[data-wave]'), letter => {
            const cell = document.createElement('span');
            cell.className = 'pattern__cell';
            letter.replaceWith(cell);
            cell.append(letter);
            cell.addEventListener('pointerenter', event => {
                if (event.pointerType === 'touch') return;
                clearInterval(pulseTimer);
                clearTimeout(resetTimer);
                highlight(cell);
            });
            cell.addEventListener('pointerleave', () => {
                if (active === cell) highlight(null);
            });
            return cell;
        });

        function sync() {
            clearInterval(pulseTimer);
            clearTimeout(resetTimer);
            highlight(null);
            if (!visible || document.hidden || hover.matches || reduced.matches) return;
            const pool = cells.filter(cell => cell.getClientRects().length);
            if (!pool.length) return;
            function pulse() {
                highlight(pool[Math.floor(Math.random() * pool.length)]);
                resetTimer = setTimeout(() => highlight(null), 500);
            }
            pulse();
            pulseTimer = setInterval(pulse, 1500);
        }

        hover.addEventListener('change', sync);
        reduced.addEventListener('change', sync);
        document.addEventListener('visibilitychange', sync);
        new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
        }).observe(block);
    }

    /* ---------- 5. виджет билетов ----------
       GET <ticketsApiUrl>?event=<ticketsEventId> →
       { "tickets": [{ "id": "standard", "title": "Стандарт", "price": 150000, "currency": "RUB",
                       "description": "…", "url": "https://lk.southhub.ru/…", "available": true }] }
       Состояния: загрузка, ошибка с повтором, пусто, список. Ошибка API не ломает остальную страницу. */
    function setupTickets() {
        var section = document.querySelector('[data-tickets]');
        if (!section || !config.ticketsApiUrl) return;
        var body = section.querySelector('[data-tickets-body]');
        section.hidden = false;

        function esc(s) {
            return String(s).replace(/[&<>"']/g, function (ch) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
            });
        }
        function price(t) {
            try {
                return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: t.currency || 'RUB', maximumFractionDigits: 0 }).format(t.price);
            } catch (e) {
                return (t.price + ' ' + (t.currency || '')).trim();
            }
        }
        // в ссылку попадают только http(s)-адреса
        function safeUrl(u) {
            try { var url = new URL(u, location.href); return /^https?:$/.test(url.protocol) ? url.href : '#'; } catch (e) { return '#'; }
        }

        function load() {
            section.setAttribute('aria-busy', 'true');
            body.innerHTML = '<p class="tickets__note" role="status">Загружаем тарифы…</p>';
            var url = new URL(config.ticketsApiUrl, location.href);
            if (config.ticketsEventId) url.searchParams.set('event', config.ticketsEventId);
            var ctrl = window.AbortController ? new AbortController() : null;
            var timedOut = false;
            var timer = setTimeout(function () { timedOut = true; if (ctrl) ctrl.abort(); }, 10000);
            fetch(url.href, { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: ctrl && ctrl.signal })
                .then(function (res) {
                    if (!res.ok) throw new Error('Ошибка сервера (' + res.status + ')');
                    return res.json().catch(function () { throw new Error('Сервер вернул не JSON'); });
                }, function () {
                    throw new Error(timedOut ? 'Сервер не ответил вовремя' : 'Нет связи с сервером');
                })
                .then(function (data) {
                    // неполные записи не показываем, чтобы одна битая строка в API не ломала виджет
                    var list = Array.isArray(data && data.tickets) ? data.tickets.filter(function (t) {
                        return t && t.title && typeof t.price === 'number' && t.url;
                    }) : [];
                    body.innerHTML = list.length
                        ? '<ul class="tickets__list">' + list.map(function (t) {
                            return '<li class="tickets__item">' +
                                '<h3 class="tickets__name">' + esc(t.title) + '</h3>' +
                                (t.description ? '<p class="tickets__desc">' + esc(t.description) + '</p>' : '') +
                                '<p class="tickets__price">' + esc(price(t)) + '</p>' +
                                (t.available !== false
                                    ? '<a href="' + esc(safeUrl(t.url)) + '" target="_blank" rel="noopener" class="btn btn--solid tickets__buy">Купить билет</a>'
                                    : '<p class="tickets__sold">Распродано</p>') +
                                '</li>';
                        }).join('') + '</ul>'
                        : '<p class="tickets__note">Продажа билетов скоро откроется.</p>';
                })
                .catch(function (e) {
                    body.innerHTML = '<div class="tickets__note" role="alert"><p>Не удалось загрузить тарифы. ' + esc(e.message) +
                        '</p><button type="button" class="btn tickets__retry">Повторить</button></div>';
                    body.querySelector('.tickets__retry').addEventListener('click', load);
                })
                .then(function () { clearTimeout(timer); section.removeAttribute('aria-busy'); });
        }
        load();
    }


    setupPattern();
    setupTickets();
})();
