/* «Уникум» — интерактив черновика: меню, модальное окно, формы, появление блоков, счётчики, галерея. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // каждый блок запускается отдельно: ошибка в одном не должна ломать остальные
  const part = (fn) => { try { fn(); } catch (e) { console.error(e); } };

  /* --- шапка: тень при прокрутке, нижняя панель на телефоне --- */
  part(() => {
    const header = $('#header');
    const bar = $('#mobilebar');
    let shown = null;
    const onScroll = () => {
      const y = scrollY;
      header?.classList.toggle('is-scrolled', y > 8);
      const show = y > 420;
      if (bar && show !== shown) {
        shown = show;
        bar.classList.toggle('is-visible', show);
        bar.inert = !show; // спрятанная панель не должна получать фокус
      }
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  });

  /* --- мобильное меню и выпадающее «Обучение» --- */
  const burger = $('.burger');
  const nav = $('#nav');
  const outside = () => [$('main'), $('.footer'), $('.topbar'), $('.logo', $('#header'))].filter(Boolean);
  const isMenuOpen = () => document.body.classList.contains('is-menu-open');
  const setMenu = (open, { restoreFocus = false } = {}) => {
    if (open === isMenuOpen()) return;
    document.body.classList.toggle('is-menu-open', open);
    burger?.setAttribute('aria-expanded', String(open));
    burger?.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    outside().forEach((el) => { el.inert = open; });
    const bar = $('#mobilebar');
    if (bar) bar.inert = open || !bar.classList.contains('is-visible');
    if (open) $('a, button', nav)?.focus();
    else if (restoreFocus) burger?.focus();
  };
  const toggleDrop = (li, open) => {
    li.classList.toggle('is-open', open);
    if (!open && li.matches(':hover')) li.classList.add('is-dismissed'); // закрытое по клику/Esc не открывается снова от наведения, пока курсор не уйдёт
    $('button', li)?.setAttribute('aria-expanded', String(open));
  };
  part(() => {
    burger?.addEventListener('click', () => setMenu(!isMenuOpen(), { restoreFocus: true }));
    $$('.nav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    // при переходе на широкий экран меню-оверлей закрываем, чтобы не осталось inert
    matchMedia('(min-width: 1081px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

    $$('.nav__item--drop').forEach((li) => {
      const btn = $('button', li);
      btn.addEventListener('click', () => { const open = !li.classList.contains('is-open'); li.classList.remove('is-dismissed'); toggleDrop(li, open); });
      li.addEventListener('mouseleave', () => li.classList.remove('is-dismissed'));
      // уход фокуса из пункта закрывает подменю (на десктопе)
      li.addEventListener('focusout', (e) => { if (innerWidth > 1080 && !li.contains(e.relatedTarget)) toggleDrop(li, false); });
    });
    document.addEventListener('click', (e) => {
      if (innerWidth > 1080) $$('.nav__item--drop.is-open').forEach((li) => { if (!li.contains(e.target)) toggleDrop(li, false); });
    });
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const drop = $('.nav__item--drop.is-open');
      if (drop) { toggleDrop(drop, false); $('button', drop)?.focus(); return; }
      if (isMenuOpen()) setMenu(false, { restoreFocus: true });
    });
    // подсветка «Обучение» на страницах раздела
    const sectionBtn = $('.nav__item--drop > .nav__link');
    if (sectionBtn && /(programs|sad|camp)\.html/.test(location.pathname)) sectionBtn.setAttribute('aria-current', 'page');
  });

  /* --- модальное окно заявки --- */
  const modal = $('#lead-modal');
  const texts = {
    excursion: ['Записаться на экскурсию', 'Покажем школу, классы и территорию, познакомим с учителями и ответим на вопросы. Перезвоним в течение рабочего дня.', 'Запись на экскурсию'],
    lead: ['Оставить заявку', 'Расскажите, в какой класс или группу ищете место, — перезвоним, ответим на вопросы и расскажем об условиях.', 'Заявка на поступление'],
    trial: ['Пробный день в детском саду', 'Приходите с ребёнком на бесплатный пробный день: познакомитесь с группой, воспитателями и распорядком.', 'Пробный день в детском саду'],
    camp: ['Записаться в летний клуб', 'Оставьте контакты — расскажем о сменах, программе и свободных местах.', 'Летний клуб'],
  };
  const resetErrors = (form) => {
    $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
    $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    const fail = $('.form__fail', form);
    if (fail) fail.hidden = true;
  };
  part(() => {
    if (!modal) return;
    $$('[data-modal]').forEach((b) => b.addEventListener('click', () => {
      const [t, p, type] = texts[b.dataset.modal] || texts.lead;
      $('[data-modal-title]', modal).textContent = t;
      $('[data-modal-text]', modal).textContent = p;
      const f = $('form', modal);
      f.classList.remove('is-done');
      resetErrors(f);
      if (f.elements.form_type) f.elements.form_type.value = type;
      if (f.elements.grade) f.elements.grade.value = b.dataset.grade || '';
      setMenu(false);
      modal.showModal();
      document.documentElement.style.overflow = 'hidden';
    }));
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.close(); });
    modal.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  });

  /* --- формы: маска телефона, проверка, отправка --- */
  // 10 цифр номера без кода страны
  const phoneDigits = (raw) => {
    let d = raw.replace(/\D/g, '');
    if (/^\s*\+\s*7/.test(raw)) d = d.slice(1); // «+7 …» — код страны уже есть
    else if (d.length === 11 && /^[78]/.test(d)) d = d.slice(1); // 8 912… или 7 912…
    return d.slice(0, 10);
  };
  const fmtPhone = (p) => {
    let out = '+7 (' + p.slice(0, 3);
    if (p.length > 3) out += ') ' + p.slice(3, 6);
    if (p.length > 6) out += '-' + p.slice(6, 8);
    if (p.length > 8) out += '-' + p.slice(8, 10);
    return out;
  };
  part(() => $$('[data-phone]').forEach((i) => {
    i.addEventListener('input', (e) => {
      const p = phoneDigits(i.value);
      i.value = !p && e.inputType?.startsWith('delete') ? '' : fmtPhone(p);
    });
    i.addEventListener('paste', (e) => {
      const text = e.clipboardData?.getData('text');
      if (!text) return;
      e.preventDefault();
      i.value = fmtPhone(phoneDigits(text));
      i.dispatchEvent(new Event('change', { bubbles: true }));
    });
    i.addEventListener('focus', () => { if (!i.value) i.value = '+7 ('; });
    i.addEventListener('blur', () => { if (!phoneDigits(i.value)) i.value = ''; });
  }));

  const check = (form) => {
    let firstBad = null;
    const mark = (el, bad) => {
      if (!el) return;
      const field = el.closest('.field') || el.closest('.consent');
      field?.classList.toggle('is-invalid', bad);
      el.setAttribute('aria-invalid', String(bad));
      const err = field?.querySelector('.field__error');
      if (err?.id) el.setAttribute('aria-describedby', err.id);
      if (bad && !firstBad) firstBad = el;
    };
    const { name, phone, consent } = form.elements;
    mark(name, !name || name.value.trim().length < 2);
    mark(phone, !phone || phoneDigits(phone.value).length !== 10);
    mark(consent, consent && !consent.checked);
    firstBad?.focus();
    return !firstBad;
  };

  part(() => $$('[data-lead-form]').forEach((form) => {
    if (form.elements.page) form.elements.page.value = document.title;
    form.addEventListener('change', (e) => { if (e.target.closest('.is-invalid')) check(form); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.elements.website?.value) return; // ловушка для ботов
      if (!check(form)) return;
      const btn = $('[type=submit]', form);
      const fail = $('.form__fail', form);
      if (fail) fail.hidden = true;
      const label = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Отправляем…';
      try {
        // Черновик: отправка в демо-режиме. На WordPress форма уйдёт в admin-ajax и на почту школы.
        // Демо на статическом хостинге (GitHub Pages): сервера нет, заявку не отправляем и честно об этом пишем
        if (/.github.io$/.test(location.hostname)) {
          await new Promise((r) => setTimeout(r, 500));
          const done = $('.form__done', form);
          $('h3', done).textContent = 'Демо-версия: заявка не отправлена';
          $('p', done).innerHTML = 'Так будет выглядеть подтверждение. Это черновик нового сайта, заявки отсюда не уходят. Чтобы записаться, позвоните: <a href="tel:+74951984040">+7&nbsp;(495)&nbsp;198-40-40</a>';
        } else {
          const res = await fetch(form.action, { method: 'POST', body: new FormData(form) });
          if (!res.ok) throw new Error('HTTP ' + res.status);
        }
        form.reset();
        form.classList.add('is-done');
        $('.form__done h3', form)?.focus();
        // ym(XXXXXX, 'reachGoal', 'lead') — цель Метрики подключается вместе со счётчиком
      } catch (err) {
        console.error(err);
        if (fail) fail.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });
  }));

  /* --- появление блоков при прокрутке --- */
  part(() => {
    const reveals = $$('.reveal');
    if (!reduce && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      reveals.forEach((el) => io.observe(el));
    } else reveals.forEach((el) => el.classList.add('is-in'));
  });

  /* --- счётчики: в разметке настоящее число; анимация только если блок ещё не на экране --- */
  part(() => {
    const counters = $$('[data-count]');
    if (reduce || !('IntersectionObserver' in window)) return;
    const node = (el) => [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()) || el.firstChild;
    const run = (el) => {
      const to = +el.dataset.count;
      const t = node(el);
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / 1400);
        t.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString('ru-RU');
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const co = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { run(en.target); co.unobserve(en.target); }
    }), { threshold: 0.6 });
    counters.forEach((c) => {
      const r = c.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) return; // уже виден при загрузке — не мигаем
      co.observe(c);
    });
  });

  /* --- подменю-якоря на странице: подсветка текущего раздела --- */
  part(() => {
    const sub = $$('.subnav a');
    if (!sub.length || !('IntersectionObserver' in window)) return;
    const scroller = sub[0].closest('.subnav__in') || sub[0].parentElement;
    const map = new Map(sub.map((a) => [a.getAttribute('href').slice(1), a]));
    const so = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      sub.forEach((a) => a.classList.remove('is-active'));
      const a = map.get(en.target.id);
      if (!a) return;
      a.classList.add('is-active');
      // прокручиваем только саму полосу подменю, не страницу
      if (scroller.scrollWidth > scroller.clientWidth) scroller.scrollTo({ left: scroller.scrollLeft + a.getBoundingClientRect().left - scroller.getBoundingClientRect().left - (scroller.clientWidth - a.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
    }), { rootMargin: '-40% 0px -55% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) so.observe(s); });
  });

  /* --- фильтр галереи и новостей --- */
  part(() => $$('[data-filter-group]').forEach((group) => {
    const target = $(group.dataset.filterGroup);
    if (!target) return;
    const status = document.createElement('p');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    group.after(status);
    $$('.chip', group).forEach((chip) => chip.addEventListener('click', () => {
      $$('.chip', group).forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      const f = chip.dataset.filter;
      const all = $$('[data-cat]', target);
      all.forEach((it) => { it.hidden = f !== 'all' && it.dataset.cat !== f && !it.dataset.cat.split(/\s+/).includes(f); });
      status.textContent = `Показано ${all.filter((it) => !it.hidden).length} из ${all.length}`;
    }));
  }));

  /* --- просмотр фото --- */
  part(() => {
    const lb = $('#lightbox');
    if (!lb) return;
    const img = $('img', lb);
    const cap = $('figcaption', lb);
    let items = [];
    let idx = 0;
    const show = (i) => {
      idx = (i + items.length) % items.length;
      const a = items[idx];
      const pic = a.querySelector('img');
      img.src = a.getAttribute('href');
      img.alt = pic?.alt || '';
      cap.textContent = a.closest('figure')?.querySelector('figcaption')?.textContent || pic?.alt || '';
      const multi = items.length > 1;
      $('.lightbox__prev', lb).hidden = !multi;
      $('.lightbox__next', lb).hidden = !multi;
    };
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-lightbox] a');
      if (!a) return;
      e.preventDefault();
      items = $$('a', a.closest('[data-lightbox]')).filter((x) => !x.closest('[hidden]'));
      show(items.indexOf(a));
      lb.showModal(); // <dialog>: фокус остаётся внутри, Esc закрывает, фокус возвращается к фото
      document.documentElement.style.overflow = 'hidden';
    });
    $('.lightbox__close', lb).addEventListener('click', () => lb.close());
    $('.lightbox__prev', lb).addEventListener('click', () => show(idx - 1));
    $('.lightbox__next', lb).addEventListener('click', () => show(idx + 1));
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('close', () => { document.documentElement.style.overflow = ''; img.src = 'data:,'; });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
  });

  window.unikumReady = true;
})();
