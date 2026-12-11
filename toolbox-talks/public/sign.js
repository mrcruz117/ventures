(function () {
  var wrap = document.querySelector('.both');
  function setLang(l) {
    document.body.classList.remove('lang-en', 'lang-es');
    document.body.classList.add('lang-' + l);
    document.documentElement.lang = l;
    if (wrap) wrap.setAttribute('data-current', l);
    document.querySelectorAll('[data-set-lang]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-set-lang') === l); });
  }
  document.querySelectorAll('[data-set-lang]').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-set-lang')); });
  });
  var lang = function () { return document.body.classList.contains('lang-es') ? 'es' : 'en'; };
  // Remember name and language on this phone so next week's sign-in is quick.
  // Storage can be unavailable (private mode); the page works without it.
  function load(k) { try { return localStorage.getItem('crewtalk.' + k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem('crewtalk.' + k, v); } catch (e) {} }
  var savedLang = load('lang');
  if ((savedLang === 'en' || savedLang === 'es') && !/[?&]lang=/.test(location.search)) setLang(savedLang);
  document.querySelectorAll('[data-set-lang]').forEach(function (b) {
    b.addEventListener('click', function () { save('lang', b.getAttribute('data-set-lang')); });
  });

  var pad = document.getElementById('pad');
  var ctx = pad.getContext('2d');
  var drawing = false, strokes = 0, last = null;
  function size() {
    var r = pad.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    pad.width = Math.round(r.width * d); pad.height = Math.round(r.height * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111';
    strokes = 0;
  }
  size();
  window.addEventListener('resize', function () { if (!strokes) size(); });
  function pos(e) { var r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  pad.addEventListener('pointerdown', function (e) { drawing = true; last = pos(e); pad.setPointerCapture(e.pointerId); e.preventDefault(); });
  pad.addEventListener('pointermove', function (e) {
    if (!drawing) return;
    var p = pos(e); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; strokes++; e.preventDefault();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { pad.addEventListener(ev, function () { drawing = false; }); });
  document.getElementById('clear').addEventListener('click', function () { ctx.clearRect(0, 0, pad.width, pad.height); strokes = 0; });

  var form = document.getElementById('sign-form'), err = document.getElementById('err');
  var savedName = load('name');
  if (savedName && !form.elements.name.value) form.elements.name.value = savedName;
  function showErr(en, es) { err.textContent = lang() === 'es' ? es : en; err.hidden = false; }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); err.hidden = true;
    var name = form.elements.name.value.trim();
    if (!name) return showErr('Please type your name.', 'Escriba su nombre.');
    if (strokes < 3) return showErr('Please sign in the box.', 'Firme en el recuadro.');
    var btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    fetch('/s/' + form.getAttribute('data-code'), {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name, lang: lang(), signature: pad.toDataURL('image/png') })
    }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      save('name', name);
      form.hidden = true; document.getElementById('done').hidden = false; window.scrollTo(0, document.body.scrollHeight);
    }).catch(function () { btn.disabled = false; showErr('Could not send. Check your signal and try again.', 'No se pudo enviar. Revise su señal e intente de nuevo.'); });
  });
})();
