/* upd.js — زرار «تحديث» جوه تطبيق ابرام.
   بينزّل آخر نسخة من المحتوى على طول: يمسح الكاش والـservice worker ويعيد تحميل الصفحة من النت. */
(function(){
  var APP_V = 3;            /* رقم نسخة الموقع — يتغيّر مع كل تحديث كبير */
  var busy = false;

  var css = ''
   + 'header{position:relative}'
   + '#upd{position:absolute;top:8px;left:8px;z-index:9;display:flex;flex-direction:column;align-items:center;gap:1px;'
   + 'min-width:56px;padding:6px 9px;border:0;border-radius:14px;background:rgba(255,255,255,.2);color:#fff;'
   + 'font-family:inherit;font-weight:700;font-size:12px;line-height:1.15;cursor:pointer}'
   + '#upd b{font-size:17px;line-height:1}'
   + '#upd.new{background:#f59e0b;color:#3a2000}'
   + '#upd.busy{opacity:.6}'
   + '.updc{margin-top:6px}'
   + '.updc .row2{display:flex;align-items:center;gap:8px;margin-top:8px}'
   + '.updc .row2 button{flex:1}'
   + '.updc small{color:#5b7370;font-size:13px}';

  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function btn(){ return document.getElementById('upd'); }
  function label(t){ var b = btn(); if (b) b.querySelector('span').textContent = t; }

  function doUpdate(){
    if (busy) return;
    busy = true;
    var b = btn();
    if (b) b.classList.add('busy');
    label('بيتحدّث...');
    try { if (window.vStop) vStop(); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch(e){}
    var reload = function(){
      var u = location.href.split('#')[0].split('?')[0] + '?t=' + Date.now();
      location.replace(u);
    };
    var jobs = [];
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations)
        jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){
          return Promise.all(rs.map(function(r){ return r.unregister(); }));
        }));
    } catch(e){}
    try {
      if (window.caches && caches.keys)
        jobs.push(caches.keys().then(function(ks){
          return Promise.all(ks.map(function(k){ return caches.delete(k); }));
        }));
    } catch(e){}
    var guard = setTimeout(reload, 3000);
    Promise.all(jobs).then(function(){ clearTimeout(guard); reload(); },
                           function(){ clearTimeout(guard); reload(); });
  }

  function card(){
    return '<div class="card updc"><h2>🔄 تحديث المحتوى</h2>'
      + '<p class="hint" style="text-align:right">لو درس مش ظاهر أو المحتوى قديم، اضغط هنا عشان التطبيق ينزّل آخر نسخة. تقدمك ونقاطك مش بيتأثروا.</p>'
      + '<div class="row2"><button class="btn" onclick="doUpdate()">🔄 تحديث دلوقتي</button></div>'
      + '<p class="hint" style="text-align:right"><small>نسخة المحتوى: ' + APP_V + '</small></p></div>';
  }

  function build(){
    var h = document.querySelector('header');
    if (h && !btn()) {
      var b = document.createElement('button');
      b.id = 'upd';
      b.type = 'button';
      b.setAttribute('aria-label', 'تحديث');
      b.innerHTML = '<b>🔄</b><span>تحديث</span>';
      b.onclick = doUpdate;
      h.appendChild(b);
    }
    if (window.vParent && !window.__updWrapped) {
      var old = window.vParent;
      window.vParent = function(){
        old.apply(this, arguments);
        var a = document.getElementById('app');
        if (a) a.insertAdjacentHTML('beforeend', card());
      };
      window.__updWrapped = 1;
    }
  }

  function check(){
    try {
      fetch('version.json?t=' + Date.now(), {cache:'no-store'})
        .then(function(r){ return r.ok ? r.json() : null; })
        .then(function(o){
          if (!o || !o.v) return;
          if (+o.v > APP_V) {
            var b = btn();
            if (b) { b.classList.add('new'); b.querySelector('b').textContent = '⬆️'; label('فيه تحديث'); }
          }
        }).catch(function(){});
    } catch(e){}
  }

  function start(){ build(); check(); }
  window.doUpdate = doUpdate;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  setTimeout(build, 800);
})();
