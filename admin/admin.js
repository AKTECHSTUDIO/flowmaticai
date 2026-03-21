/* admin.js — Flowmatic JSON Admin
   Reads content.json → populates all fields
   On change → updates in-memory data → saves to GitHub
   ---------------------------------------------------- */
(function () {
'use strict';

var data = {};          // live copy of content.json
var isDirty = false;    // unsaved changes flag
var saveTimer = null;

// ── HELPERS ──────────────────────────────────────────────
function g(id) { return document.getElementById(id); }
function esc(s) { return String(s || '').replace(/"/g, '&quot;'); }

// Deep get/set by dot-path e.g. "site.brandFirst"
function getPath(obj, path) {
  return path.split('.').reduce(function(o, k) { return o && o[k] !== undefined ? o[k] : ''; }, obj);
}
function setPath(obj, path, val) {
  var keys = path.split('.');
  var o = obj;
  for (var i = 0; i < keys.length - 1; i++) {
    if (!o[keys[i]]) o[keys[i]] = {};
    o = o[keys[i]];
  }
  o[keys[keys.length - 1]] = val;
}

// ── STATUS INDICATOR ─────────────────────────────────────
function setStatus(state, msg) {
  var dot = g('save-dot');
  var label = g('save-label');
  dot.className = 'save-dot ' + state;
  label.textContent = msg;
}

// ── TOAST ────────────────────────────────────────────────
var toastTimer;
function toast(msg, isErr) {
  var t = g('toast');
  t.textContent = msg;
  t.style.background = isErr ? '#7f1d1d' : '#1a7a4a';
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function() { t.classList.remove('on'); }, 2800);
}

// ── PANEL NAV ────────────────────────────────────────────
document.querySelectorAll('.nav-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.panel').forEach(function(p) { p.classList.remove('on'); });
    document.querySelectorAll('.nav-btn').forEach(function(b) { b.classList.remove('on'); });
    var panel = g('p-' + btn.dataset.panel);
    if (panel) panel.classList.add('on');
    btn.classList.add('on');
    g('main').scrollTop = 0;
  });
});

// ── BIND SIMPLE INPUTS (data-path) ───────────────────────
function bindSimpleInputs() {
  document.querySelectorAll('[data-path]').forEach(function(el) {
    var path = el.dataset.path;
    var val = getPath(data, path);
    el.value = val || '';
    el.addEventListener('input', function() {
      setPath(data, path, el.value);
      scheduleSave();
    });
  });
}

// ── COLOR PICKERS ────────────────────────────────────────
function bindColors() {
  var pairs = [['pop','colors.primary'],['pop2','colors.secondary'],['bg','colors.background'],['ink','colors.ink']];
  pairs.forEach(function(pair) {
    var pick = g('cp-' + pair[0]);
    var txt  = g('ct-' + pair[0]);
    if (!pick || !txt) return;
    var val = getPath(data, pair[1]) || '#000000';
    txt.value = val;
    if (/^#[0-9a-fA-F]{6}$/.test(val)) pick.value = val;
    pick.addEventListener('input', function() {
      txt.value = pick.value;
      setPath(data, pair[1], pick.value);
      scheduleSave();
    });
    txt.addEventListener('input', function() {
      if (/^#[0-9a-fA-F]{6}$/.test(txt.value)) {
        pick.value = txt.value;
        setPath(data, pair[1], txt.value);
        scheduleSave();
      }
    });
  });
}

// ── SCHEDULE AUTO-SAVE ────────────────────────────────────
function scheduleSave() {
  isDirty = true;
  setStatus('saving', 'Unsaved changes');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function() {
    saveToLocalStorage();
  }, 600);
}

function saveToLocalStorage() {
  try {
    localStorage.setItem('fma_content_v1', JSON.stringify(data));
    setStatus('saved', 'Saved locally');
    isDirty = false;
  } catch(e) {
    setStatus('error', 'Save failed');
  }
}

// ── DYNAMIC LIST RENDERERS ────────────────────────────────

// NAV LINKS
function renderNav() {
  var w = g('nav-wrap');
  if (!w) return;
  w.innerHTML = '';
  (data.nav && data.nav.links || []).forEach(function(link, i) {
    var rb = document.createElement('div');
    rb.className = 'rb';
    rb.innerHTML =
      '<span class="rb-num">' + (i+1) + '</span>' +
      '<button class="rb-del" data-i="' + i + '">Delete</button>' +
      '<div class="rb-inner">' +
        '<div class="row2">' +
          '<div class="f"><label>Label</label><input value="' + esc(link.label) + '" data-i="' + i + '" data-k="label"/></div>' +
          '<div class="f"><label>Href / URL</label><input value="' + esc(link.href) + '" data-i="' + i + '" data-k="href"/></div>' +
        '</div>' +
        '<div class="trow"><span>CTA style (filled button)</span>' +
          '<label class="tog"><input type="checkbox" data-i="' + i + '" ' + (link.cta ? 'checked' : '') + '/><span class="tsl"></span></label>' +
        '</div>' +
      '</div>';
    rb.querySelector('.rb-del').addEventListener('click', function() {
      data.nav.links.splice(parseInt(this.dataset.i), 1); renderNav(); scheduleSave();
    });
    rb.querySelectorAll('input[type=text],input:not([type])').forEach(function(el) {
      el.addEventListener('input', function() { data.nav.links[parseInt(el.dataset.i)][el.dataset.k] = el.value; scheduleSave(); });
    });
    rb.querySelector('input[type=checkbox]').addEventListener('change', function() {
      data.nav.links[parseInt(this.dataset.i)].cta = this.checked; scheduleSave();
    });
    w.appendChild(rb);
  });
}
g('btn-add-nav').addEventListener('click', function() {
  if (!data.nav) data.nav = {links:[]};
  data.nav.links.push({label:'New link', href:'#', cta:false});
  renderNav(); scheduleSave();
});

// PILLS
function renderPills() {
  var w = g('pills-wrap'); if (!w) return; w.innerHTML = '';
  (data.hero && data.hero.pills || []).forEach(function(p, i) {
    var d = document.createElement('div'); d.className = 'pill';
    d.innerHTML = esc(p) + ' <span class="pill-x" data-i="' + i + '">&times;</span>';
    d.querySelector('.pill-x').addEventListener('click', function() {
      data.hero.pills.splice(parseInt(this.dataset.i), 1); renderPills(); scheduleSave();
    });
    w.appendChild(d);
  });
}
g('btn-add-pill').addEventListener('click', function() {
  var inp = g('pill-inp'); var val = inp.value.trim(); if (!val) return;
  if (!data.hero.pills) data.hero.pills = [];
  data.hero.pills.push(val); inp.value = ''; renderPills(); scheduleSave();
});
g('pill-inp').addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); g('btn-add-pill').click(); } });

// STATS
function renderStats() {
  var w = g('stats-wrap'); if (!w) return; w.innerHTML = '';
  (data.stats || []).forEach(function(s, i) {
    var card = document.createElement('div'); card.className = 'card';
    card.innerHTML =
      '<div class="ct" style="display:flex;justify-content:space-between;align-items:center;">Stat ' + (i+1) +
      '<button class="rb-del" data-i="' + i + '" style="position:static;">Delete</button></div>' +
      '<div class="row3">' +
        '<div class="f"><label>Number</label><input value="' + esc(s.number) + '" data-i="' + i + '" data-k="number"/></div>' +
        '<div class="f"><label>Suffix</label><input value="' + esc(s.suffix) + '" data-i="' + i + '" data-k="suffix"/></div>' +
        '<div class="f"><label>Label</label><input value="' + esc(s.label) + '" data-i="' + i + '" data-k="label"/></div>' +
      '</div>';
    card.querySelector('.rb-del').addEventListener('click', function() {
      data.stats.splice(parseInt(this.dataset.i), 1); renderStats(); scheduleSave();
    });
    card.querySelectorAll('input').forEach(function(el) {
      el.addEventListener('input', function() { data.stats[parseInt(el.dataset.i)][el.dataset.k] = el.value; scheduleSave(); });
    });
    w.appendChild(card);
  });
}
g('btn-add-stat').addEventListener('click', function() {
  if (!data.stats) data.stats = [];
  data.stats.push({number:'0', suffix:'', label:'New stat'});
  renderStats(); scheduleSave();
});

// STEPS
function renderSteps() {
  var w = g('steps-wrap'); if (!w) return; w.innerHTML = '';
  (data.howItWorks && data.howItWorks.steps || []).forEach(function(s, i) {
    var rb = document.createElement('div'); rb.className = 'rb';
    rb.innerHTML =
      '<span class="rb-num">' + (i+1) + '</span>' +
      '<button class="rb-del" data-i="' + i + '">Delete</button>' +
      '<div class="rb-inner">' +
        '<div class="row2">' +
          '<div class="f"><label>Tag</label><input value="' + esc(s.tag) + '" data-i="' + i + '" data-k="tag"/></div>' +
          '<div class="f"><label>Title</label><input value="' + esc(s.title) + '" data-i="' + i + '" data-k="title"/></div>' +
        '</div>' +
        '<div class="f"><label>Description</label><textarea data-i="' + i + '" data-k="body">' + esc(s.body) + '</textarea></div>' +
      '</div>';
    rb.querySelector('.rb-del').addEventListener('click', function() {
      data.howItWorks.steps.splice(parseInt(this.dataset.i), 1); renderSteps(); scheduleSave();
    });
    rb.querySelectorAll('input,textarea').forEach(function(el) {
      el.addEventListener('input', function() { data.howItWorks.steps[parseInt(el.dataset.i)][el.dataset.k] = el.value; scheduleSave(); });
    });
    w.appendChild(rb);
  });
}
g('btn-add-step').addEventListener('click', function() {
  if (!data.howItWorks.steps) data.howItWorks.steps = [];
  data.howItWorks.steps.push({tag:'New', title:'New step', body:'Describe this step.'});
  renderSteps(); scheduleSave();
});

// SERVICES
function renderServices() {
  var w = g('svc-wrap'); if (!w) return; w.innerHTML = '';
  (data.services && data.services.items || []).forEach(function(f, i) {
    var rb = document.createElement('div'); rb.className = 'rb';
    rb.innerHTML =
      '<span class="rb-num">' + (i+1) + '</span>' +
      '<button class="rb-del" data-i="' + i + '">Delete</button>' +
      '<div class="rb-inner">' +
        '<div class="row2">' +
          '<div class="f"><label>Icon (emoji)</label><input value="' + esc(f.icon) + '" data-i="' + i + '" data-k="icon"/></div>' +
          '<div class="f"><label>Title</label><input value="' + esc(f.title) + '" data-i="' + i + '" data-k="title"/></div>' +
        '</div>' +
        '<div class="f"><label>Description</label><textarea data-i="' + i + '" data-k="body">' + esc(f.body) + '</textarea></div>' +
        '<div class="trow"><span>Full-width card</span><label class="tog"><input type="checkbox" data-i="' + i + '" ' + (f.wide ? 'checked' : '') + '/><span class="tsl"></span></label></div>' +
      '</div>';
    rb.querySelector('.rb-del').addEventListener('click', function() {
      data.services.items.splice(parseInt(this.dataset.i), 1); renderServices(); scheduleSave();
    });
    rb.querySelectorAll('input[type=text],input:not([type]),textarea').forEach(function(el) {
      el.addEventListener('input', function() { data.services.items[parseInt(el.dataset.i)][el.dataset.k] = el.value; scheduleSave(); });
    });
    rb.querySelector('input[type=checkbox]').addEventListener('change', function() {
      data.services.items[parseInt(this.dataset.i)].wide = this.checked; scheduleSave();
    });
    w.appendChild(rb);
  });
}
g('btn-add-svc').addEventListener('click', function() {
  if (!data.services.items) data.services.items = [];
  data.services.items.push({icon:'✨', title:'New service', body:'Describe this service.', wide:false});
  renderServices(); scheduleSave();
});

// ABOUT PARAGRAPHS
function renderAboutParas() {
  var w = g('about-paras-wrap'); if (!w) return; w.innerHTML = '';
  (data.about && data.about.paragraphs || []).forEach(function(p, i) {
    var rb = document.createElement('div'); rb.className = 'rb';
    rb.innerHTML =
      '<span class="rb-num">' + (i+1) + '</span>' +
      '<button class="rb-del" data-i="' + i + '">Delete</button>' +
      '<div class="rb-inner"><div class="f"><textarea data-i="' + i + '">' + esc(p) + '</textarea></div></div>';
    rb.querySelector('.rb-del').addEventListener('click', function() {
      data.about.paragraphs.splice(parseInt(this.dataset.i), 1); renderAboutParas(); scheduleSave();
    });
    rb.querySelector('textarea').addEventListener('input', function() {
      data.about.paragraphs[parseInt(this.dataset.i)] = this.value; scheduleSave();
    });
    w.appendChild(rb);
  });
}
g('btn-add-para').addEventListener('click', function() {
  if (!data.about.paragraphs) data.about.paragraphs = [];
  data.about.paragraphs.push('New paragraph.'); renderAboutParas(); scheduleSave();
});

// FOUNDER PARAGRAPHS
function renderFounderParas() {
  var w = g('founder-paras-wrap'); if (!w) return; w.innerHTML = '';
  (data.about && data.about.founderParagraphs || []).forEach(function(p, i) {
    var rb = document.createElement('div'); rb.className = 'rb';
    rb.innerHTML =
      '<span class="rb-num">' + (i+1) + '</span>' +
      '<button class="rb-del" data-i="' + i + '">Delete</button>' +
      '<div class="rb-inner"><div class="f"><textarea data-i="' + i + '">' + esc(p) + '</textarea></div></div>';
    rb.querySelector('.rb-del').addEventListener('click', function() {
      data.about.founderParagraphs.splice(parseInt(this.dataset.i), 1); renderFounderParas(); scheduleSave();
    });
    rb.querySelector('textarea').addEventListener('input', function() {
      data.about.founderParagraphs[parseInt(this.dataset.i)] = this.value; scheduleSave();
    });
    w.appendChild(rb);
  });
}
g('btn-add-founder-para').addEventListener('click', function() {
  if (!data.about.founderParagraphs) data.about.founderParagraphs = [];
  data.about.founderParagraphs.push('New paragraph.'); renderFounderParas(); scheduleSave();
});

// VALUES
function renderValues() {
  var w = g('values-wrap'); if (!w) return; w.innerHTML = '';
  (data.about && data.about.values || []).forEach(function(v, i) {
    var rb = document.createElement('div'); rb.className = 'rb';
    rb.innerHTML =
      '<span class="rb-num">' + (i+1) + '</span>' +
      '<button class="rb-del" data-i="' + i + '">Delete</button>' +
      '<div class="rb-inner"><div class="row2">' +
        '<div class="f"><label>Title</label><input value="' + esc(v.title) + '" data-i="' + i + '" data-k="title"/></div>' +
        '<div class="f"><label>Description</label><input value="' + esc(v.desc) + '" data-i="' + i + '" data-k="desc"/></div>' +
      '</div></div>';
    rb.querySelector('.rb-del').addEventListener('click', function() {
      data.about.values.splice(parseInt(this.dataset.i), 1); renderValues(); scheduleSave();
    });
    rb.querySelectorAll('input').forEach(function(el) {
      el.addEventListener('input', function() { data.about.values[parseInt(el.dataset.i)][el.dataset.k] = el.value; scheduleSave(); });
    });
    w.appendChild(rb);
  });
}
g('btn-add-value').addEventListener('click', function() {
  if (!data.about.values) data.about.values = [];
  data.about.values.push({title:'New value', desc:'Describe it.'}); renderValues(); scheduleSave();
});

// TESTIMONIALS
function renderTestis() {
  var w = g('testi-wrap'); if (!w) return; w.innerHTML = '';
  (data.testimonials && data.testimonials.items || []).forEach(function(t, i) {
    var rb = document.createElement('div'); rb.className = 'rb';
    rb.innerHTML =
      '<span class="rb-num">' + (i+1) + '</span>' +
      '<button class="rb-del" data-i="' + i + '">Delete</button>' +
      '<div class="rb-inner">' +
        '<div class="f"><label>Quote</label><textarea data-i="' + i + '" data-k="quote">' + esc(t.quote) + '</textarea></div>' +
        '<div class="row2">' +
          '<div class="f"><label>Name</label><input value="' + esc(t.name) + '" data-i="' + i + '" data-k="name"/></div>' +
          '<div class="f"><label>Business</label><input value="' + esc(t.business) + '" data-i="' + i + '" data-k="business"/></div>' +
        '</div>' +
        '<div class="f"><label>Avatar initial</label><input value="' + esc(t.initial) + '" maxlength="2" style="max-width:70px" data-i="' + i + '" data-k="initial"/></div>' +
      '</div>';
    rb.querySelector('.rb-del').addEventListener('click', function() {
      data.testimonials.items.splice(parseInt(this.dataset.i), 1); renderTestis(); scheduleSave();
    });
    rb.querySelectorAll('input,textarea').forEach(function(el) {
      el.addEventListener('input', function() { data.testimonials.items[parseInt(el.dataset.i)][el.dataset.k] = el.value; scheduleSave(); });
    });
    w.appendChild(rb);
  });
}
g('btn-add-testi').addEventListener('click', function() {
  if (!data.testimonials.items) data.testimonials.items = [];
  data.testimonials.items.push({quote:'"Add your client quote here."', name:'Client Name', business:'Business, City', initial:'C'});
  renderTestis(); scheduleSave();
});

// PRICING
function renderPrices() {
  var w = g('price-wrap'); if (!w) return; w.innerHTML = '';
  (data.pricing && data.pricing.plans || []).forEach(function(pr, i) {
    var rb = document.createElement('div'); rb.className = 'rb';
    rb.innerHTML =
      '<span class="rb-num">' + (i+1) + '</span>' +
      '<button class="rb-del" data-i="' + i + '">Delete</button>' +
      '<div class="rb-inner">' +
        '<div class="row2">' +
          '<div class="f"><label>Plan name</label><input value="' + esc(pr.tier) + '" data-i="' + i + '" data-k="tier"/></div>' +
          '<div class="f"><label>Price (without ₹)</label><input value="' + esc(pr.amount) + '" data-i="' + i + '" data-k="amount"/></div>' +
        '</div>' +
        '<div class="row2">' +
          '<div class="f"><label>Note</label><input value="' + esc(pr.note) + '" data-i="' + i + '" data-k="note"/></div>' +
          '<div class="f"><label>Badge (blank = none)</label><input value="' + esc(pr.badge) + '" data-i="' + i + '" data-k="badge"/></div>' +
        '</div>' +
        '<div class="trow"><span>Featured / highlighted</span><label class="tog"><input type="checkbox" data-i="' + i + '" ' + (pr.featured ? 'checked' : '') + '/><span class="tsl"></span></label></div>' +
        '<div class="f"><label>Button text</label><input value="' + esc(pr.buttonText) + '" data-i="' + i + '" data-k="buttonText"/></div>' +
        '<div class="f"><label>Features (one per line)</label><textarea rows="5" data-i="' + i + '" data-k="features">' + esc((pr.features||[]).join('\n')) + '</textarea></div>' +
      '</div>';
    rb.querySelector('.rb-del').addEventListener('click', function() {
      data.pricing.plans.splice(parseInt(this.dataset.i), 1); renderPrices(); scheduleSave();
    });
    rb.querySelectorAll('input[type=text],input:not([type])').forEach(function(el) {
      el.addEventListener('input', function() { data.pricing.plans[parseInt(el.dataset.i)][el.dataset.k] = el.value; scheduleSave(); });
    });
    rb.querySelector('textarea').addEventListener('input', function() {
      data.pricing.plans[parseInt(this.dataset.i)].features = this.value.split('\n').filter(function(s){return s.trim();});
      scheduleSave();
    });
    rb.querySelector('input[type=checkbox]').addEventListener('change', function() {
      data.pricing.plans[parseInt(this.dataset.i)].featured = this.checked; scheduleSave();
    });
    w.appendChild(rb);
  });
}
g('btn-add-price').addEventListener('click', function() {
  if (!data.pricing.plans) data.pricing.plans = [];
  data.pricing.plans.push({tier:'New Plan', amount:'999', note:'one-time', featured:false, badge:'', buttonText:'Get started', features:['Feature 1']});
  renderPrices(); scheduleSave();
});

// ── GITHUB CONFIG ────────────────────────────────────────
function loadGhConfig() {
  var cfg = JSON.parse(localStorage.getItem('fma_gh_config') || '{}');
  if (g('gh-token'))  g('gh-token').value  = cfg.token  || '';
  if (g('gh-owner'))  g('gh-owner').value  = cfg.owner  || '';
  if (g('gh-repo'))   g('gh-repo').value   = cfg.repo   || '';
  if (g('gh-branch')) g('gh-branch').value = cfg.branch || 'main';
  if (g('gh-site-url')) g('gh-site-url').value = cfg.siteUrl || '';
}
g('btn-save-gh-config').addEventListener('click', function() {
  var cfg = {
    token:   g('gh-token').value.trim(),
    owner:   g('gh-owner').value.trim(),
    repo:    g('gh-repo').value.trim(),
    branch:  g('gh-branch').value.trim() || 'main',
    siteUrl: g('gh-site-url').value.trim()
  };
  localStorage.setItem('fma_gh_config', JSON.stringify(cfg));
  g('gh-status').textContent = '✓ Config saved. Publish button is now enabled.';
  g('btn-publish').disabled = !(cfg.token && cfg.owner && cfg.repo);
  toast('GitHub config saved ✓');
});

// ── PUBLISH TO GITHUB ────────────────────────────────────
g('btn-publish').addEventListener('click', function() {
  var cfg = JSON.parse(localStorage.getItem('fma_gh_config') || '{}');
  if (!cfg.token || !cfg.owner || !cfg.repo) {
    toast('Please set up GitHub config first (GitHub / Deploy panel)', true);
    return;
  }
  var btn = g('btn-publish');
  btn.disabled = true;
  btn.textContent = '⏳ Publishing...';
  setStatus('saving', 'Publishing to GitHub...');

  var jsonContent = JSON.stringify(data, null, 2);
  var encoded = btoa(unescape(encodeURIComponent(jsonContent)));
  var apiUrl = 'https://api.github.com/repos/' + cfg.owner + '/' + cfg.repo + '/contents/content.json';

  // First get the current file SHA (needed to update)
  fetch(apiUrl + '?ref=' + cfg.branch, {
    headers: {'Authorization': 'token ' + cfg.token, 'Accept': 'application/vnd.github.v3+json'}
  })
  .then(function(r) { return r.ok ? r.json() : null; })
  .then(function(existing) {
    var body = {
      message: 'Update content.json via Flowmatic Admin — ' + new Date().toLocaleString('en-IN'),
      content: encoded,
      branch: cfg.branch
    };
    if (existing && existing.sha) body.sha = existing.sha;
    return fetch(apiUrl, {
      method: 'PUT',
      headers: {
        'Authorization': 'token ' + cfg.token,
        'Content-Type': 'application/json',
        'Accept': 'application/vnd.github.v3+json'
      },
      body: JSON.stringify(body)
    });
  })
  .then(function(r) {
    if (!r.ok) throw new Error('GitHub API error: ' + r.status);
    return r.json();
  })
  .then(function() {
    setStatus('saved', 'Published ✓');
    btn.textContent = '✓ Published!';
    setTimeout(function() { btn.textContent = '🚀 Publish'; btn.disabled = false; }, 3000);
    var siteLink = cfg.siteUrl ? '<a href="' + cfg.siteUrl + '" target="_blank" class="preview-link">View live site →</a>' : '';
    toast('Published! Netlify will update in ~30 seconds');
    if (siteLink && g('btn-publish').parentNode) {
      var existing = g('btn-publish').parentNode.querySelector('.preview-link');
      if (!existing) g('btn-publish').insertAdjacentHTML('afterend', siteLink);
    }
  })
  .catch(function(err) {
    console.error(err);
    setStatus('error', 'Publish failed');
    btn.textContent = '🚀 Publish';
    btn.disabled = false;
    toast('Publish failed: ' + err.message + ' — check your GitHub token', true);
  });
});

// ── DOWNLOAD JSON ────────────────────────────────────────
g('btn-download-json').addEventListener('click', function() {
  var blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'content.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(a.href); }, 1000);
  toast('content.json downloaded');
});

// ── RENDER ALL DYNAMIC LISTS ──────────────────────────────
function renderAll() {
  renderNav();
  renderPills();
  renderStats();
  renderSteps();
  renderServices();
  renderAboutParas();
  renderFounderParas();
  renderValues();
  renderTestis();
  renderPrices();
  bindSimpleInputs();
  bindColors();
}

// ── LOAD DATA ────────────────────────────────────────────
function loadData() {
  // Try localStorage first (latest edits), then fetch content.json
  var cached = null;
  try { cached = JSON.parse(localStorage.getItem('fma_content_v1') || 'null'); } catch(e) {}

  if (cached) {
    data = cached;
    renderAll();
    setStatus('saved', 'Loaded from local cache');
    loadGhConfig();
    var cfg = JSON.parse(localStorage.getItem('fma_gh_config') || '{}');
    g('btn-publish').disabled = !(cfg.token && cfg.owner && cfg.repo);
    return;
  }

  // Embedded default data (always available as fallback)
  var DEFAULT_DATA = {
  "site": {
    "brandFirst": "flow",
    "brandAccent": "matic",
    "tagline": "Get Your Shop Online",
    "pageTitle": "Flowmatic — Get Your Shop Online",
    "metaDescription": "I help small shops and vendors build a website and reach new customers online. No tech knowledge needed.",
    "faviconUrl": "/img/flowmatic_favicon.png",
    "ogTitle": "Flowmatic — Get Your Shop Online",
    "ogDescription": "Website, Google Maps listing and WhatsApp bot for your shop. Done in 3–7 days from ₹3,999.",
    "ogUrl": "https://flowmaticai.netlify.app"
  },
  "colors": {
    "primary": "#d4522a",
    "secondary": "#e8a87c",
    "background": "#faf9f6",
    "ink": "#0a0a0a"
  },
  "nav": {
    "links": [
      { "label": "How it works", "href": "#how", "cta": false },
      { "label": "Services",     "href": "pages/services.html", "cta": false },
      { "label": "Our Work",     "href": "pages/portfolio.html", "cta": false },
      { "label": "About",        "href": "#about", "cta": false },
      { "label": "Get in touch", "href": "#contact", "cta": true }
    ]
  },
  "hero": {
    "badge": "Now taking new clients",
    "headlineLine1": "Your shop is great.",
    "headlineLine2": "found online.",
    "subheading": "I help small shops, stores, and vendors build a website and reach new customers online — using simple AI tools that work while you focus on your business. No tech knowledge needed at all.",
    "primaryBtn": "Get my shop online",
    "secondaryBtn": "See how it works",
    "pills": [
      "🛒 Kirana & grocery stores",
      "👗 Clothing & boutique shops",
      "🍱 Tiffin & food services",
      "💆 Salons & parlours",
      "🛠️ Repair & service shops",
      "📦 Street & market vendors"
    ]
  },
  "stats": [
    { "number": "3", "suffix": "–7", "label": "days to get your business live online" },
    { "number": "₹0", "suffix": " tech", "label": "knowledge required from you" },
    { "number": "24", "suffix": "/7", "label": "your website works even when you're closed" }
  ],
  "howItWorks": {
    "label": "How it works",
    "title": "From zero to online in just a few days.",
    "subtitle": "You focus on your business. I handle every bit of the tech — from start to finish.",
    "steps": [
      { "tag": "Day 1",   "title": "We have a quick chat",        "body": "Tell me about your shop — what you sell, who your customers are, and what you want. No forms or jargon. A simple conversation on WhatsApp or a call is all it takes." },
      { "tag": "Day 2–5", "title": "I build your presence",       "body": "I create your website, set up your Google Business listing so you appear on Maps, and add smart tools like WhatsApp auto-replies — all customised for your shop." },
      { "tag": "Ongoing", "title": "Customers start finding you", "body": "Your shop is live and visible online 24/7. New customers discover you through Google and your website. I stay available for updates and support whenever you need." }
    ]
  },
  "services": {
    "label": "Services",
    "title": "Everything your shop needs to grow online.",
    "items": [
      { "icon": "🌐", "title": "A real website for your shop",              "body": "A clean, mobile-friendly site showing your products, services, location, timings, and contact details. Looks professional and works on every phone and computer.", "wide": false },
      { "icon": "📍", "title": "Google Maps & Business listing",            "body": "Get found when nearby customers search for what you sell. I set up your full Google Business profile with photos, hours, directions, and reviews — so you rank locally.", "wide": false },
      { "icon": "💬", "title": "WhatsApp auto-reply bot",                   "body": "An AI-powered bot that instantly replies to customer messages even at midnight. Answers common questions, shares your menu or price list, and captures enquiries.", "wide": false },
      { "icon": "📸", "title": "Product & menu showcase",                   "body": "A beautiful photo gallery or menu page so customers can browse what you offer before they visit or order. Great for food businesses, clothing shops, and service providers.", "wide": false },
      { "icon": "🤖", "title": "Simple AI automation for your daily tasks", "body": "Small, practical automations that save real time — like sending order confirmations, collecting customer feedback, notifying regulars about new offers, or auto-sorting enquiry messages. Nothing overwhelming. Just tools that genuinely make your workday easier.", "wide": true }
    ]
  },
  "about": {
    "label": "About",
    "title": "One person, fully focused on your shop.",
    "paragraphs": [
      "Hi, I'm Ashish — the founder of Flowmatic. I started this because I kept seeing great local shops and vendors struggle to reach new customers, simply because they had no online presence.",
      "A neighbourhood tailor with decades of skill. A street food stall with the best chaat in the area. A kirana store that every local family relies on. All invisible on Google.",
      "I'm not a big agency. I'm one person who personally builds your website, sets up your Google listing, and makes sure everything works. You'll always talk directly to me — no middlemen, no support tickets, no runaround.",
      "My mission is simple: take the same online tools that big brands use to reach customers, and bring them to every small shop and vendor in India."
    ],
    "values": [
      { "title": "Fully honest pricing",     "desc": "No hidden fees, no confusing contracts. You know exactly what you get and what it costs before we start." },
      { "title": "Built for real people",    "desc": "Everything is simple to understand. You don't need to know anything about tech — that's my job." },
      { "title": "Always directly reachable","desc": "Message me on WhatsApp anytime. I reply personally and fix things fast — no waiting around." }
    ],
    "founderInitial": "A",
    "founderHeading": "Hey, I'm Ashish. I built this for shops like yours.",
    "founderParagraphs": [
      "I saw that most small shop owners and vendors have no way to tell people online that they even exist — and that feels deeply unfair when they're running a genuinely good business.",
      "So I decided to do something about it. I build websites and set up AI tools specifically for small, local businesses — at a price that actually makes sense for them.",
      "If you have a shop and want more customers to discover you, let's have a quick chat. No pressure at all."
    ],
    "founderSignature": "— Ashish, Founder of Flowmatic"
  },
  "testimonials": {
    "label": "Happy clients",
    "title": "From real shop owners just like you.",
    "items": [
      { "quote": "\"Ashish built my salon's website in 4 days. Now I get 5–6 new walk-in customers every week just from Google. I didn't have to do anything technical myself.\"", "name": "Pooja Mehta",  "business": "Beauty parlour, Ahmedabad",      "initial": "P" },
      { "quote": "\"My tiffin orders doubled after he set up the WhatsApp auto-reply and Google listing. Customers message at night and get an instant reply. It's been a real game changer.\"", "name": "Ramesh Patel", "business": "Home tiffin service, Surat",       "initial": "R" },
      { "quote": "\"I sell handmade clothes and never thought I could have a proper website. Flowmatic made it happen at an affordable price and it looks genuinely professional.\"",        "name": "Sunita Joshi", "business": "Handmade clothing shop, Vadodara", "initial": "S" }
    ]
  },
  "pricing": {
    "label": "Pricing",
    "title": "Simple, affordable prices for every budget.",
    "subtitle": "No hidden charges. No long-term lock-ins. Pay once to get online, add monthly care if you need it.",
    "plans": [
      {
        "tier": "Starter",
        "amount": "3,999",
        "note": "one-time setup fee",
        "featured": false,
        "badge": "",
        "buttonText": "Get started",
        "features": ["Single-page website","Mobile-friendly design","Google Business listing setup","Contact & enquiry form","WhatsApp click-to-chat button"]
      },
      {
        "tier": "Growth",
        "amount": "7,999",
        "note": "one-time setup fee",
        "featured": true,
        "badge": "Most popular",
        "buttonText": "Get started",
        "features": ["Multi-page website","Products or menu showcase page","Google Maps + reviews setup","WhatsApp AI auto-reply bot","Basic SEO so Google finds you","1 month of free support included"]
      },
      {
        "tier": "Monthly Care",
        "amount": "999",
        "note": "per month — add to any plan",
        "featured": false,
        "badge": "",
        "buttonText": "Add to any plan",
        "features": ["Update products, photos & offers","Keep Google listing fresh","Monthly performance check-in","Priority WhatsApp support"]
      }
    ]
  },
  "contact": {
    "label": "Get in touch",
    "title": "Ready to get your shop online?",
    "subtitle": "Fill in a few quick details and I'll personally reach out within 24 hours for a free, no-pressure chat about your business.",
    "submitBtn": "Send my details — let's talk",
    "successMessage": "Got it! Ashish will reach out to you personally within 24 hours. Talk soon!",
    "noteText": "No spam. No sales pitch. Just a friendly conversation about your shop.",
    "appsScriptUrl": "https://script.google.com/macros/s/AKfycbyNP1dpmsA6EVnOoMRdCaRKEed_tnP-iOIEbdKxLV2jM1WcG2Cz4cb97CySRHWpXpMU/exec"
  },
  "footer": {
    "copyright": "2025 Flowmatic — Built by Ashish, for small businesses across India.",
    "email": "ashishkushwaha88643@gmail.com",
    "emailDisplay": "hello@bizautomate.io",
    "whatsapp": "919773174942"
  }
}
;

  // Fetch from server
  setStatus('saving', 'Loading content.json...');
  fetch('content.json?v=' + Date.now())
    .then(function(r) {
      if (!r.ok) throw new Error('content.json not found');
      return r.json();
    })
    .then(function(json) {
      data = json;
      renderAll();
      setStatus('saved', 'Loaded from content.json');
      loadGhConfig();
      var cfg = JSON.parse(localStorage.getItem('fma_gh_config') || '{}');
      g('btn-publish').disabled = !(cfg.token && cfg.owner && cfg.repo);
    })
    .catch(function() {
      // Fall back to embedded default data
      data = JSON.parse(JSON.stringify(DEFAULT_DATA));
      renderAll();
      setStatus('saved', 'Using default content — edit and publish to save');
      loadGhConfig();
      var cfg = JSON.parse(localStorage.getItem('fma_gh_config') || '{}');
      g('btn-publish').disabled = !(cfg.token && cfg.owner && cfg.repo);
      toast('Loaded default content. Edit and click Publish to save.');
    });
}

loadData();

})();
