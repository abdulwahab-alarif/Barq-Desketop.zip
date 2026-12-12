'use strict';
/* نافذة الإرسال السريع (من قائمة الزر الأيمن): اختر الجهاز فيبدأ الإرسال فوراً. */
(function () {
  var api = window.barq;
  var $ = function (id) { return document.getElementById(id); };
  var S = { items: [], total: 0, peers: [], t: { phase: 'idle' }, manual: false, closing: false };
  var VOLT = '#FFC21A', ARC = '#6FE3D0', OK = '#6BE39A', DANGER = '#FF6B5B';
  var BOLT = 'M36 0L0 54h24L18 96l38-58H32z';
  var SEGS = 28;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtSize(n) {
    if (n < 1024) return n + ' بايت';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' كيلوبايت';
    if (n < 1073741824) return (n / 1048576).toFixed(1) + ' ميجابايت';
    return (n / 1073741824).toFixed(2) + ' جيجابايت';
  }
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('on'); }, 3200); }
  function plat(p) { return p === 'android' ? 'أندرويد' : p === 'windows' ? 'ويندوز' : 'جهاز'; }
  function bolt(color, broken) {
    if (!broken) return '<svg class="bolt" viewBox="-4 -4 64 104"><path pathLength="1" d="' + BOLT + '" stroke="' + color + '" fill="' + color + '"/></svg>';
    return '<svg class="bolt broken" viewBox="-4 -4 72 112"><defs><clipPath id="cu"><rect x="-10" y="-10" width="90" height="56"/></clipPath><clipPath id="cl"><rect x="-10" y="46" width="90" height="70"/></clipPath></defs><g clip-path="url(#cu)"><path pathLength="1" d="' + BOLT + '" stroke="' + color + '" fill="' + color + '"/></g><g transform="translate(8 10)"><g clip-path="url(#cl)"><path class="low" pathLength="1" d="' + BOLT + '" stroke="' + color + '" fill="' + color + '"/></g></g></svg>';
  }

  function renderHead() {
    var n = S.items.length, dirs = S.items.filter(function (i) { return i.isDir; }).length;
    $('qsum').textContent = n ? n + (n === 1 ? ' عنصر' : ' عناصر') + ' • ' + fmtSize(S.total) + (dirs ? ' (يشمل مجلدات تُرسل كـ ZIP)' : '') : '';
  }

  function render() {
    var t = S.t, body = $('qbody'), foot = $('qfoot');
    renderHead();
    if (t.phase === 'preparing') {
      body.innerHTML = '<div class="qcenter"><h2>جارٍ تجهيز المجلد…</h2><div class="mute">' + esc(t.fileName || '') + '</div></div>';
      foot.innerHTML = '<span></span>'; return;
    }
    if (t.phase === 'active') {
      var known = t.total > 0, pct = known ? Math.min(1, t.done / t.total) : 0, acc = VOLT;
      var segs = ''; for (var i = 0; i < SEGS; i++) { var a = Math.max(0, Math.min(1, pct * SEGS - i)); segs += '<span class="seg" style="' + (a > 0 ? 'background:' + acc + ';opacity:' + (0.35 + 0.65 * a) : '') + '"></span>'; }
      body.innerHTML = '<div class="qcenter"><div class="mute">يرسل إلى <b style="color:var(--bone)">' + esc(t.peerName) + '</b></div>' +
        '<div class="qnum" style="color:' + acc + '">' + (known ? '<span class="num">' + Math.floor(pct * 100) + '</span><span style="font-size:34px;color:var(--mute)">٪</span>' : '…') + '</div>' +
        '<div class="qbar">' + segs + '</div>' +
        '<div class="mute ellipsis" style="max-width:100%">' + esc(t.fileName || '') + '</div>' +
        '<div style="font-weight:700">' + (t.speed > 0 ? esc(fmtSize(t.speed)) + '/ث' : '') + '</div></div>';
      foot.innerHTML = '<button class="link danger" data-act="cancel">إلغاء</button><span></span>'; return;
    }
    if (t.phase === 'done') {
      body.innerHTML = '<div class="qcenter">' + bolt(OK) + '<h2 style="color:var(--ok)">تم بحمد الله</h2><div class="mute">وصلت ملفاتك إلى ' + esc(t.peerName) + '</div></div>';
      foot.innerHTML = '<span class="mute" style="font-size:12px">يُغلق تلقائياً…</span><button class="link" data-act="close">إغلاق</button>';
      if (!S.closing) { S.closing = true; setTimeout(function () { api.quickClose(); }, 2400); }
      return;
    }
    if (t.phase === 'failed' || t.phase === 'cancelled') {
      body.innerHTML = '<div class="qcenter">' + bolt(t.phase === 'failed' ? DANGER : '#8E929C', true) + '<h2 style="color:' + (t.phase === 'failed' ? 'var(--danger)' : 'var(--mute)') + '">' + (t.phase === 'failed' ? 'ما كمل النقل' : 'تم الإلغاء') + '</h2><div class="mute">' + esc(t.error || '') + '</div>' +
        '<div style="margin-top:16px"><button class="btn small" data-act="again"><span>اختر جهازاً</span></button></div></div>';
      foot.innerHTML = '<span></span><button class="link" data-act="close">إغلاق</button>'; return;
    }
    // اختيار الجهاز
    if (!S.peers.length) {
      body.innerHTML = '<div class="qcenter"><div class="radar"><i></i><i></i><i></i><span class="mark"><svg viewBox="0 0 56 96"><path d="' + BOLT + '"/></svg></span></div>' +
        '<h2>نبحث عن أجهزة…</h2><div class="mute" style="max-width:300px">افتح برق على الجوال واضغط أيقونة الحاسوب، أو شغّل برق على الحاسوب الآخر.</div></div>';
    } else {
      body.innerHTML = '<div class="mute" style="font-weight:700;margin-bottom:8px">اختر الجهاز لبدء الإرسال</div><div class="qlist">' + S.peers.map(function (p) {
        var col = p.platform === 'android' ? OK : ARC;
        return '<button class="peer slash bordered" data-act="send" data-id="' + esc(p.id) + '"><span class="mono">' + esc(p.name.trim().charAt(0).toUpperCase() || '؟') + '</span>' +
          '<span class="meta"><div class="pname ellipsis">' + esc(p.name) + '</div><span class="pill" style="color:' + col + '">' + plat(p.platform) + '</span></span></button>';
      }).join('') + '</div>';
    }
    foot.innerHTML = '<button class="link" data-act="manual">اتصال بكود أو عنوان</button><button class="link mute" data-act="close">إغلاق</button>';
  }

  var actions = {
    close: function () { api.quickClose(); },
    cancel: function () { api.cancel(); },
    again: function () { api.dismissTransfer(); },
    send: function (el) { api.quickSend({ peerId: el.dataset.id }).then(function (r) { if (r && r.error) toast(r.error); }); },
    manual: function () {
      var v = window.prompt ? null : null; // لا نستخدم prompt؛ نعرض حقلاً داخلياً
      var body = $('qbody');
      body.innerHTML = '<div class="qcenter" style="gap:12px"><h2>اتصال بكود</h2><div class="mute">اكتب كود الجهاز الآخر أو عنوانه</div>' +
        '<input class="minput" id="qin" maxlength="40" placeholder="XXXX-XXXX" style="margin:0"><div style="display:flex;gap:8px;width:100%"><button class="btn" id="qgo" data-act="manualGo" style="flex:1"><span>اتصال</span></button><button class="btn ghost" data-act="back" style="flex:1"><span>رجوع</span></button></div></div>';
      var i = $('qin'); i.focus(); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') actions.manualGo(); });
    },
    back: function () { render(); },
    manualGo: function () {
      var v = $('qin').value.trim(); if (!v) return;
      var b = $('qgo'); b.firstChild.textContent = 'جارٍ البحث…'; b.disabled = true;
      api.addManual(v).then(function (r) { if (r.error) { b.firstChild.textContent = 'اتصال'; b.disabled = false; toast(r.error); } else { toast('تم الاتصال بـ ' + r.peer.name); render(); } });
    }
  };
  document.addEventListener('click', function (e) { var el = e.target.closest('[data-act]'); if (el && actions[el.dataset.act]) actions[el.dataset.act](el); });

  function loadItems() { return api.quickInfo().then(function (i) { S.items = i.items; S.total = i.total; renderHead(); }); }
  api.onPeers(function (p) { S.peers = p; if (S.t.phase === 'idle' && !$('qin')) render(); });
  api.onTransfer(function (t) { S.t = t; S.closing = S.closing && t.phase === 'done'; render(); });
  api.onQuickFiles(function () { loadItems().then(function () { api.dismissTransfer(); }); });
  api.getState().then(function (st) { S.peers = st.peers; S.t = st.transfer; return loadItems(); }).then(render);
  api.refresh();
})();
