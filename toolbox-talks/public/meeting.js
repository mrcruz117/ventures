(function () {
  // Live signer list: poll while the page is visible.
  var list = document.getElementById('signed'), count = document.getElementById('count');
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function refresh() {
    if (document.hidden) return;
    fetch(list.getAttribute('data-src'), { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
      if (!rows) return;
      count.textContent = rows.length;
      list.innerHTML = rows.map(function (s) { return '<li>' + esc(s.name) + ' <span class="small">' + esc(s.signed_at) + ' · ' + esc(s.lang.toUpperCase()) + '</span></li>'; }).join('');
    }).catch(function () {});
  }
  if (list) setInterval(refresh, 4000);

  // Paper sheet photo: downscale to max 1600px JPEG before upload.
  var input = document.getElementById('photo'), form = document.getElementById('photo-form'), err = document.getElementById('photo-err');
  if (!input) return;
  input.addEventListener('change', function () {
    var file = input.files && input.files[0];
    if (!file) return;
    err.hidden = true;
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      fetch(form.getAttribute('data-action'), {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image: c.toDataURL('image/jpeg', 0.8) })
      }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (x) {
        if (!x.ok) throw new Error(x.j.error);
        document.getElementById('photo-count').textContent = x.j.count + (x.j.count === 1 ? ' photo' : ' photos') + ' attached.';
        input.value = '';
      }).catch(function (e) {
        err.textContent = e.message === 'too_many' ? 'This meeting already has the maximum of 5 photos.' : 'Upload failed. Try again.';
        err.hidden = false;
      });
    };
    img.onerror = function () { err.textContent = 'That file is not an image we can read.'; err.hidden = false; };
    img.src = url;
  });
})();
