/* ===== عرض السعر PDF — يُرسم على canvas ثم يُجمع في ملف PDF بدون أي مكتبة خارجية ===== */
(function () {
  var W = 1240, H = 1754, M = 70;               // صفحة A4 بدقة 150dpi تقريباً
  var NAVY = '#0f1c2e', GOLD = '#b98a3e', INK = '#17202d', MUT = '#667085', LINE = '#e4dfd3', SOFT = '#f5f3ee';
  var FONT = "'Tajawal', system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif";

  function loadImg(src) {
    return new Promise(function (res) {
      var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src;
    });
  }

  function newPage(rtl) {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    c.setAttribute('dir', rtl ? 'rtl' : 'ltr');
    var x = c.getContext('2d');
    try { x.direction = rtl ? 'rtl' : 'ltr'; } catch (e) {}
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.textBaseline = 'alphabetic';
    return { c: c, x: x };
  }

  function font(x, size, weight) { x.font = (weight || 400) + ' ' + size + 'px ' + FONT; }

  // يقسم النص إلى أسطر حسب العرض المتاح
  function wrap(x, text, maxW) {
    var words = String(text).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  /* q = {rtl, L(labels), company:{name,nameEn,phone}, no, date, validUntil, customer:{name,phone,city},
          items:[{name, sub, qty, unit, price}], currency, total, unpriced, notes:[...]} */
  function render(q, logo) {
    var rtl = q.rtl, L = q.L, pages = [];
    // إحداثيات أفقية: في العربي نبدأ من اليمين
    function X(fromStart) { return rtl ? W - M - fromStart : M + fromStart; }
    var startAlign = rtl ? 'right' : 'left', endAlign = rtl ? 'left' : 'right';
    var inner = W - 2 * M;
    // أعمدة الجدول (المسافة من بداية السطر)
    var col = { n: 0, name: 60, qtyEnd: inner * 0.62, priceEnd: inner * 0.81, totalEnd: inner - 12 };
    var nameW = inner * 0.50 - col.name;

    var pg, x, y;
    function header(first) {
      pg = newPage(rtl); x = pg.x; pages.push(pg);
      // ترويسة الشركة: الشعار وتحته الاسم والعنوان في جهة البداية، وعنوان المستند في الجهة الأخرى
      if (first) {
        var lw = 260, lh = logo ? Math.round(lw * logo.height / logo.width) : 0;
        if (logo) x.drawImage(logo, rtl ? W - M - lw : M, 40, lw, lh);
        var ty = 40 + lh + 42;
        x.textAlign = startAlign; x.fillStyle = INK;
        font(x, 34, 700); x.fillText(q.company.title, X(0), ty);
        font(x, 26, 400); x.fillStyle = MUT; x.fillText(q.company.address, X(0), ty + 40);
        x.textAlign = endAlign; x.fillStyle = INK;
        font(x, 58, 500); x.fillText(L.title, X(inner), 120);
        font(x, 22, 700); x.fillStyle = GOLD; x.fillText(L.titleSub, X(inner), 158);
        font(x, 25, 500); x.fillStyle = INK;
        x.fillText(L.no + ' ' + q.no, X(inner), 215);
        x.fillText(L.date + ' ' + q.date, X(inner), 255);
        x.fillText(L.valid + ' ' + q.validUntil, X(inner), 295);
        y = Math.max(ty + 58, 310);
        x.fillStyle = GOLD; x.fillRect(M, y, inner, 4);
        y += 32;
      } else {
        var sw = 170, sh = logo ? Math.round(sw * logo.height / logo.width) : 0;
        if (logo) x.drawImage(logo, rtl ? W - M - sw : M, 40, sw, sh);
        x.textAlign = endAlign; font(x, 28, 500); x.fillStyle = INK;
        x.fillText(L.title + ' — ' + q.no, X(inner), 95);
        y = 40 + Math.max(sh, 70) + 20;
        x.fillStyle = GOLD; x.fillRect(M, y, inner, 4);
        y += 36;
      }
    }
    function tableHead() {
      x.fillStyle = NAVY; x.fillRect(M, y, inner, 58);
      x.fillStyle = '#fff'; font(x, 24, 700);
      x.textAlign = startAlign; x.fillText('#', X(col.n + 12), y + 38); x.fillText(L.item, X(col.name), y + 38);
      x.textAlign = endAlign; x.fillText(L.qty, X(col.qtyEnd), y + 38);
      x.fillText(L.unitPrice, X(col.priceEnd), y + 38); x.fillText(L.lineTotal, X(col.totalEnd), y + 38);
      y += 58;
    }

    header(true);
    // بيانات العميل
    x.fillStyle = SOFT; x.fillRect(M, y, inner, 128);
    x.fillStyle = GOLD; x.fillRect(rtl ? W - M - 8 : M, y, 8, 128);
    x.textAlign = startAlign; font(x, 24, 700); x.fillStyle = GOLD; x.fillText(L.to, X(28), y + 36);
    font(x, 30, 800); x.fillStyle = INK; x.fillText(q.customer.name, X(28), y + 76);
    font(x, 24, 500); x.fillStyle = MUT;
    x.fillText(L.phone + ' ' + q.customer.phone + '   ·   ' + L.city + ' ' + q.customer.city, X(28), y + 110);
    y += 150;

    tableHead();
    q.items.forEach(function (it, i) {
      font(x, 25, 700);
      var lines = wrap(x, it.name, nameW);
      var rowH = 24 + lines.length * 33 + (it.sub ? 27 : 0) + 8;
      if (y + rowH > H - 330) { footer(); header(false); tableHead(); }
      if (i % 2) { x.fillStyle = '#faf8f3'; x.fillRect(M, y, inner, rowH); }
      x.fillStyle = INK; x.textAlign = startAlign;
      font(x, 24, 500); x.fillStyle = MUT; x.fillText(String(i + 1), X(col.n + 12), y + 46);
      font(x, 25, 700); x.fillStyle = INK;
      lines.forEach(function (ln, k) { x.fillText(ln, X(col.name), y + 44 + k * 33); });
      if (it.sub) { font(x, 21, 400); x.fillStyle = MUT; x.fillText(it.sub, X(col.name), y + 42 + lines.length * 33); }
      font(x, 25, 500); x.fillStyle = INK; x.textAlign = endAlign;
      x.fillText(it.qty + (it.unit ? ' ' + it.unit : ''), X(col.qtyEnd), y + 46);
      x.fillText(it.price ? q.fmt(it.price) : L.onReq, X(col.priceEnd), y + 46);
      font(x, 25, 700);
      x.fillText(it.price ? q.fmt(it.price * it.qty) : '—', X(col.totalEnd), y + 46);
      y += rowH;
      x.fillStyle = LINE; x.fillRect(M, y - 1, inner, 2);
    });

    // الإجمالي
    font(x, 23, 400);
    var noteLines = 0; q.notes.forEach(function (n) { noteLines += wrap(x, '• ' + n, inner).length; });
    var need = 24 + 80 + (q.unpriced ? 40 : 0) + 40 + 14 + noteLines * 34;
    if (y + need > H - 170) { footer(); header(false); }
    y += 24;
    var bw = inner * 0.46, bx = rtl ? M : W - M - bw;
    x.fillStyle = NAVY; x.fillRect(bx, y, bw, 80);
    x.fillStyle = '#fff'; font(x, 28, 700);
    x.textAlign = 'left'; x.fillText(rtl ? (q.total ? q.fmt(q.total) + ' ' + q.currency : L.onReq) : L.total, bx + 24, y + 52);
    x.textAlign = 'right'; x.fillText(rtl ? L.total : (q.total ? q.fmt(q.total) + ' ' + q.currency : L.onReq), bx + bw - 24, y + 52);
    y += 80;
    if (q.unpriced) {
      font(x, 22, 500); x.fillStyle = MUT; x.textAlign = rtl ? 'left' : 'right';
      x.fillText(L.unpriced(q.unpriced), rtl ? bx : bx + bw, y + 36); y += 40;
    }

    // الملاحظات والشروط
    y += 40;
    x.textAlign = startAlign; font(x, 26, 800); x.fillStyle = INK; x.fillText(L.terms, X(0), y); y += 14;
    font(x, 23, 400); x.fillStyle = MUT;
    q.notes.forEach(function (n) {
      wrap(x, '• ' + n, inner).forEach(function (ln) {
        y += 34;
        if (y > H - 170) { footer(); header(false); font(x, 23, 400); x.fillStyle = MUT; x.textAlign = startAlign; y += 20; }
        x.fillText(ln, X(0), y);
      });
    });
    footer();

    function footer() {
      x.fillStyle = LINE; x.fillRect(M, H - 150, inner, 2);
      x.textAlign = 'center'; font(x, 24, 700); x.fillStyle = NAVY;
      x.fillText(q.company.name + ' — ' + q.company.nameEn, W / 2, H - 100);
      font(x, 22, 500); x.fillStyle = MUT;
      x.fillText(L.contact + ' ' + q.company.phone, W / 2, H - 64);
    }
    // ترقيم الصفحات
    pages.forEach(function (p, i) {
      if (pages.length < 2) return;
      p.x.textAlign = 'center'; font(p.x, 20, 500); p.x.fillStyle = MUT;
      p.x.fillText((i + 1) + ' / ' + pages.length, W / 2, H - 30);
    });
    return pages.map(function (p) { return p.c; });
  }

  // ===== تجميع ملف PDF من صور JPEG =====
  function b64ToBytes(b64) {
    var s = atob(b64), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function strBytes(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }

  function buildPdf(jpegs) {
    var chunks = [], len = 0, offsets = [];
    function push(x) { var b = typeof x === 'string' ? strBytes(x) : x; chunks.push(b); len += b.length; }
    function obj(n, body) { offsets[n] = len; push(n + ' 0 obj\n'); body(); push('\nendobj\n'); }
    var n = jpegs.length, pw = 595.28, ph = 841.89;
    // 1 catalog, 2 pages, ثم لكل صفحة: page, content, image
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, function () { push('<< /Type /Catalog /Pages 2 0 R >>'); });
    var kids = []; for (var i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(2, function () { push('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>'); });
    jpegs.forEach(function (j, i) {
      var p = 3 + i * 3, c = p + 1, im = p + 2;
      obj(p, function () {
        push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im' + i + ' ' + im + ' 0 R >> >> /Contents ' + c + ' 0 R >>');
      });
      var cs = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im' + i + ' Do Q';
      obj(c, function () { push('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream'); });
      obj(im, function () {
        push('<< /Type /XObject /Subtype /Image /Width ' + j.w + ' /Height ' + j.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + j.bytes.length + ' >>\nstream\n');
        push(j.bytes); push('\nendstream');
      });
    });
    var total = 3 + n * 3, xref = len;
    var xr = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (var k = 1; k < total; k++) xr += ('0000000000' + offsets[k]).slice(-10) + ' 00000 n \n';
    push(xr + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    var out = new Uint8Array(len), pos = 0;
    chunks.forEach(function (b) { out.set(b, pos); pos += b.length; });
    return out;
  }

  window.LMQuote = {
    make: function (q) {
      var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
      return ready.then(function () { return loadImg('icons/logo-wordmark.png'); }).then(function (logo) {
        var canvases = render(q, logo);
        return buildPdf(canvases.map(function (c) {
          return { w: c.width, h: c.height, bytes: b64ToBytes(c.toDataURL('image/jpeg', 0.9).split(',')[1]) };
        }));
      });
    },
    toBase64: function (bytes) {
      var s = '', step = 0x8000;
      for (var i = 0; i < bytes.length; i += step) s += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
      return btoa(s);
    }
  };
})();
