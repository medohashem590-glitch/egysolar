(function () {
  'use strict';

  var WHATSAPP = 'https://wa.me/201044320030';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var dict = window.I18N;
  var root = document.documentElement;

  /* ---------- Language ---------- */

  // Capture the Arabic text from the HTML so it is written only once.
  $$('[data-i18n]').forEach(function (el) {
    var key = el.dataset.i18n;
    if (!(key in dict.ar)) dict.ar[key] = el.textContent.trim();
  });
  $$('[data-i18n-attr]').forEach(function (el) {
    var pair = el.dataset.i18nAttr.split(':');
    dict.ar[pair[1]] = el.getAttribute(pair[0]);
  });
  dict.ar.meta_title = document.title;
  dict.ar.meta_desc = $('meta[name="description"]').content;

  var lang = 'ar';
  var t = function (key) { return dict[lang][key]; };

  function setMeta(selector, value) { $(selector).setAttribute('content', value); }

  function setLanguage(next) {
    lang = next === 'en' ? 'en' : 'ar';
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-attr]').forEach(function (el) {
      var pair = el.dataset.i18nAttr.split(':');
      el.setAttribute(pair[0], t(pair[1]));
    });
    document.title = t('meta_title');
    setMeta('meta[name="description"]', t('meta_desc'));
    setMeta('meta[property="og:title"]', t('meta_title'));
    setMeta('meta[property="og:description"]', t('meta_desc'));
    setMeta('meta[property="og:locale"]', lang === 'ar' ? 'ar_EG' : 'en_US');

    var button = $('#lang');
    button.textContent = lang === 'ar' ? 'English' : 'عربي';
    button.lang = lang === 'ar' ? 'en' : 'ar';

    // Re-translate visible errors and drop the old prepared message.
    $$('#quoteform [aria-invalid="true"]').forEach(validate);
    $('#status').hidden = true;
    setMenu(false);
    try { localStorage.setItem('egysolar-lang', lang); } catch (e) { /* storage unavailable */ }
  }

  /* ---------- Mobile navigation ---------- */

  var menuButton = $('#menuBtn');
  var nav = $('#nav');
  var scrim = $('#scrim');

  function setMenu(open) {
    nav.classList.toggle('open', open);
    scrim.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', t(open ? 'menu_close' : 'menu_open'));
    document.body.style.overflow = open ? 'hidden' : '';
  }

  menuButton.addEventListener('click', function () {
    setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
  });
  scrim.addEventListener('click', function () { setMenu(false); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menuButton.focus();
    }
  });
  window.matchMedia('(min-width: 1200px)').addEventListener('change', function () { setMenu(false); });

  /* ---------- Header shadow and active section ---------- */

  var header = $('#header');
  var sections = $$('main > section');
  var navLinks = $$('#nav > a');

  function onScroll() {
    header.classList.toggle('scrolled', window.scrollY > 8);
    var current = sections[0];
    sections.forEach(function (s) {
      if (s.getBoundingClientRect().top <= window.innerHeight * 0.35) current = s;
    });
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) current = sections[sections.length - 1];
    navLinks.forEach(function (a) {
      if (a.hash === '#' + current.id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Hide the logo image if logo.webp is missing ---------- */

  $$('.site-logo').forEach(function (img) {
    function fallback() {
      img.hidden = true;
    }
    if (img.complete && img.naturalWidth === 0) fallback();
    else img.addEventListener('error', fallback);
  });

  /* ---------- Company photos: images/<name>.webp|jpg replaces the stock photo ---------- */

  $$('img[data-own]').forEach(function (img) {
    var types = ['webp', 'jpg'];
    (function attempt(i) {
      if (i >= types.length) return; // no company photo: keep the stock one
      var src = 'images/' + img.dataset.own + '.' + types[i];
      var probe = new Image();
      probe.onload = function () {
        img.removeAttribute('srcset');
        img.src = src;
      };
      probe.onerror = function () { attempt(i + 1); };
      probe.src = src;
    })(0);
  });

  /* ---------- Project filter ---------- */

  $$('[data-filter]').forEach(function (button) {
    button.addEventListener('click', function () {
      var filter = button.dataset.filter;
      $$('[data-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === button)); });
      $$('.project').forEach(function (p) {
        p.hidden = filter !== 'all' && p.dataset.sector !== filter;
        p.classList.add('in');
      });
    });
  });

  /* ---------- "Request this system" preselects the form ---------- */

  $$('[data-system]').forEach(function (link) {
    link.addEventListener('click', function () { $('#f-type').value = link.dataset.system; });
  });

  /* ---------- Quote form → WhatsApp ---------- */

  var form = $('#quoteform');

  // Accept Arabic-Indic and Persian digits.
  function latinDigits(value) {
    return value
      .replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 0x0660; })
      .replace(/[\u06f0-\u06f9]/g, function (d) { return d.charCodeAt(0) - 0x06f0; });
  }

  function errorFor(field) {
    var value = field.value.trim();
    if (field.name === 'bill') {
      if (field.validity.badInput || (value && Number(value) < 0)) return t('err_bill');
      return '';
    }
    if (field.required && !value) return t('err_required');
    if (field.name === 'phone') {
      var clean = latinDigits(value).replace(/[\s\-().]/g, '');
      if (!/^\+?\d{8,15}$/.test(clean)) return t('err_phone');
    }
    return '';
  }

  function validate(field) {
    var box = document.getElementById('e-' + field.name);
    if (!box) return true;
    var message = errorFor(field);
    box.textContent = message;
    field.setAttribute('aria-invalid', String(Boolean(message)));
    return !message;
  }

  form.addEventListener('input', function (e) {
    $('#status').hidden = true;
    if (e.target.getAttribute('aria-invalid') === 'true') validate(e.target);
  });

  function buildMessage() {
    var data = new FormData(form);
    var selected = function (name) {
      var select = form.elements[name];
      return select.value ? select.options[select.selectedIndex].textContent.trim() : '';
    };
    var rows = [
      ['f_name', data.get('name').trim()],
      ['f_phone', latinDigits(data.get('phone').trim())],
      ['f_gov', selected('gov')],
      ['f_type', selected('type')],
      ['f_bill', data.get('bill')],
      ['f_sector', selected('sector')],
      ['f_notes', data.get('notes').trim()]
    ];
    return t('wa_title') + '\n' + rows.map(function (row) {
      var label = t(row[0]).replace(/ \((اختياري|optional)\)/, '');
      return label + ': ' + (row[1] || '-');
    }).join('\n');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var invalid = ['name', 'phone', 'gov', 'bill']
      .map(function (n) { return form.elements[n]; })
      .filter(function (f) { return !validate(f); });
    if (invalid.length) {
      invalid[0].focus();
      return;
    }
    var url = WHATSAPP + '?text=' + encodeURIComponent(buildMessage());
    $('#waFallback').href = url;
    $('#status').hidden = false;
    window.open(url, '_blank', 'noopener');
  });

  /* ---------- Reveal on scroll ---------- */

  if ('IntersectionObserver' in window) {
    root.classList.add('js');
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(function (el) { observer.observe(el); });
  }

  /* ---------- Start ---------- */

  $('#lang').addEventListener('click', function () { setLanguage(lang === 'ar' ? 'en' : 'ar'); });
  $('#year').textContent = new Date().getFullYear();

  var saved = null;
  try { saved = localStorage.getItem('egysolar-lang'); } catch (e) { /* storage unavailable */ }
  var requested = new URLSearchParams(location.search).get('lang') || saved;
  if (requested === 'en') setLanguage('en');
  onScroll();
})();
