(function () {
  'use strict';

  var page = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  var FD = page.FontDecrypt;
  if (!FD || typeof FD.cxDecode !== 'function') return;

  var state = page.__CX_FONT_DECRYPT__ || (page.__CX_FONT_DECRYPT__ = { ok: 0, failed: 0, mapped: 0 });
  var watched = new WeakSet();
  var scheduled = new WeakMap();
  var retries = new WeakMap();
  var failed = new WeakSet();

  function hasCipherStyle(doc) {
    var styles;
    try {
      styles = doc.querySelectorAll('style');
    } catch (e) {
      return false;
    }
    for (var i = 0; i < styles.length; i++) {
      var text = styles[i].textContent || '';
      if (text.indexOf('font-cxsecret') !== -1) return true;
      if (text.indexOf('@font-face') !== -1 && text.indexOf('base64,') !== -1) return true;
    }
    return false;
  }

  function hasCipher(doc) {
    try {
      return !!(doc && doc.querySelector && doc.querySelector('.font-cxsecret') && hasCipherStyle(doc));
    } catch (e) {
      return false;
    }
  }

  function log(message) {
    try { console.info('[学习通字体解密] ' + message); } catch (e) {}
  }

  function scheduleRetry(doc) {
    var st = retries.get(doc) || { count: 0, timer: null };
    st.count += 1;
    retries.set(doc, st);
    if (st.count > 20) {
      failed.add(doc);
      state.failed += 1;
      log('还原失败，保留原页面');
      return;
    }
    var delay = Math.min(5000, 400 * st.count);
    st.timer = setTimeout(function () {
      st.timer = null;
      scan(doc, 0);
    }, delay);
  }

  function decode(doc) {
    if (!hasCipher(doc) || failed.has(doc)) return;
    var st = retries.get(doc);
    if (st && st.timer) return;
    var res = null;
    try {
      res = FD.cxDecode(doc);
    } catch (e) {}
    try { delete doc.__ppCipherCharMap; } catch (e) {}
    if (res && res.ok) {
      state.ok += 1;
      state.mapped += res.mapped || 0;
      retries.delete(doc);
      log('已还原 ' + (res.mapped || 0) + ' 个密文字符');
      return;
    }
    scheduleRetry(doc);
  }

  function schedule(doc) {
    if (!doc || scheduled.has(doc) || doc.readyState === 'loading') return;
    var timer = setTimeout(function () {
      scheduled.delete(doc);
      scan(doc, 0);
    }, 120);
    scheduled.set(doc, timer);
  }

  function watch(doc) {
    if (!doc || watched.has(doc)) return;
    watched.add(doc);
    try {
      var observer = new MutationObserver(function () { schedule(doc); });
      observer.observe(doc.documentElement || doc, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
    try {
      doc.addEventListener('load', function () { schedule(doc); }, true);
    } catch (e) {}
  }

  function scan(doc, depth) {
    if (!doc || depth > 6) return;
    watch(doc);
    decode(doc);
    var frames;
    try {
      frames = doc.querySelectorAll('iframe, frame');
    } catch (e) {
      return;
    }
    for (var i = 0; i < frames.length; i++) {
      var sub = null;
      try {
        sub = frames[i].contentDocument;
      } catch (e) {}
      if (sub) scan(sub, depth + 1);
    }
  }

  function start() {
    watch(document);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { scan(document, 0); }, { once: true });
    } else {
      scan(document, 0);
    }
  }

  start();
})();
