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
    excursion: ['Записаться на экскурсию', 'Покажем школу, классы и территорию, познакомим с учителями и ответим на вопросы. Перезвоним в течение рабочего дня.', 'Запись на экскурсию', 'Записаться на экскурсию', true],
    lead: ['Оставить заявку', 'Расскажите, в какой класс или группу ищете место, — перезвоним, ответим на вопросы и расскажем об условиях.', 'Заявка на поступление', 'Отправить заявку', false],
    trial: ['Пробный день в детском саду', 'Приходите с ребёнком на бесплатный пробный день: познакомитесь с группой, воспитателями и распорядком.', 'Пробный день в детском саду', 'Записаться на пробный день', true],
    camp: ['Записаться в летний клуб', 'Оставьте контакты — расскажем о сменах, программе и свободных местах.', 'Летний клуб', 'Записаться в летний клуб', false],
  };
  const resetErrors = (form) => {
    $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
    $$('[aria-invalid]', form).forEach((el) => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
    const fail = $('.form__fail', form);
    if (fail) fail.hidden = true;
  };
  // экран успеха мог измениться после прошлой отправки — возвращаем исходный текст
  const restoreDone = (form) => $$('.form__done h3, [data-done-text]', form).forEach((el) => {
    if (el.dataset.orig == null) el.dataset.orig = el.innerHTML;
    else el.innerHTML = el.dataset.orig;
  });
  const DAY_ACC = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'];
  const MON_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const PART = { 'Утро': 'утром', 'День': 'днём', 'Вечер': 'вечером' };
  part(() => {
    if (!modal) return;
    $$('[data-modal]').forEach((b) => b.addEventListener('click', () => {
      const [t, p, type, submit, visit] = texts[b.dataset.modal] || texts.lead;
      $('[data-modal-title]', modal).textContent = t;
      $('[data-modal-text]', modal).textContent = p;
      const f = $('form', modal);
      f.classList.remove('is-done');
      resetErrors(f);
      if (f.elements.form_type) f.elements.form_type.value = type;
      if (f.elements.grade) {
        f.elements.grade.value = b.dataset.grade || '';
        f.elements.grade.dispatchEvent(new Event('change'));
      }
      // дата визита нужна только для экскурсии и пробного дня
      const v = $('[data-visit]', f);
      if (v) { v.hidden = !visit; v.disabled = !visit; }
      const sb = $('[data-submit-label]', f);
      if (sb) sb.textContent = submit;
      restoreDone(f);
      setMenu(false);
      modal.showModal();
      document.documentElement.style.overflow = 'hidden';
    }));
    let downOnBackdrop = false;
    modal.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === modal; });
    modal.addEventListener('click', (e) => {
      if ((e.target === modal && downOnBackdrop) || e.target.closest('[data-close]')) modal.close();
      downOnBackdrop = false;
    });
    modal.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  });

  /* --- свои выпадающие списки и календарь (поверх обычных select и input[type=date]) --- */
  let popupClosedAt = 0; // Esc закрывает только всплывающее окно, а не модалку целиком
  const closedPopup = () => { popupClosedAt = performance.now(); };
  modal?.addEventListener('cancel', (e) => { if (performance.now() - popupClosedAt < 150) e.preventDefault(); });
  const placeUp = (anchor, pop, need) => {
    const r = anchor.getBoundingClientRect();
    pop.parentElement.classList.toggle('is-up', innerHeight - r.bottom < need && r.top > need);
  };

  const enhanceSelect = (sel) => {
    const id = sel.id;
    const wrap = document.createElement('div');
    wrap.className = 'pick';
    sel.before(wrap);
    const label = $(`label[for="${id}"]`);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'input pick__btn';
    btn.id = id + '-btn';
    btn.setAttribute('role', 'combobox');
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', id + '-list');
    if (label) { label.id = label.id || id + '-lbl'; label.htmlFor = btn.id; btn.setAttribute('aria-labelledby', label.id + ' ' + btn.id); }
    btn.innerHTML = '<span class="pick__value"></span><svg class="icon pick__chev" aria-hidden="true"><use href="#i-chevron"/></svg>';
    const list = document.createElement('div');
    list.className = 'pick__list';
    list.id = id + '-list';
    list.setAttribute('role', 'listbox');
    list.tabIndex = -1;
    if (label) list.setAttribute('aria-labelledby', label.id);
    list.hidden = true;

    const opts = [];
    const addOpt = (o, box, grid) => {
      if (!o.value) return;
      const el = document.createElement('div');
      el.className = 'pick__opt';
      el.id = `${id}-o${opts.length}`;
      el.setAttribute('role', 'option');
      el.setAttribute('aria-selected', 'false');
      const m = grid && o.text.match(/^(\d+)\s+(.+)$/);
      el.innerHTML = m ? `<b>${m[1]}</b> <small>${m[2]}</small>` : `<span>${o.text}</span>`;
      el.dataset.value = o.value;
      box.append(el);
      opts.push(el);
    };
    [...sel.children].forEach((ch, gi) => {
      if (ch.tagName === 'OPTGROUP') {
        const g = document.createElement('div');
        const grid = [...ch.children].every((o) => /^\d+\s/.test(o.text));
        g.className = 'pick__group' + (grid ? ' pick__group--grid' : '');
        g.setAttribute('role', 'group');
        const h = document.createElement('div');
        h.className = 'pick__ghead';
        h.id = `${id}-g${gi}`;
        h.setAttribute('role', 'presentation');
        h.textContent = ch.label;
        g.setAttribute('aria-labelledby', h.id);
        const box = document.createElement('div');
        box.className = 'pick__opts';
        g.append(h, box);
        [...ch.children].forEach((o) => addOpt(o, box, grid));
        list.append(g);
      } else {
        let tail = list.lastElementChild;
        if (!tail || !tail.classList.contains('pick__group--plain')) {
          tail = document.createElement('div');
          tail.className = 'pick__group pick__group--plain';
          tail.setAttribute('role', 'presentation');
          list.append(tail);
        }
        addOpt(ch, tail, false);
      }
    });
    wrap.append(btn, list);
    sel.classList.add('pick__native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    wrap.append(sel);

    let active = -1;
    const sync = () => {
      const o = sel.selectedOptions[0];
      const has = !!(o && o.value);
      $('.pick__value', btn).textContent = has ? o.text : (sel.options[0]?.text || 'Выберите');
      btn.classList.toggle('is-empty', !has);
      opts.forEach((el) => el.setAttribute('aria-selected', String(has && el.dataset.value === o.value)));
    };
    const setActive = (i) => {
      opts[active]?.classList.remove('is-active');
      active = Math.max(0, Math.min(opts.length - 1, i));
      const el = opts[active];
      el.classList.add('is-active');
      btn.setAttribute('aria-activedescendant', el.id);
      el.scrollIntoView({ block: 'nearest' });
    };
    const isOpen = () => !list.hidden;
    const open = () => {
      if (isOpen()) return;
      list.hidden = false;
      placeUp(btn, list, 340);
      btn.setAttribute('aria-expanded', 'true');
      const cur = opts.findIndex((el) => el.getAttribute('aria-selected') === 'true');
      setActive(cur < 0 ? 0 : cur);
    };
    const close = () => {
      if (!isOpen()) return;
      list.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      btn.removeAttribute('aria-activedescendant');
      opts[active]?.classList.remove('is-active');
    };
    const choose = (i) => {
      sel.value = opts[i].dataset.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      close();
      btn.focus();
    };
    let typed = '', typedAt = 0;
    btn.addEventListener('click', () => (isOpen() ? close() : open()));
    btn.addEventListener('keydown', (e) => {
      const k = e.key;
      if (!isOpen()) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); open(); }
        return;
      }
      if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); setActive(active + 1); }
      else if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); setActive(active - 1); }
      else if (k === 'Home') { e.preventDefault(); setActive(0); }
      else if (k === 'End') { e.preventDefault(); setActive(opts.length - 1); }
      else if (k === 'PageDown') { e.preventDefault(); setActive(active + 5); }
      else if (k === 'PageUp') { e.preventDefault(); setActive(active - 5); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); }
      else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closedPopup(); close(); }
      else if (k === 'Tab') { close(); }
      else if (k.length === 1) {
        const now = performance.now();
        typed = (now - typedAt > 700 ? '' : typed) + k.toLowerCase();
        typedAt = now;
        const i = opts.findIndex((el) => el.textContent.replace(/\s+/g, ' ').toLowerCase().startsWith(typed));
        if (i >= 0) setActive(i);
      }
    });
    list.addEventListener('mousedown', (e) => e.preventDefault()); // фокус остаётся на кнопке
    list.addEventListener('click', (e) => {
      const el = e.target.closest('.pick__opt');
      if (el) choose(opts.indexOf(el));
    });
    list.addEventListener('mousemove', (e) => {
      const el = e.target.closest('.pick__opt');
      if (el && opts.indexOf(el) !== active) setActive(opts.indexOf(el));
    });
    btn.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== btn) close(); }, 0));
    document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target)) close(); });
    sel.addEventListener('change', sync);
    sel.form?.addEventListener('reset', () => setTimeout(sync, 0));
    sync();
  };

  const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const DAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const DAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fromIso = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const same = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  const enhanceDate = (input) => {
    const wrap = input.closest('[data-datepick]');
    const id = input.id;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const min = addDays(today, 1);
    const max = addDays(today, 60);
    // государственные праздники и новогодние каникулы — школа закрыта
    const HOLIDAYS = ['01-01', '01-02', '01-03', '01-04', '01-05', '01-06', '01-07', '01-08', '02-23', '03-08', '05-01', '05-09', '06-12', '11-04', '12-31'];
    const ok = (d) => d >= min && d <= max && d.getDay() !== 0 && d.getDay() !== 6 && !HOLIDAYS.includes(iso(d).slice(5));
    let firstOk = min;
    while (!ok(firstOk)) firstOk = addDays(firstOk, 1);

    input.type = 'hidden';
    const label = $(`label[for="${id}"]`);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'input datepick__btn';
    btn.id = id + '-btn';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', id + '-pop');
    if (label) label.htmlFor = btn.id;
    btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg><span class="datepick__value"></span>';
    const pop = document.createElement('div');
    pop.className = 'datepick__pop';
    pop.id = id + '-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Выбор даты');
    pop.hidden = true;
    pop.innerHTML = `
      <div class="datepick__head">
        <button type="button" class="datepick__nav" data-step="-1" aria-label="Предыдущий месяц"><svg class="icon"><use href="#i-left"/></svg></button>
        <span class="datepick__title" aria-live="polite" id="${id}-title"></span>
        <button type="button" class="datepick__nav" data-step="1" aria-label="Следующий месяц"><svg class="icon"><use href="#i-right"/></svg></button>
      </div>
      <table class="datepick__grid" role="grid" aria-labelledby="${id}-title">
        <thead><tr>${['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((d, i) => `<th scope="col" abbr="${DAYS[(i + 1) % 7]}"${i > 4 ? ' class="is-weekend"' : ''}>${d}</th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table>
`;
    wrap.append(btn, pop);
    const tbody = $('tbody', pop);
    const title = $('.datepick__title', pop);
    const [prev, next] = $$('.datepick__nav', pop);

    let view = new Date(firstOk.getFullYear(), firstOk.getMonth(), 1);
    let focusDay = firstOk;
    const render = () => {
      title.textContent = `${MONTHS[view.getMonth()][0].toUpperCase()}${MONTHS[view.getMonth()].slice(1)} ${view.getFullYear()}`;
      prev.disabled = view <= new Date(min.getFullYear(), min.getMonth(), 1);
      next.disabled = view >= new Date(max.getFullYear(), max.getMonth(), 1);
      const selected = fromIso(input.value);
      const start = addDays(view, -((view.getDay() + 6) % 7));
      let html = '';
      for (let w = 0; w < 6; w++) {
        html += '<tr>';
        for (let i = 0; i < 7; i++) {
          const d = addDays(start, w * 7 + i);
          const out = d.getMonth() !== view.getMonth();
          if (out) { html += '<td role="gridcell"></td>'; continue; }
          const cls = ['datepick__day'];
          if (same(d, today)) cls.push('is-today');
          if (i > 4) cls.push('is-weekend');
          const sel = same(d, selected);
          html += `<td role="gridcell"${sel ? ' aria-selected="true"' : ''}><button type="button" class="${cls.join(' ')}" data-date="${iso(d)}" tabindex="${same(d, focusDay) ? 0 : -1}"${ok(d) ? '' : ' aria-disabled="true"'}${sel ? ' aria-pressed="true"' : ''} aria-label="${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${same(d, today) ? ', сегодня' : ''}">${d.getDate()}</button></td>`;
        }
        html += '</tr>';
        if (addDays(start, (w + 1) * 7).getMonth() !== view.getMonth()) break;
      }
      tbody.innerHTML = html;
    };
    const focusOn = (d) => {
      if (d < min) d = min;
      if (d > max) d = max;
      focusDay = d;
      if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) view = new Date(d.getFullYear(), d.getMonth(), 1);
      render();
      $(`[data-date="${iso(d)}"]`, tbody)?.focus();
    };
    const textOut = input.form?.elements.visit_date_text;
    const human = (d) => `${DAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
    const sync = () => {
      const d = fromIso(input.value);
      if (textOut) textOut.value = d ? human(d) : '';
      $('.datepick__value', btn).textContent = d ? `${DAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}` : 'Выберите дату';
      btn.classList.toggle('is-empty', !d);
    };
    const isOpen = () => !pop.hidden;
    const open = () => {
      const d = fromIso(input.value);
      focusDay = d && ok(d) ? d : firstOk;
      view = new Date(focusDay.getFullYear(), focusDay.getMonth(), 1);
      render();
      pop.hidden = false;
      placeUp(btn, pop, 420);
      btn.setAttribute('aria-expanded', 'true');
      $(`[data-date="${iso(focusDay)}"]`, tbody)?.focus();
      pop.scrollIntoView({ block: 'nearest' });
    };
    const close = (refocus) => {
      if (!isOpen()) return;
      pop.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (refocus) btn.focus();
    };
    const pick = (d) => {
      if (!ok(d)) return;
      input.value = iso(d);
      input.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
      close(true);
    };
    btn.addEventListener('click', () => (isOpen() ? close() : open()));
    btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && !isOpen()) { e.preventDefault(); open(); } });
    pop.addEventListener('click', (e) => {
      const nav = e.target.closest('.datepick__nav');
      if (nav) {
        view = new Date(view.getFullYear(), view.getMonth() + +nav.dataset.step, 1);
        focusDay = new Date(view);
        while (!ok(focusDay) && focusDay.getMonth() === view.getMonth()) focusDay = addDays(focusDay, 1);
        render();
        return;
      }
      const day = e.target.closest('.datepick__day');
      if (day) pick(fromIso(day.dataset.date));
    });
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closedPopup(); close(true); return; }
      const day = e.target.closest('.datepick__day');
      if (!day) return;
      const d = fromIso(day.dataset.date);
      const moves = {
        ArrowLeft: () => addDays(d, -1), ArrowRight: () => addDays(d, 1), ArrowUp: () => addDays(d, -7), ArrowDown: () => addDays(d, 7),
        Home: () => addDays(d, -((d.getDay() + 6) % 7)), End: () => addDays(d, 6 - ((d.getDay() + 6) % 7)),
        PageUp: () => new Date(d.getFullYear(), d.getMonth() - 1, d.getDate()), PageDown: () => new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()),
      };
      if (moves[e.key]) { e.preventDefault(); focusOn(moves[e.key]()); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(d); }
    });
    pop.addEventListener('focusout', (e) => { if (!wrap.contains(e.relatedTarget) && e.relatedTarget) close(); });
    document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target)) close(); });
    input.form?.addEventListener('reset', () => setTimeout(() => { input.value = ''; sync(); }, 0));
    sync();
  };

  part(() => $$('select.input').forEach((s) => part(() => enhanceSelect(s))));
  part(() => $$('[data-datepick] input[type=date]').forEach((i) => part(() => enhanceDate(i))));

  /* --- формы: маска телефона, проверка, отправка --- */
  // 10 цифр номера без кода страны
  const phoneDigits = (raw) => {
    let d = raw.replace(/\D/g, '');
    if (/^\s*\+\s*7/.test(raw)) d = d.slice(1); // «+7 …» — код страны уже есть
    else if (d.length === 11 && /^[78]/.test(d)) d = d.slice(1); // 8 912… или 7 912…
    d = d.slice(0, 11);
    // набрали 8 916… поверх «+7 (»: восьмёрка — префикс, а не первая цифра кода
    return d.length === 11 && /^[78]/.test(d) ? d.slice(1) : d.slice(0, 10);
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
    i.addEventListener('change', () => { const p = phoneDigits(i.value); if (p) i.value = fmtPhone(p); });
    i.addEventListener('focus', () => { if (!i.value) i.value = '+7 ('; });
    i.addEventListener('blur', () => { if (!phoneDigits(i.value)) i.value = ''; });
  }));

  const check = (form, { focus = true, only = null } = {}) => {
    let firstBad = null;
    const mark = (el, bad) => {
      if (!el) return;
      if (only && el !== only) return;
      const field = el.closest('.field');
      field?.classList.toggle('is-invalid', bad);
      el.setAttribute('aria-invalid', String(bad));
      const err = field?.querySelector('.field__error');
      if (bad && err?.id) el.setAttribute('aria-describedby', err.id);
      else el.removeAttribute('aria-describedby');
      if (bad && !firstBad) firstBad = el;
    };
    const { name, phone, consent } = form.elements;
    mark(name, !name || name.value.trim().length < 2);
    mark(phone, !phone || phoneDigits(phone.value).length !== 10);
    mark(consent, consent && !consent.checked);
    if (focus) firstBad?.focus();
    return !firstBad;
  };

  part(() => $$('[data-lead-form]').forEach((form) => {
    if (form.elements.page) form.elements.page.value = document.title;
    form.addEventListener('change', (e) => { if (e.target.closest('.is-invalid')) check(form, { focus: false, only: e.target }); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.elements.website?.value) { form.classList.add('is-done'); return; } // ловушка для ботов: сервер отсеет
      if (!check(form)) return;
      const btn = $('[type=submit]', form);
      const fail = $('.form__fail', form);
      if (fail) fail.hidden = true;
      const label = btn.textContent;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.classList.add('is-loading');
      btn.textContent = 'Отправляем…';
      restoreDone(form);
      const visitBox = $('[data-visit]', form);
      const vd = !visitBox?.disabled && /^(\d{4})-(\d\d)-(\d\d)$/.exec(form.elements.visit_date?.value || '');
      const vt = !visitBox?.disabled && $('[name=visit_time]:checked', form)?.value.split(',')[0];
      try {
        // Черновик: отправка в демо-режиме. На WordPress форма уйдёт в admin-ajax и на почту школы.
        // Демо на статическом хостинге (GitHub Pages): сервера нет, заявку не отправляем и честно об этом пишем
        if (/\.github\.io$/.test(location.hostname)) {
          await new Promise((r) => setTimeout(r, 500));
          const done = $('.form__done', form);
          $('h3', done).textContent = 'Демо-версия: заявка не отправлена';
          $('p', done).innerHTML = 'Так будет выглядеть подтверждение. Это черновик нового сайта, заявки отсюда не уходят. Чтобы записаться, позвоните: <a href="tel:+74951984040">+7&nbsp;(495)&nbsp;198-40-40</a>';
        } else {
          const res = await fetch(form.action, { method: 'POST', body: new FormData(form), signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          if (vd) {
            const d = new Date(+vd[1], vd[2] - 1, +vd[3]);
            $('[data-done-text]', form).textContent = `Ждём вас ${DAY_ACC[d.getDay()]}, ${d.getDate()} ${MON_GEN[d.getMonth()]}${vt ? ', ' + PART[vt] : ''}. Перезвоним в течение рабочего дня, чтобы подтвердить время.`;
          }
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
        btn.removeAttribute('aria-busy');
        btn.classList.remove('is-loading');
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
