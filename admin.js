/* Flowmatic Admin JS — Cloudflare Pages ready */
(function () {
  'use strict';

  var DATA = null;
  var SESSION_KEY = 'fm_admin_session';
  var SESSION_HOURS = 8;

  /* ── UTILS ── */
  function sha256(str) {
    var buf = new TextEncoder().encode(str);
    return crypto.subtle.digest('SHA-256', buf).then(function (hash) {
      return Array.from(new Uint8Array(hash)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }

  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return o && o[k]; }, obj);
  }

  function setPath(obj, path, val) {
    var keys = path.split('.');
    var o = obj;
    for (var i = 0; i < keys.length - 1; i++) { o = o[keys[i]]; }
    o[keys[keys.length - 1]] = val;
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg || 'Saved';
    el.classList.add('show');
    setTimeout(function () { el.classList.remove('show'); }, 2000);
  }

  function setSaveStatus(state, msg) {
    var dot = document.getElementById('save-dot');
    var lbl = document.getElementById('save-label');
    dot.className = 'save-dot ' + state;
    lbl.textContent = msg;
  }

  /* ── LOGIN ── */
  function checkSession() {
    var s = sessionStorage.getItem(SESSION_KEY);
    if (!s) return false;
    try {
      var obj = JSON.parse(s);
      return obj.exp > Date.now();
    } catch (e) { return false; }
  }

  function setSession() {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ exp: Date.now() + SESSION_HOURS * 3600000 }));
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  window.doLogin = function () {
    var pwd = document.getElementById('login-pwd').value;
    if (!pwd) return;
    sha256(pwd).then(function (hash) {
      if (DATA && hash === DATA.adminPasswordHash) {
        setSession();
        showAdmin();
      } else {
        document.getElementById('login-err').style.display = 'block';
      }
    });
  };

  function showAdmin() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('sidebar').style.display = 'flex';
    document.getElementById('main').style.display = 'block';
    populateAll();
  }

  /* ── LOAD DATA ── */
  function loadData() {
    setSaveStatus('saving', 'Loading...');
    fetch('content.json?v=' + Date.now())
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) {
        DATA = d;
        setSaveStatus('saved', 'Loaded');
        if (checkSession()) {
          showAdmin();
        } else {
          document.getElementById('login-screen').style.display = 'flex';
        }
      })
      .catch(function () {
        setSaveStatus('error', 'Failed to load');
        document.getElementById('login-screen').style.display = 'flex';
      });
  }

  /* ── SAVE (download) ── */
  function saveData() {
    setSaveStatus('saving', 'Saving...');
    try {
      var json = JSON.stringify(DATA, null, 2);
      localStorage.setItem('fm_content_draft', json);
      setSaveStatus('saved', 'Draft saved');
      toast('Draft saved locally');
      document.getElementById('btn-publish-sidebar').disabled = false;
      document.getElementById('btn-publish-panel') && (document.getElementById('btn-publish-panel').disabled = false);
    } catch (e) {
      setSaveStatus('error', 'Save failed');
    }
  }

  /* ── NAV ── */
  document.querySelectorAll('.nav-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.nav-btn').forEach(function (b) { b.classList.remove('on'); });
      document.querySelectorAll('.panel').forEach(function (p) { p.classList.remove('on'); });
      btn.classList.add('on');
      var panel = document.getElementById('p-' + btn.dataset.panel);
      if (panel) panel.classList.add('on');
    });
  });

  /* ── BIND SIMPLE INPUTS ── */
  function bindInput(id, path) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', function () {
      setPath(DATA, path, el.value);
      saveData();
    });
  }

  function bindInputs() {
    document.querySelectorAll('[data-path]').forEach(function (el) {
      el.addEventListener('input', function () {
        if (!DATA) return;
        setPath(DATA, el.dataset.path, el.value);
        saveData();
      });
    });
  }

  /* ── POPULATE SIMPLE FIELDS ── */
  function populateSimple() {
    document.querySelectorAll('[data-path]').forEach(function (el) {
      var val = getPath(DATA, el.dataset.path);
      if (val !== undefined) el.value = val;
    });
    // Color pickers
    [['cp-pop', 'ct-pop'], ['cp-pop2', 'ct-pop2'], ['cp-bg', 'ct-bg'], ['cp-ink', 'ct-ink']].forEach(function (pair) {
      var picker = document.getElementById(pair[0]);
      var text = document.getElementById(pair[1]);
      if (picker && text) {
        picker.value = text.value || '#000000';
        picker.addEventListener('input', function () {
          text.value = picker.value;
          setPath(DATA, text.dataset.path, picker.value);
          saveData();
        });
        text.addEventListener('input', function () {
          try { picker.value = text.value; } catch (e) {}
          setPath(DATA, text.dataset.path, text.value);
          saveData();
        });
      }
    });
  }

  /* ── ROW BUILDER HELPERS ── */
  function makeRow(title, fields, onDelete) {
    var div = document.createElement('div');
    div.className = 'row-item';
    var header = '<div class="ri-header"><div class="ri-title">' + escHtml(title) + '</div><div class="ri-actions"><button class="ri-del">🗑</button><button class="ri-toggle">▾</button></div></div>';
    var body = '<div class="ri-body">';
    fields.forEach(function (f) {
      if (f.type === 'textarea') {
        body += '<div class="f"><label>' + f.label + '</label><textarea class="ri-inp" data-key="' + f.key + '" rows="2">' + escHtml(f.value || '') + '</textarea></div>';
      } else if (f.type === 'checkbox') {
        body += '<div class="f" style="flex-direction:row;align-items:center;gap:.5rem;"><input type="checkbox" class="ri-inp" data-key="' + f.key + '"' + (f.value ? ' checked' : '') + '/><label>' + f.label + '</label></div>';
      } else {
        body += '<div class="f"><label>' + f.label + '</label><input class="ri-inp" data-key="' + f.key + '" value="' + escHtml(f.value || '') + '"/></div>';
      }
    });
    body += '</div>';
    div.innerHTML = header + body;
    div.querySelector('.ri-del').addEventListener('click', function () { onDelete(); div.remove(); saveData(); });
    div.querySelector('.ri-toggle').addEventListener('click', function () {
      var b = div.querySelector('.ri-body');
      b.classList.toggle('collapsed');
      div.querySelector('.ri-toggle').textContent = b.classList.contains('collapsed') ? '▸' : '▾';
    });
    return div;
  }

  function escHtml(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function readRow(div) {
    var out = {};
    div.querySelectorAll('.ri-inp').forEach(function (el) {
      out[el.dataset.key] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return out;
  }

  function syncArray(wrap, arr, makeItem) {
    arr.length = 0;
    wrap.querySelectorAll('.row-item').forEach(function (div) {
      arr.push(makeItem(div));
    });
  }

  /* ── NAV LINKS ── */
  function populateNav() {
    var wrap = document.getElementById('nav-wrap');
    wrap.innerHTML = '';
    (DATA.nav.links || []).forEach(function (link, i) {
      addNavRow(wrap, link);
    });
    document.getElementById('btn-add-nav').onclick = function () {
      addNavRow(wrap, { label: 'New link', href: '#', cta: false });
      syncNav();
      saveData();
    };
  }

  function addNavRow(wrap, link) {
    var div = makeRow(link.label || 'Link', [
      { label: 'Label', key: 'label', value: link.label },
      { label: 'URL / href', key: 'href', value: link.href },
      { label: 'CTA button style', key: 'cta', type: 'checkbox', value: link.cta }
    ], function () { syncNav(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncNav(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncNav() {
    DATA.nav.links = [];
    document.querySelectorAll('#nav-wrap .row-item').forEach(function (div) {
      var d = readRow(div);
      DATA.nav.links.push({ label: d.label, href: d.href, cta: !!d.cta });
    });
  }

  /* ── PILLS ── */
  function populatePills() {
    var wrap = document.getElementById('pills-wrap');
    wrap.innerHTML = '';
    (DATA.hero.pills || []).forEach(function (p) { addPill(wrap, p); });
    document.getElementById('btn-add-pill').onclick = function () {
      var inp = document.getElementById('pill-inp');
      if (inp.value.trim()) { addPill(wrap, inp.value.trim()); inp.value = ''; syncPills(); saveData(); }
    };
    document.getElementById('pill-inp').onkeydown = function (e) { if (e.key === 'Enter') document.getElementById('btn-add-pill').click(); };
  }

  function addPill(wrap, text) {
    var div = document.createElement('div');
    div.className = 'pill-item';
    div.innerHTML = '<span>' + escHtml(text) + '</span><button class="pill-del">✕</button>';
    div.querySelector('.pill-del').onclick = function () { div.remove(); syncPills(); saveData(); };
    wrap.appendChild(div);
  }

  function syncPills() {
    DATA.hero.pills = [];
    document.querySelectorAll('#pills-wrap .pill-item span').forEach(function (el) { DATA.hero.pills.push(el.textContent); });
  }

  /* ── STATS ── */
  function populateStats() {
    var wrap = document.getElementById('stats-wrap');
    wrap.innerHTML = '';
    (DATA.stats || []).forEach(function (s) { addStatRow(wrap, s); });
    document.getElementById('btn-add-stat').onclick = function () {
      addStatRow(wrap, { number: '0', suffix: '', label: 'New stat' });
      syncStats(); saveData();
    };
  }

  function addStatRow(wrap, s) {
    var div = makeRow(s.number + s.suffix + ' — ' + s.label, [
      { label: 'Number', key: 'number', value: s.number },
      { label: 'Suffix', key: 'suffix', value: s.suffix },
      { label: 'Label', key: 'label', value: s.label }
    ], function () { syncStats(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncStats(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncStats() {
    DATA.stats = [];
    document.querySelectorAll('#stats-wrap .row-item').forEach(function (div) {
      var d = readRow(div); DATA.stats.push(d);
    });
  }

  /* ── STEPS ── */
  function populateSteps() {
    var wrap = document.getElementById('steps-wrap');
    wrap.innerHTML = '';
    (DATA.howItWorks.steps || []).forEach(function (s) { addStepRow(wrap, s); });
    document.getElementById('btn-add-step').onclick = function () {
      addStepRow(wrap, { tag: 'Day X', title: 'New step', body: '' });
      syncSteps(); saveData();
    };
  }

  function addStepRow(wrap, s) {
    var div = makeRow(s.title, [
      { label: 'Tag', key: 'tag', value: s.tag },
      { label: 'Title', key: 'title', value: s.title },
      { label: 'Body', key: 'body', type: 'textarea', value: s.body }
    ], function () { syncSteps(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncSteps(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncSteps() {
    DATA.howItWorks.steps = [];
    document.querySelectorAll('#steps-wrap .row-item').forEach(function (div) {
      var d = readRow(div); DATA.howItWorks.steps.push(d);
    });
  }

  /* ── HOME SERVICES ── */
  function populateHomeServices() {
    var wrap = document.getElementById('svc-wrap');
    wrap.innerHTML = '';
    (DATA.services.items || []).forEach(function (s) { addSvcRow(wrap, s); });
    document.getElementById('btn-add-svc').onclick = function () {
      addSvcRow(wrap, { icon: '⭐', title: 'New service', body: '', wide: false });
      syncSvc(); saveData();
    };
  }

  function addSvcRow(wrap, s) {
    var div = makeRow(s.title, [
      { label: 'Icon (emoji)', key: 'icon', value: s.icon },
      { label: 'Title', key: 'title', value: s.title },
      { label: 'Body', key: 'body', type: 'textarea', value: s.body },
      { label: 'Full-width card', key: 'wide', type: 'checkbox', value: s.wide }
    ], function () { syncSvc(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncSvc(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncSvc() {
    DATA.services.items = [];
    document.querySelectorAll('#svc-wrap .row-item').forEach(function (div) {
      var d = readRow(div); d.wide = !!d.wide; DATA.services.items.push(d);
    });
  }

  /* ── ABOUT PARAS ── */
  function populateAboutParas() {
    var wrap = document.getElementById('about-paras-wrap');
    wrap.innerHTML = '';
    (DATA.about.paragraphs || []).forEach(function (p, i) { addParaRow(wrap, p, i, syncAboutParas); });
    document.getElementById('btn-add-para').onclick = function () {
      DATA.about.paragraphs.push('');
      addParaRow(wrap, '', DATA.about.paragraphs.length - 1, syncAboutParas);
      saveData();
    };
  }

  function addParaRow(wrap, text, idx, sync) {
    var div = document.createElement('div');
    div.className = 'para-rb';
    div.innerHTML = '<div class="para-num">' + (idx + 1) + '</div>' +
      '<textarea style="width:100%;background:transparent;border:none;color:var(--t1);font-size:.82rem;font-family:\'DM Sans\',sans-serif;outline:none;resize:vertical;min-height:56px;">' + escHtml(text) + '</textarea>' +
      '<button class="para-del">✕</button>';
    div.querySelector('textarea').addEventListener('input', function () { sync(); saveData(); });
    div.querySelector('.para-del').addEventListener('click', function () { div.remove(); sync(); saveData(); });
    wrap.appendChild(div);
  }

  function syncAboutParas() {
    DATA.about.paragraphs = [];
    document.querySelectorAll('#about-paras-wrap textarea').forEach(function (el) { DATA.about.paragraphs.push(el.value); });
  }

  /* ── FOUNDER PARAS ── */
  function populateFounderParas() {
    var wrap = document.getElementById('founder-paras-wrap');
    wrap.innerHTML = '';
    (DATA.about.founderParagraphs || []).forEach(function (p, i) { addParaRow(wrap, p, i, syncFounderParas); });
    document.getElementById('btn-add-founder-para').onclick = function () {
      DATA.about.founderParagraphs.push('');
      addParaRow(wrap, '', DATA.about.founderParagraphs.length - 1, syncFounderParas);
      saveData();
    };
  }

  function syncFounderParas() {
    DATA.about.founderParagraphs = [];
    document.querySelectorAll('#founder-paras-wrap textarea').forEach(function (el) { DATA.about.founderParagraphs.push(el.value); });
  }

  /* ── VALUES ── */
  function populateValues() {
    var wrap = document.getElementById('values-wrap');
    wrap.innerHTML = '';
    (DATA.about.values || []).forEach(function (v) { addValueRow(wrap, v); });
    document.getElementById('btn-add-value').onclick = function () {
      addValueRow(wrap, { title: 'New value', desc: '' });
      syncValues(); saveData();
    };
  }

  function addValueRow(wrap, v) {
    var div = makeRow(v.title, [
      { label: 'Title', key: 'title', value: v.title },
      { label: 'Description', key: 'desc', type: 'textarea', value: v.desc }
    ], function () { syncValues(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncValues(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncValues() {
    DATA.about.values = [];
    document.querySelectorAll('#values-wrap .row-item').forEach(function (div) {
      var d = readRow(div); DATA.about.values.push(d);
    });
  }

  /* ── TESTIMONIALS ── */
  function populateTesti() {
    var wrap = document.getElementById('testi-wrap');
    wrap.innerHTML = '';
    (DATA.testimonials.items || []).forEach(function (t) { addTestiRow(wrap, t); });
    document.getElementById('btn-add-testi').onclick = function () {
      addTestiRow(wrap, { quote: '', name: '', business: '', initial: '' });
      syncTesti(); saveData();
    };
  }

  function addTestiRow(wrap, t) {
    var div = makeRow(t.name || 'Testimonial', [
      { label: 'Quote', key: 'quote', type: 'textarea', value: t.quote },
      { label: 'Name', key: 'name', value: t.name },
      { label: 'Business', key: 'business', value: t.business },
      { label: 'Avatar initial', key: 'initial', value: t.initial }
    ], function () { syncTesti(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncTesti(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncTesti() {
    DATA.testimonials.items = [];
    document.querySelectorAll('#testi-wrap .row-item').forEach(function (div) {
      var d = readRow(div); DATA.testimonials.items.push(d);
    });
  }

  /* ── PRICING ── */
  function populatePricing() {
    var wrap = document.getElementById('price-wrap');
    wrap.innerHTML = '';
    (DATA.pricing.plans || []).forEach(function (p) { addPriceRow(wrap, p); });
    document.getElementById('btn-add-price').onclick = function () {
      addPriceRow(wrap, { tier: 'New plan', amount: '0', note: '', featured: false, badge: '', buttonText: 'Get started', features: [] });
      syncPricing(); saveData();
    };
  }

  function addPriceRow(wrap, p) {
    var featStr = (p.features || []).join('\n');
    var div = makeRow(p.tier + ' — ₹' + p.amount, [
      { label: 'Plan tier name', key: 'tier', value: p.tier },
      { label: 'Amount (₹)', key: 'amount', value: p.amount },
      { label: 'Note (e.g. one-time)', key: 'note', value: p.note },
      { label: 'Badge text (e.g. Most popular)', key: 'badge', value: p.badge },
      { label: 'Button text', key: 'buttonText', value: p.buttonText },
      { label: 'Features (one per line)', key: 'features', type: 'textarea', value: featStr },
      { label: 'Featured (dark card)', key: 'featured', type: 'checkbox', value: p.featured }
    ], function () { syncPricing(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncPricing(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncPricing() {
    DATA.pricing.plans = [];
    document.querySelectorAll('#price-wrap .row-item').forEach(function (div) {
      var d = readRow(div);
      d.featured = !!d.featured;
      d.features = d.features ? d.features.split('\n').map(function (s) { return s.trim(); }).filter(Boolean) : [];
      DATA.pricing.plans.push(d);
    });
  }

  /* ── PORTFOLIO PROJECTS ── */
  function populatePortfolio() {
    var wrap = document.getElementById('portfolio-projects-wrap');
    wrap.innerHTML = '';
    (DATA.portfolio && DATA.portfolio.projects || []).forEach(function (p) { addProjectRow(wrap, p); });
    document.getElementById('btn-add-project').onclick = function () {
      addProjectRow(wrap, { name: 'New project', type: '', location: '', desc: '', tags: [], initial: '', result: '' });
      syncProjects(); saveData();
    };
  }

  function addProjectRow(wrap, p) {
    var div = makeRow(p.name, [
      { label: 'Name', key: 'name', value: p.name },
      { label: 'Type', key: 'type', value: p.type },
      { label: 'Location', key: 'location', value: p.location },
      { label: 'Description', key: 'desc', type: 'textarea', value: p.desc },
      { label: 'Tags (comma separated)', key: 'tags', value: (p.tags || []).join(', ') },
      { label: 'Avatar initial', key: 'initial', value: p.initial },
      { label: 'Result highlight', key: 'result', value: p.result }
    ], function () { syncProjects(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncProjects(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncProjects() {
    if (!DATA.portfolio) DATA.portfolio = {};
    DATA.portfolio.projects = [];
    document.querySelectorAll('#portfolio-projects-wrap .row-item').forEach(function (div) {
      var d = readRow(div);
      d.tags = d.tags ? d.tags.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];
      DATA.portfolio.projects.push(d);
    });
  }

  /* ── PORTFOLIO STATS ── */
  function populatePortfolioStats() {
    var wrap = document.getElementById('portfolio-stats-wrap');
    wrap.innerHTML = '';
    (DATA.portfolio && DATA.portfolio.stats || []).forEach(function (s) { addPortfolioStatRow(wrap, s); });
    document.getElementById('btn-add-portfolio-stat').onclick = function () {
      addPortfolioStatRow(wrap, { number: '0', label: 'New stat' });
      syncPortfolioStats(); saveData();
    };
  }

  function addPortfolioStatRow(wrap, s) {
    var div = makeRow(s.number + ' — ' + s.label, [
      { label: 'Number', key: 'number', value: s.number },
      { label: 'Label', key: 'label', value: s.label }
    ], function () { syncPortfolioStats(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncPortfolioStats(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncPortfolioStats() {
    if (!DATA.portfolio) DATA.portfolio = {};
    DATA.portfolio.stats = [];
    document.querySelectorAll('#portfolio-stats-wrap .row-item').forEach(function (div) {
      var d = readRow(div); DATA.portfolio.stats.push(d);
    });
  }

  /* ── SERVICES PAGE ── */
  function populateSvcPage() {
    var wrap = document.getElementById('svcpage-wrap');
    wrap.innerHTML = '';
    (DATA.servicesPage && DATA.servicesPage.items || []).forEach(function (s) { addSvcPageRow(wrap, s); });
    document.getElementById('btn-add-svcpage').onclick = function () {
      addSvcPageRow(wrap, { icon: '⭐', title: 'New service', price: '', desc: '', points: [] });
      syncSvcPage(); saveData();
    };
  }

  function addSvcPageRow(wrap, s) {
    var div = makeRow(s.title, [
      { label: 'Icon', key: 'icon', value: s.icon },
      { label: 'Title', key: 'title', value: s.title },
      { label: 'Price note', key: 'price', value: s.price },
      { label: 'Description', key: 'desc', type: 'textarea', value: s.desc },
      { label: 'Bullet points (one per line)', key: 'points', type: 'textarea', value: (s.points || []).join('\n') }
    ], function () { syncSvcPage(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncSvcPage(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncSvcPage() {
    if (!DATA.servicesPage) DATA.servicesPage = {};
    DATA.servicesPage.items = [];
    document.querySelectorAll('#svcpage-wrap .row-item').forEach(function (div) {
      var d = readRow(div);
      d.points = d.points ? d.points.split('\n').map(function (s) { return s.trim(); }).filter(Boolean) : [];
      DATA.servicesPage.items.push(d);
    });
  }

  /* ── FAQ ── */
  function populateFaq() {
    var wrap = document.getElementById('faq-wrap');
    wrap.innerHTML = '';
    var faqArr = DATA.servicesPage && DATA.servicesPage.faq || [];
    faqArr.forEach(function (f) { addFaqRow(wrap, f); });
    document.getElementById('btn-add-faq').onclick = function () {
      addFaqRow(wrap, { q: 'New question?', a: '' });
      syncFaq(); saveData();
    };
  }

  function addFaqRow(wrap, f) {
    var div = makeRow(f.q, [
      { label: 'Question', key: 'q', value: f.q },
      { label: 'Answer', key: 'a', type: 'textarea', value: f.a }
    ], function () { syncFaq(); });
    div.querySelectorAll('.ri-inp').forEach(function (el) { el.addEventListener('input', function () { syncFaq(); saveData(); }); });
    wrap.appendChild(div);
  }

  function syncFaq() {
    if (!DATA.servicesPage) DATA.servicesPage = {};
    DATA.servicesPage.faq = [];
    document.querySelectorAll('#faq-wrap .row-item').forEach(function (div) {
      var d = readRow(div); DATA.servicesPage.faq.push(d);
    });
  }

  /* ── POPULATE ALL ── */
  function populateAll() {
    populateSimple();
    bindInputs();
    populateNav();
    populatePills();
    populateStats();
    populateSteps();
    populateHomeServices();
    populateAboutParas();
    populateFounderParas();
    populateValues();
    populateTesti();
    populatePricing();
    populatePortfolio();
    populatePortfolioStats();
    populateSvcPage();
    populateFaq();
    setupPublish();
    setupSecurity();
    setSaveStatus('saved', 'All loaded');
  }

  /* ── PREVIEW ── */
  document.getElementById('btn-preview').addEventListener('click', function () {
    openPreview('index');
  });

  document.getElementById('preview-close').addEventListener('click', function () {
    document.getElementById('preview-overlay').classList.remove('open');
  });

  document.querySelectorAll('.preview-device-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.preview-device-btn').forEach(function (b) { b.classList.remove('on'); });
      btn.classList.add('on');
      var frame = document.getElementById('preview-frame');
      frame.className = btn.dataset.device;
    });
  });

  document.getElementById('preview-page-select').addEventListener('change', function () {
    openPreview(this.value);
  });

  function openPreview(page) {
    var overlay = document.getElementById('preview-overlay');
    overlay.classList.add('open');
    var frame = document.getElementById('preview-frame');
    var pageMap = { index: '../index.html', portfolio: '../pages/portfolio.html', services: '../pages/services.html' };
    frame.src = pageMap[page] || '../index.html';
  }

  /* ── DOWNLOAD JSON ── */
  function downloadJson() {
    var blob = new Blob([JSON.stringify(DATA, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'content.json';
    a.click();
    toast('content.json downloaded!');
  }

  document.getElementById('btn-download-json') && document.getElementById('btn-download-json').addEventListener('click', downloadJson);

  /* ── PUBLISH VIA GITHUB ── */
  function setupPublish() {
    var ghFields = ['gh-token', 'gh-owner', 'gh-repo', 'gh-branch'];
    ghFields.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        var stored = localStorage.getItem('fm_' + id);
        if (stored) el.value = stored;
      }
    });

    var btnSaveGh = document.getElementById('btn-save-gh');
    if (btnSaveGh) {
      btnSaveGh.addEventListener('click', function () {
        ghFields.forEach(function (id) {
          var el = document.getElementById(id);
          if (el) localStorage.setItem('fm_' + id, el.value);
        });
        var status = document.getElementById('gh-status');
        if (status) { status.textContent = '✓ Config saved in browser'; }
        var pubBtn = document.getElementById('btn-publish-panel');
        if (pubBtn) pubBtn.disabled = false;
        document.getElementById('btn-publish-sidebar').disabled = false;
        toast('GitHub config saved');
      });
    }

    var pubPanel = document.getElementById('btn-publish-panel');
    if (pubPanel) pubPanel.addEventListener('click', doPush);
    document.getElementById('btn-publish-sidebar').addEventListener('click', function () {
      var token = localStorage.getItem('fm_gh-token');
      if (!token) { downloadJson(); } else { doPush(); }
    });

    document.getElementById('btn-download-json') && document.getElementById('btn-download-json').addEventListener('click', downloadJson);
  }

  function doPush() {
    var token = document.getElementById('gh-token').value || localStorage.getItem('fm_gh-token');
    var owner = document.getElementById('gh-owner').value || localStorage.getItem('fm_gh-owner');
    var repo = document.getElementById('gh-repo').value || localStorage.getItem('fm_gh-repo');
    var branch = document.getElementById('gh-branch').value || localStorage.getItem('fm_gh-branch') || 'main';
    if (!token || !owner || !repo) { toast('Please fill in GitHub config first'); return; }

    setSaveStatus('saving', 'Publishing...');
    var content = btoa(unescape(encodeURIComponent(JSON.stringify(DATA, null, 2))));
    var apiUrl = 'https://api.github.com/repos/' + owner + '/' + repo + '/contents/content.json';

    fetch(apiUrl, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } })
      .then(function (r) { return r.json(); })
      .then(function (existing) {
        return fetch(apiUrl, {
          method: 'PUT',
          headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: 'Update content.json via Flowmatic admin', content: content, sha: existing.sha, branch: branch })
        });
      })
      .then(function (r) {
        if (r.ok) { setSaveStatus('saved', 'Published!'); toast('🚀 Published to GitHub!'); }
        else { setSaveStatus('error', 'Publish failed'); toast('Publish failed — check token & repo'); }
      })
      .catch(function () { setSaveStatus('error', 'Network error'); toast('Network error'); });
  }

  /* ── SECURITY / PASSWORD ── */
  function setupSecurity() {
    document.getElementById('btn-change-pwd').addEventListener('click', function () {
      var current = document.getElementById('pwd-current').value;
      var newPwd = document.getElementById('pwd-new').value;
      var confirm = document.getElementById('pwd-confirm').value;
      var status = document.getElementById('pwd-status');

      if (!current || !newPwd || !confirm) { status.style.color = '#e8a87c'; status.textContent = 'Fill in all fields.'; return; }
      if (newPwd.length < 6) { status.style.color = '#e8a87c'; status.textContent = 'New password must be at least 6 characters.'; return; }
      if (newPwd !== confirm) { status.style.color = '#e8a87c'; status.textContent = 'Passwords do not match.'; return; }

      sha256(current).then(function (hash) {
        if (hash !== DATA.adminPasswordHash) { status.style.color = '#e8a87c'; status.textContent = 'Current password is incorrect.'; return; }
        return sha256(newPwd).then(function (newHash) {
          DATA.adminPasswordHash = newHash;
          saveData();
          status.style.color = '#22c55e';
          status.textContent = '✓ Password updated. Click Publish to make it live.';
          document.getElementById('pwd-current').value = '';
          document.getElementById('pwd-new').value = '';
          document.getElementById('pwd-confirm').value = '';
        });
      });
    });
  }

  /* ── LOGOUT ── */
  document.getElementById('btn-logout').addEventListener('click', function () {
    clearSession();
    location.reload();
  });

  /* ── INIT ── */
  loadData();

})();
