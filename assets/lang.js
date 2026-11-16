/* Đèn Trôi web: one page, two languages. Elements carry lang="vi" or lang="en"; the CSS hides the one that does
   not match <html lang>. Choice: #vi / #en in the URL, else the last choice (this browser only), else the device
   language. Nothing is sent anywhere. */
(function () {
  var btns = document.querySelectorAll('.lang button');
  function set(l, keep) {
    document.documentElement.lang = l;
    btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.l === l)); });
    var t = document.querySelector('meta[name="title-' + l + '"]');
    if (t) document.title = t.content;
    if (keep) { try { localStorage.setItem('dt-lang', l); } catch (e) {} try { history.replaceState(null, '', '#' + l); } catch (e) {} }
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { set(b.dataset.l, true); }); });
  var hash = (location.hash || '').slice(1), saved = null;
  try { saved = localStorage.getItem('dt-lang'); } catch (e) {}
  var dev = (navigator.language || 'vi').toLowerCase().indexOf('vi') === 0 ? 'vi' : 'en';
  var want = hash === 'vi' || hash === 'en' ? hash : (saved === 'vi' || saved === 'en' ? saved : dev);
  set(want, false);
  // links to the other pages keep the language
  document.querySelectorAll('a[href$=".html"]').forEach(function (a) {
    a.addEventListener('click', function () { a.href = a.getAttribute('href').split('#')[0] + '#' + document.documentElement.lang; });
  });
})();
