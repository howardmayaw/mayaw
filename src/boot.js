// 載入進度條。main 一定最後載入，因為它需要前面的圖片和音樂。
(function () {
  var list = /*LIST*/[], total = 0, got = 0, i = 0, busy = 0, main = list.pop();
  list.forEach(function (f) { total += f[1]; }); total += main[1];
  var bar = document.getElementById('bar'), pct = document.getElementById('pct');
  function show() { var p = Math.round(got / total * 100); bar.style.width = p + '%'; pct.textContent = p + '%'; }
  function load(f, next, tries) {
    var s = document.createElement('script'); s.src = './' + f[0]; s.async = true;
    s.onload = function () { got += f[1]; show(); next(); };
    s.onerror = function () { s.remove(); if (tries < 3) setTimeout(function () { load(f, next, tries + 1); }, 800); else pct.textContent = '載入失敗，請重新整理頁面'; };
    document.body.appendChild(s);
  }
  function pump() {
    while (busy < 4 && i < list.length) { busy++; load(list[i++], function () { busy--; pump(); }, 0); }
    if (!busy && i >= list.length) load(main, function () {}, 0);
  }
  show(); pump();
})();
