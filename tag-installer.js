/* ファスティング ステップ配信 → タグ かんたん設定（エルメの画面で動く）
   「クロードコード_」で始まるステップ配信それぞれに、同じ名前のタグを作り、
   「タグがついたら、そのステップ配信を開始」のアクションを入れる。
   → 1:1チャットでお客様にタグをつけるだけで、その配信がはじまる */
(function () {
  if (document.getElementById('fsx-panel')) return;
  if (['step.lme.jp', 's.lmes.jp'].indexOf(location.host) < 0) {
    alert('エルメにログインした画面で、このボタンを押してください。');
    return;
  }
  var tokenEl = document.querySelector('meta[name=csrf-token]');
  if (!tokenEl) {
    alert('エルメの画面（ステップ配信やタグ管理など）を開いてから、もう一度押してください。');
    return;
  }
  var TK = tokenEl.content;
  var H = { 'X-CSRF-TOKEN': TK, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' };
  var PREFIX = 'クロードコード_';
  var FOLDER = 'ファスティング配信開始';
  var accountName = '';
  var accEl = document.querySelector('.h__dropdown-title-bot-name, .h__qr-account-name');
  if (accEl) accountName = accEl.textContent.trim();

  // ---------- 画面 ----------
  var css = '#fsx-panel{position:fixed;inset:0;z-index:2147483647;background:rgba(40,30,40,.55);display:flex;align-items:center;justify-content:center;font-family:"Hiragino Sans","Noto Sans JP",sans-serif}' +
    '#fsx-box{background:#fff;border-radius:18px;width:min(540px,92vw);padding:28px 26px;box-shadow:0 20px 60px rgba(0,0,0,.25);color:#3a2e35}' +
    '#fsx-box h2{margin:0 0 6px;font-size:20px}#fsx-box p{margin:8px 0;font-size:14px;line-height:1.7}' +
    '#fsx-box .acc{background:#fff4f7;border-radius:10px;padding:10px 12px;font-size:14px;margin:12px 0;word-break:break-all}' +
    '#fsx-box button{border:0;border-radius:999px;padding:12px 22px;font-size:15px;font-weight:700;cursor:pointer}' +
    '#fsx-go{background:#e75a87;color:#fff}#fsx-go:disabled{opacity:.5;cursor:default}#fsx-x{background:#eee;color:#555;margin-left:8px}' +
    '#fsx-bar{height:12px;background:#f3e6ec;border-radius:99px;overflow:hidden;margin:14px 0 6px}#fsx-bar i{display:block;height:100%;width:0;background:#e75a87;transition:width .2s}' +
    '#fsx-log{font-size:13px;color:#6b5a63;min-height:20px;white-space:pre-wrap}#fsx-err{color:#c0392b;font-size:13px;white-space:pre-wrap}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var panel = document.createElement('div'); panel.id = 'fsx-panel';
  panel.innerHTML = '<div id="fsx-box"><h2>ステップ配信をタグで始められるようにします</h2>' +
    '<p>「' + PREFIX + '」で始まるステップ配信それぞれに、同じ名前のタグを作ります。<br>このあとは、<b>1:1チャットでお客様にタグをつけるだけ</b>で、その配信がはじまります。</p>' +
    '<div class="acc">登録先：<b id="fsx-acc"></b><br>タグのフォルダ：' + FOLDER + '</div>' +
    '<div id="fsx-bar"><i></i></div><div id="fsx-log">「設定をはじめる」を押してください（1分くらいで終わります）</div><div id="fsx-err"></div>' +
    '<div style="margin-top:16px"><button id="fsx-go">設定をはじめる</button><button id="fsx-x">閉じる</button></div></div>';
  document.body.appendChild(panel);
  document.getElementById('fsx-acc').textContent = accountName || '（アカウント名を読み取れませんでした。右上のアカウントを確認してね）';
  var bar = panel.querySelector('#fsx-bar i'), log = document.getElementById('fsx-log'), errEl = document.getElementById('fsx-err');
  var go = document.getElementById('fsx-go'), closeBtn = document.getElementById('fsx-x');
  var running = false;
  closeBtn.onclick = function () {
    if (running && !window.confirm('設定の途中です。本当に閉じますか？')) return;
    panel.remove(); st.remove();
  };

  // ---------- エルメとのやりとり ----------
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function body(o) {
    var b = new URLSearchParams();
    Object.keys(o).forEach(function (k) { b.append(k, o[k]); });
    b.append('_token', TK);
    return b;
  }
  async function post(u, o) {
    var r = await fetch(u, { method: 'POST', headers: H, body: body(o) });
    return r.json();
  }
  async function get(u) {
    var r = await fetch(u, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
    return r.json();
  }
  async function scenarios() {
    var all = [], seen = {};
    async function load(gid) {
      var r = await post('/ajax/get-data-for-step-action', { group_id: gid });
      if (r.status === 0) throw new Error('ステップ配信の一覧を読めませんでした');
      (r.items || []).forEach(function (i) { if (!seen[i.id]) { seen[i.id] = 1; all.push(i); } });
      return r.groups || [];
    }
    var groups = await load('');
    for (var g = 0; g < groups.length; g++) await load(groups[g].id);
    return all.filter(function (i) { return String(i.name).indexOf(PREFIX) === 0; })
      .sort(function (a, b) { return a.id - b.id; });
  }
  async function folderId() {
    var c = await get('/ajax/v2/tag/category');
    var f = (c.data.categories || []).filter(function (x) { return x.name === FOLDER; })[0];
    if (f) return f.id;
    await post('/ajax/v2/tag/category/create', { name: FOLDER });
    c = await get('/ajax/v2/tag/category');
    f = (c.data.categories || []).filter(function (x) { return x.name === FOLDER; })[0];
    if (!f) throw new Error('タグのフォルダを作れませんでした');
    return f.id;
  }
  async function tagsIn(cat) {
    var out = [], page = 1, last = 1;
    do {
      var j = await get('/ajax/v2/tag?category_id=' + cat + '&page=' + page + '&limit=100');
      out = out.concat(j.data.data || []);
      last = j.data.last_page || 1; page++;
    } while (page <= last);
    return out;
  }
  function startsScenario(tag, sid) {
    var d = tag.action && tag.action.details || [];
    return d.some(function (x) {
      if (x.type !== 'scenario') return false;
      try { var v = JSON.parse(x.data); return Number(v.id) === Number(sid) && String(v.action) === '2'; } catch (e) { return false; }
    });
  }
  async function setAction(tag, sc, cat) {
    var det = [{ type: 'scenario', has_filters: 0, data: { action: '2', id: sc.id, start_day: 0, scenario_name: sc.name, selected_group_id: 0, is_expand_group: false, filters: { and: [], or: [] } } }];
    var a = await post('/ajax/action/save', { action_detail: JSON.stringify(det), type: 'add_tag', id: '' });
    if (!a.success || !a.action_id) throw new Error('「' + sc.name + '」のアクションを作れませんでした：' + (a.message || ''));
    var s = await post('/ajax/save-tag', { action: 'edit_tag', tag_id: tag.id, tag_name: tag.name, action_id: a.action_id, limit_action_id: '', action_mode: 0, category_id: cat, is_limit: 0, limit: 0, limit_action_mode: 0 });
    if (!s.status) throw new Error('「' + sc.name + '」のタグを保存できませんでした：' + (s.msg || ''));
  }

  go.onclick = async function () {
    go.disabled = true; running = true; errEl.textContent = '';
    try {
      log.textContent = 'ステップ配信を探しています…';
      var list = await scenarios();
      if (!list.length) {
        throw new Error('「' + PREFIX + '」で始まるステップ配信が見つかりませんでした。\n先に「エルメに配信登録」ボタンで、ステップ配信を入れてから押してね。\n（右上のアカウントが、配信を入れたアカウントになっているかも確認してね）');
      }
      log.textContent = 'タグのフォルダを用意しています…';
      var cat = await folderId();
      var have = await tagsIn(cat);
      var byName = {};
      have.forEach(function (t) { byName[t.name] = t; });
      var need = list.filter(function (sc) { return !byName[sc.name]; });
      if (need.length) {
        log.textContent = 'タグを ' + need.length + ' 個作っています…';
        for (var i = 0; i < need.length; i += 20) {
          var chunk = need.slice(i, i + 20), b = new URLSearchParams();
          chunk.forEach(function (sc, k) { b.append('tags[' + k + '][name]', sc.name); });
          b.append('category_id', cat); b.append('_token', TK);
          var c = await fetch('/ajax/v2/tag/create-multiple', { method: 'POST', headers: H, body: b }).then(function (r) { return r.json(); });
          if (c.message !== 'success') throw new Error('タグを作れませんでした：' + (c.message || ''));
        }
        have = await tagsIn(cat);
        byName = {};
        have.forEach(function (t) { byName[t.name] = t; });
      }
      var done = 0, made = 0;
      for (var n = 0; n < list.length; n++) {
        var sc = list[n], tag = byName[sc.name];
        if (!tag) throw new Error('「' + sc.name + '」のタグが見つかりませんでした');
        if (!startsScenario(tag, sc.id)) { await setAction(tag, sc, cat); made++; await sleep(80); }
        done++;
        bar.style.width = Math.round(done / list.length * 100) + '%';
        log.textContent = '（' + done + '/' + list.length + '）「' + sc.name + '」';
      }
      // 確かめる
      have = await tagsIn(cat);
      byName = {};
      have.forEach(function (t) { byName[t.name] = t; });
      var bad = list.filter(function (sc) { return !byName[sc.name] || !startsScenario(byName[sc.name], sc.id); });
      if (bad.length) throw new Error('設定できなかったタグがあります：' + bad.map(function (x) { return x.name; }).join('、'));
      bar.style.width = '100%';
      log.textContent = 'ぜんぶ完了しました 🎉\n「タグ管理」の「' + FOLDER + '」フォルダに、タグが ' + list.length + ' 個あります' + (made < list.length ? '（' + (list.length - made) + ' 個は前から設定済み）' : '') + '。\n\n使い方：1:1チャットでお客様を開く → 右の🏷（タグ）→「…」→ お客様のコースのタグにチェック →「内容を保存」。すぐに1日目が届きます。';
      go.style.display = 'none'; closeBtn.textContent = '閉じてタグを見る';
      closeBtn.onclick = function () { location.href = '/basic/tag'; };
    } catch (e) {
      errEl.textContent = '止まってしまいました：' + (e && e.message ? e.message : e) + '\n\nもう一度ボタンを押すと、できていない分だけ続きから設定します（同じタグが2つできることはありません）。';
      log.textContent = '';
      go.disabled = false; go.textContent = 'もう一度ためす';
    }
    running = false;
  };
})();
