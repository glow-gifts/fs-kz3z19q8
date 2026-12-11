/* ファスティング 古い配信（クロードコード_〜）をまとめて消す（エルメの画面で動く）
   - 「購読中（いま配信が進んでいる）」のお客様が1人でもいる配信は、絶対に消さない（自動で飛ばす）
   - 消した配信と同じ名前のタグ（ファスティング配信開始フォルダ）も一緒に消す */
(function () {
  var OLD_PREFIX = 'クロードコード_';
  var FOLDER = 'ファスティング配信開始';
  if (document.getElementById('fsx-panel')) return;
  if (['step.lme.jp', 's.lmes.jp'].indexOf(location.host) < 0) {
    alert('エルメにログインして「ステップ配信」を開いた画面で、このボタンを押してください。');
    return;
  }
  var tokenEl = document.querySelector('meta[name=csrf-token]');
  if (!tokenEl) { alert('エルメの「ステップ配信」の画面を開いてから、もう一度押してください。'); return; }
  var TK = tokenEl.content;
  var HF = { 'X-CSRF-TOKEN': TK, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' };
  var accountName = '';
  var accEl = document.querySelector('.h__dropdown-title-bot-name, .h__qr-account-name');
  if (accEl) accountName = accEl.textContent.trim();

  // ---------- 画面 ----------
  var css = '#fsx-panel{position:fixed;inset:0;z-index:2147483647;background:rgba(40,30,40,.55);display:flex;align-items:center;justify-content:center;font-family:"Hiragino Sans","Noto Sans JP",sans-serif}' +
    '#fsx-box{background:#fff;border-radius:18px;width:min(580px,94vw);padding:26px 24px;box-shadow:0 20px 60px rgba(0,0,0,.25);color:#3a2e35;max-height:92vh;overflow:auto}' +
    '#fsx-box h2{margin:0 0 6px;font-size:20px}#fsx-box p{margin:8px 0;font-size:14px;line-height:1.7}' +
    '#fsx-box .acc{background:#fff4f7;border-radius:10px;padding:10px 12px;font-size:14px;margin:12px 0;word-break:break-all}' +
    '#fsx-box .warn{background:#fdecea;border:2px solid #d9534f;border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.7;color:#8a1f1a;margin:12px 0}' +
    '#fsx-box table{width:100%;border-collapse:collapse;font-size:13px;margin:8px 0}#fsx-box td,#fsx-box th{border-bottom:1px solid #f1dde5;padding:6px 4px;text-align:left}' +
    '#fsx-box .keep{color:#c0392b;font-weight:700}#fsx-box .del{color:#2e9b6a;font-weight:700}' +
    '#fsx-box label{display:flex;gap:8px;align-items:flex-start;font-size:14px;font-weight:700;margin:12px 0;cursor:pointer}#fsx-box label input{margin-top:4px;transform:scale(1.3)}' +
    '#fsx-box button{border:0;border-radius:999px;padding:12px 22px;font-size:15px;font-weight:700;cursor:pointer}' +
    '#fsx-go{background:#d9534f;color:#fff}#fsx-go:disabled{opacity:.4;cursor:default}#fsx-x{background:#eee;color:#555;margin-left:8px}' +
    '#fsx-log{font-size:13px;color:#6b5a63;min-height:20px;white-space:pre-wrap}#fsx-err{color:#c0392b;font-size:13px;white-space:pre-wrap}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var panel = document.createElement('div'); panel.id = 'fsx-panel';
  panel.innerHTML = '<div id="fsx-box"><h2>古いファスティング配信をまとめて消します</h2>' +
    '<p>前の版の「<b>' + OLD_PREFIX + '</b>」で始まるステップ配信と、同じ名前のタグを消します。<br>新しい版（クロードコード2_）は消しません。</p>' +
    '<div class="acc">対象のアカウント：<b id="fsx-acc"></b></div>' +
    '<div class="warn">⚠️ <b>今この古い配信でファスティング中のお客様がいる人は、消さないでください。</b><br>消すと、そのお客様への配信が<b>途中で止まって</b>、続きが届かなくなります。<br>（配信中のお客様がいる配信は、このボタンでも自動で残します。でも、念のため必ず確認してね）</div>' +
    '<div id="fsx-list"><p>配信を調べています…</p></div>' +
    '<label><input type="checkbox" id="fsx-ok" disabled>古い配信（' + OLD_PREFIX + '）で、今ファスティング中のお客様はいません。消してOKです。</label>' +
    '<div id="fsx-log"></div><div id="fsx-err"></div>' +
    '<div style="margin-top:14px"><button id="fsx-go" disabled>古い配信を消す</button><button id="fsx-x">閉じる</button></div></div>';
  document.body.appendChild(panel);
  document.getElementById('fsx-acc').textContent = accountName || '（アカウント名を読み取れませんでした。右上のアカウントを確認してね）';
  var listEl = document.getElementById('fsx-list'), okBox = document.getElementById('fsx-ok');
  var log = document.getElementById('fsx-log'), errEl = document.getElementById('fsx-err');
  var go = document.getElementById('fsx-go'), closeBtn = document.getElementById('fsx-x');
  var running = false;
  closeBtn.onclick = function () {
    if (running && !window.confirm('消している途中です。本当に閉じますか？')) return;
    panel.remove(); st.remove();
  };

  // ---------- エルメとのやりとり ----------
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function form(o) {
    var b = new URLSearchParams();
    Object.keys(o).forEach(function (k) { [].concat(o[k]).forEach(function (v) { b.append(k, v); }); });
    b.append('_token', TK);
    return b;
  }
  async function post(u, o) {
    var r = await fetch(u, { method: 'POST', headers: HF, body: form(o) });
    return r.json();
  }
  async function get(u) {
    var r = await fetch(u, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
    return r.json();
  }
  // 全フォルダのステップ配信（購読中の人数つき）
  async function allScenarios() {
    var out = [], seen = {};
    async function load(fid) {
      var page = 1, last = 1, folders = [];
      do {
        var j = await post('/ajax/get-list-scenario', { folder_id: fid, per_page: 100, page: page });
        if (!j || !j.status || !j.scenarios) throw new Error('ステップ配信の一覧を読めませんでした');
        (j.scenarios.data || []).forEach(function (s) { if (!seen[s.id]) { seen[s.id] = 1; out.push(s); } });
        last = j.scenarios.last_page || 1; page++;
        folders = j.list_folder || [];
      } while (page <= last);
      return folders;
    }
    var folders = await load(0);
    for (var i = 0; i < folders.length; i++) if (folders[i] && folders[i].id) await load(folders[i].id);
    return out;
  }
  function reading(s) { return Number(s.count_follow || s.scenario_lineusers_reading_count || 0); }
  async function oldOnes() {
    var all = await allScenarios();
    return all.filter(function (s) { return String(s.name).indexOf(OLD_PREFIX) === 0; })
      .sort(function (a, b) { return a.id - b.id; });
  }
  async function tagFolderTags() {
    var c = await get('/ajax/v2/tag/category');
    var f = (c.data.categories || []).filter(function (x) { return x.name === FOLDER; })[0];
    if (!f) return [];
    var out = [], page = 1, last = 1;
    do {
      var j = await get('/ajax/v2/tag?category_id=' + f.id + '&page=' + page + '&limit=100');
      out = out.concat(j.data.data || []);
      last = j.data.last_page || 1; page++;
    } while (page <= last);
    return out;
  }

  var targets = [];
  function render(list) {
    var del = list.filter(function (s) { return reading(s) === 0; });
    var keep = list.filter(function (s) { return reading(s) > 0; });
    if (!list.length) {
      listEl.innerHTML = '<p>「' + OLD_PREFIX + '」で始まる古い配信は、このアカウントにはありません 👌<br>消すものはないので、このまま閉じてOKです。</p>';
      return [];
    }
    var h = '<table><tr><th>ステップ配信</th><th>配信中のお客様</th><th></th></tr>';
    list.forEach(function (s) {
      var n = reading(s);
      h += '<tr><td>' + s.name.replace(/</g, '&lt;') + '</td><td>' + n + '人</td><td class="' + (n ? 'keep">残します（配信中）' : 'del">消します') + '</td></tr>';
    });
    h += '</table>';
    if (keep.length) h += '<p class="keep">「残します」の ' + keep.length + ' 本は、配信中のお客様がいるので消しません。お客様の配信が終わってから、もう一度このボタンを押せば消せます。</p>';
    if (!del.length) h += '<p>今すぐ消せる配信はありません。</p>';
    listEl.innerHTML = h;
    return del;
  }

  (async function init() {
    try {
      targets = render(await oldOnes());
      if (targets.length) { okBox.disabled = false; }
    } catch (e) {
      errEl.textContent = '調べられませんでした：' + (e && e.message ? e.message : e) + '\nエルメの「ステップ配信」の画面で、もう一度押してください。';
    }
  })();
  okBox.onchange = function () { go.disabled = !okBox.checked || !targets.length; };

  go.onclick = async function () {
    if (!window.confirm('古い配信 ' + targets.length + ' 本と、同じ名前のタグを消します。\n消したものは元に戻せません。本当に消しますか？')) return;
    go.disabled = true; okBox.disabled = true; running = true; errEl.textContent = '';
    try {
      // 消す直前にもう一度、配信中のお客様がいないか確かめる
      log.textContent = 'もう一度、配信中のお客様がいないか確かめています…';
      var fresh = await oldOnes(), byId = {};
      fresh.forEach(function (s) { byId[s.id] = s; });
      var removed = [], skipped = [];
      for (var i = 0; i < targets.length; i++) {
        var s = byId[targets[i].id];
        if (!s) continue;
        if (reading(s) > 0) { skipped.push(s.name); continue; }
        log.textContent = '（' + (i + 1) + '/' + targets.length + '）「' + s.name + '」を消しています…';
        var r = await fetch('/basic/scenario/' + s.id, { method: 'POST', headers: HF, body: form({ _method: 'DELETE' }) });
        if (!r.ok) throw new Error('「' + s.name + '」を消せませんでした（' + r.status + '）');
        removed.push(s.name);
        await sleep(150);
      }
      // 同じ名前のタグも消す
      var tags = await tagFolderTags();
      var ids = tags.filter(function (t) { return removed.indexOf(t.name) >= 0; }).map(function (t) { return t.id; });
      if (ids.length) {
        log.textContent = 'タグを ' + ids.length + ' 個消しています…';
        var tr = await fetch('/ajax/v2/tag', { method: 'DELETE', headers: HF, body: form({ 'ids[]': ids }) });
        if (!tr.ok) throw new Error('タグを消せませんでした（' + tr.status + '）。「タグ管理」の「' + FOLDER + '」から手で消してください。');
      }
      // 確かめる
      var after = await oldOnes();
      var left = after.filter(function (s) { return removed.indexOf(s.name) >= 0; });
      if (left.length) throw new Error('消えていない配信があります：' + left.map(function (s) { return s.name; }).join('、'));
      log.textContent = '完了しました 🧹\n消した配信：' + removed.length + ' 本／消したタグ：' + ids.length + ' 個' +
        (skipped.length ? '\n配信中のお客様がいたので残した配信：' + skipped.join('、') : '');
      closeBtn.textContent = '閉じて一覧を見る';
      closeBtn.onclick = function () { location.href = '/basic/scenario'; };
    } catch (e) {
      errEl.textContent = '止まってしまいました：' + (e && e.message ? e.message : e) + '\n\nもう一度ボタンを押すと、残っている分だけ消します。';
      log.textContent = '';
    }
    running = false;
  };
})();
