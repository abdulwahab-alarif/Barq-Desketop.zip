'use strict';
/**
 * رمز QR بهوية برق: بطاقة بزاويتين مقصوصتين قطرياً، وحدات مستديرة بحبر برق، أعين (finder) بقص قطري،
 * وشعار الصاعقة في المنتصف. مستوى التصحيح H (30%) يسمح بتغطية الشعار دون أن يفقد الرمز قابلية المسح.
 */
window.BarqQR = (function () {
  var INK = '#0C0D10', BONE = '#F2EFE6', VOLT = '#FFC21A';

  function slashPoly(x, y, w, h, c) {
    return [[x + c, y], [x + w, y], [x + w, y + h - c], [x + w - c, y + h], [x, y + h], [x, y + c]]
      .map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' ');
  }

  /** يرجع SVG كنص. text: المحتوى، size: بالبكسل. */
  function render(text, size, opts) {
    opts = opts || {};
    var qr = qrcode(0, 'H');
    qr.addData(text);
    qr.make();
    var n = qr.getModuleCount();
    var quiet = opts.quiet || 4;         // هامش هادئ (وحدات)
    var total = n + quiet * 2;
    var logo = opts.noLogo ? 0 : Math.round(n * (opts.logo || 0.2));      // مساحة الشعار (وحدات)
    if (logo % 2 === 0) logo += 1;
    var mid = (n - 1) / 2, half = (logo - 1) / 2;
    function inEye(r, c) {
      return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    }
    function inLogo(r, c) { if (!logo) return false; return Math.abs(r - mid) <= half + 0.5 && Math.abs(c - mid) <= half + 0.5; }

    var o = [];
    o.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" width="' + size + '" height="' + size + '" shape-rendering="geometricPrecision">');
    // البطاقة
    o.push('<polygon points="' + slashPoly(0, 0, total, total, 3.2) + '" fill="' + BONE + '"/>');
    var g = quiet;
    // الوحدات (مربعات مستديرة)
    var d = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!qr.isDark(r, c) || inEye(r, c) || inLogo(r, c)) continue;
        var x = c + g + 0.06, y = r + g + 0.06, s = 0.88, rr = 0.3;
        d.push('M' + (x + rr) + ' ' + y + 'h' + (s - 2 * rr) + 'a' + rr + ' ' + rr + ' 0 0 1 ' + rr + ' ' + rr + 'v' + (s - 2 * rr) + 'a' + rr + ' ' + rr + ' 0 0 1 -' + rr + ' ' + rr + 'h-' + (s - 2 * rr) + 'a' + rr + ' ' + rr + ' 0 0 1 -' + rr + ' -' + rr + 'v-' + (s - 2 * rr) + 'a' + rr + ' ' + rr + ' 0 0 1 ' + rr + ' -' + rr + 'z');
      }
    }
    o.push('<path d="' + d.join('') + '" fill="' + INK + '"/>');
    // الأعين: إطار 7×7 مقصوص + قلب 3×3 مقصوص (نفس نسب العين القياسية 1:1:3:1:1)
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
      var x = p[1] + g, y = p[0] + g;
      o.push('<polygon points="' + slashPoly(x, y, 7, 7, opts.cut == null ? 0.9 : opts.cut) + '" fill="' + INK + '"/>');
      o.push('<polygon points="' + slashPoly(x + 1, y + 1, 5, 5, opts.cut == null ? 0.55 : opts.cut * 0.6) + '" fill="' + BONE + '"/>');
      o.push('<polygon points="' + slashPoly(x + 2, y + 2, 3, 3, opts.cut == null ? 0.35 : opts.cut * 0.4) + '" fill="' + INK + '"/>');
    });
    // شعار برق في المنتصف
    if (!logo) { o.push('</svg>'); return o.join(''); }
    var lc = g + n / 2, ls = logo + 0.6, lx = lc - ls / 2;
    o.push('<polygon points="' + slashPoly(lx, lx, ls, ls, ls * 0.26) + '" fill="' + BONE + '"/>');
    var tile = ls - 1.0, tx = lc - tile / 2;
    o.push('<polygon points="' + slashPoly(tx, tx, tile, tile, tile * 0.26) + '" fill="' + VOLT + '"/>');
    var bh = tile * 0.62, sc = bh / 96, bx = lc - 28 * sc, by = lc - 48 * sc;
    var pts = [[36, 0], [0, 54], [24, 54], [18, 96], [56, 38], [32, 38]].map(function (p) { return (bx + p[0] * sc).toFixed(2) + ',' + (by + p[1] * sc).toFixed(2); }).join(' ');
    o.push('<polygon points="' + pts + '" fill="' + INK + '"/>');
    o.push('</svg>');
    return o.join('');
  }
  return { render: render };
})();
