/* ファスティング ステップ配信 ワンクリック一括セット（新しい版・エルメの画面で動く）
   1) ステップ配信13本（クロードコード2_〜）を「ファスティング中配信」フォルダにまとめて登録
   2) それぞれに同じ名前のタグを作り「タグがついたらその配信を開始」を設定
   何回押しても、できている分は飛ばして続きからやる（重複しない） */
(function () {
  var BASE = 'https://glow-gifts.github.io/fs-kz3z19q8/';
  var DATA_FILE = 'data2.json';
  var PREFIX = 'クロードコード2_';
  var FOLDER = 'ファスティング配信開始';
  var SC_FOLDER = 'ファスティング中配信'; // ステップ配信をまとめるフォルダ
  if (document.getElementById('fsx-panel')) return;

  if (['step.lme.jp', 's.lmes.jp'].indexOf(location.host) < 0) {
    alert('エルメにログインして「ステップ配信」を開いた画面で、このボタンを押してください。');
    return;
  }
  var FORM = (window.__FS_FORM || '').trim();
  if (!/^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/.test(FORM)) {
    alert('GoogleフォームのURLが入っていません。もう一度、設定ページでボタンを作り直してください。');
    return;
  }
  var tokenEl = document.querySelector('meta[name=csrf-token]');
  var botEl = document.getElementById('botIdCheck');
  if (!tokenEl || !botEl || !botEl.value) {
    alert('エルメの「ステップ配信」の画面を開いてから、もう一度押してください。');
    return;
  }
  var TK = tokenEl.content, BOT = botEl.value;
  var H = { 'X-CSRF-TOKEN': TK, 'X-Requested-With': 'XMLHttpRequest' };
  var HF = Object.assign({}, H, { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' });
  var accountName = '';
  var accEl = document.querySelector('.h__dropdown-title-bot-name, .h__qr-account-name');
  if (accEl) accountName = accEl.textContent.trim();
  var DONE_KEY = 'fs2_done_' + BOT;
  var done = {};
  try { done = JSON.parse(localStorage.getItem(DONE_KEY) || '{}'); } catch (e) {}

  // ---------- 画面 ----------
  var css = '#fsx-panel{position:fixed;inset:0;z-index:2147483647;background:rgba(40,30,40,.55);display:flex;align-items:center;justify-content:center;font-family:"Hiragino Sans","Noto Sans JP",sans-serif}' +
    '#fsx-box{background:#fff;border-radius:18px;width:min(540px,92vw);padding:28px 26px;box-shadow:0 20px 60px rgba(0,0,0,.25);color:#3a2e35;max-height:92vh;overflow:auto}' +
    '#fsx-box h2{margin:0 0 6px;font-size:20px}#fsx-box p{margin:8px 0;font-size:14px;line-height:1.7}' +
    '#fsx-box .acc{background:#fff4f7;border-radius:10px;padding:10px 12px;font-size:14px;margin:12px 0;word-break:break-all}' +
    '#fsx-box button{border:0;border-radius:999px;padding:12px 22px;font-size:15px;font-weight:700;cursor:pointer}' +
    '#fsx-go{background:#e75a87;color:#fff}#fsx-go:disabled{opacity:.5;cursor:default}#fsx-x{background:#eee;color:#555;margin-left:8px}' +
    '#fsx-bar{height:12px;background:#f3e6ec;border-radius:99px;overflow:hidden;margin:14px 0 6px}#fsx-bar i{display:block;height:100%;width:0;background:#e75a87;transition:width .2s}' +
    '#fsx-log{font-size:13px;color:#6b5a63;min-height:20px;white-space:pre-wrap}#fsx-err{color:#c0392b;font-size:13px;white-space:pre-wrap}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var panel = document.createElement('div'); panel.id = 'fsx-panel';
  panel.innerHTML = '<div id="fsx-box"><h2>ファスティング配信をまとめてセットします</h2>' +
    '<p>この下のLINEアカウントに、<b>ステップ配信13本</b>を作って、<b>タグをつけるだけで配信が始まる設定</b>まで一気にやります。<br>終わるまで5〜10分くらいかかるので、この画面は閉じずに待っていてください。</p>' +
    '<div class="acc">登録先：<b id="fsx-acc"></b><br>アンケートURL：<span id="fsx-form"></span><br>タグのフォルダ：' + FOLDER + '</div>' +
    '<p id="fsx-note"></p>' +
    '<div id="fsx-bar"><i></i></div><div id="fsx-log">「セットをはじめる」を押してください</div><div id="fsx-err"></div>' +
    '<div style="margin-top:16px"><button id="fsx-go">セットをはじめる</button><button id="fsx-x">閉じる</button></div></div>';
  document.body.appendChild(panel);
  document.getElementById('fsx-acc').textContent = accountName || '（アカウント名を読み取れませんでした。右上のアカウントを確認してね）';
  document.getElementById('fsx-form').textContent = FORM;
  var nDone = Object.keys(done).length;
  if (nDone) document.getElementById('fsx-note').textContent = 'このアカウントには、もう ' + nDone + ' 本登録済みです。残りとタグの設定だけやります。';
  var bar = panel.querySelector('#fsx-bar i'), log = document.getElementById('fsx-log'), errEl = document.getElementById('fsx-err');
  var go = document.getElementById('fsx-go'), closeBtn = document.getElementById('fsx-x');
  var running = false;
  closeBtn.onclick = function () {
    if (running && !window.confirm('セットの途中です。本当に閉じますか？')) return;
    panel.remove(); st.remove();
  };

  // ---------- エルメとのやりとり ----------
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function form(o) {
    var b = new URLSearchParams();
    Object.keys(o).forEach(function (k) { b.append(k, o[k]); });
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

  // 1) ステップ配信の登録
  // ステップ配信のフォルダ（なければ作る）
  var scFolderId = null;
  async function scenarioFolder() {
    if (scFolderId) return scFolderId;
    function find(list) { return (list || []).filter(function (f) { return f && f.name === SC_FOLDER; })[0]; }
    var j = await post('/ajax/get-list-scenario', { folder_id: 0, per_page: 1, page: 1 });
    var f = find(j && j.list_folder);
    if (!f) {
      var c = await post('/ajax/scenario/create-folder', { folder_name: SC_FOLDER, folder_id: '' });
      f = find(c && c.list_folder);
      if (!f) { j = await post('/ajax/get-list-scenario', { folder_id: 0, per_page: 1, page: 1 }); f = find(j && j.list_folder); }
      if (!f) throw new Error('ステップ配信のフォルダ「' + SC_FOLDER + '」を作れませんでした');
    }
    scFolderId = f.id;
    return scFolderId;
  }
  async function createScenario(name) {
    var fid = await scenarioFolder();
    var r = await post('/basic/scenario/store-scenario/store', { name: name, select_folder_create: String(fid), botIdCurrent: BOT });
    if (!r.success) throw new Error('ステップ配信を作れませんでした：' + JSON.stringify(r).slice(0, 200));
    return r.scenarioId;
  }
  async function listSteps(sid) {
    var j = await fetch('/ajax/get-list-step-message-v3?scenario_id=' + sid + '&filter_manager_id=&page=1&per_page=100', { headers: H }).then(function (r) { return r.json(); });
    return j.step_message.data;
  }
  async function addStep(sid, idx, s) {
    var start = s.time === 'start';
    var t = start ? '0:00' : s.time.replace(/^0/, '');
    var r = await post('/ajax/scenario/save-scenario-step', { filter_manager_id: '', scenario_id: sid, id: '', index: idx, delay_type: start ? 1 : 0, start_day: s.day, start_time: t, start_minute: 0, start_second: 0, name: '' });
    if (!r.success) throw new Error('配信タイミングを作れませんでした：' + JSON.stringify(r).slice(0, 200));
  }
  var IMG = null;
  async function addMsg(gid, m) {
    var fd = new FormData();
    var base = { message_button: {}, message_media: {}, message_stamp: {}, message_location: {}, message_text: { content: '', urls: [], number_action_url_redirect: 1, use_preview_url: 1, is_shorten_url: 1 }, message_introduction: {}, template_group_id: String(gid), template_child_id: '', tmp_name: '', action_type: 'scenario', broadcastId: '', scheduleSendId: '', conversationId: '', content: '', address: '', latitude: '', longitude: '' };
    var data;
    if (m.type === 'text') {
      var text = m.text.split('【Googleフォーム】').join(FORM).split('【グーグルフォーム】').join(FORM);
      data = Object.assign({}, base, { type: 'text', message_text: Object.assign({}, base.message_text, { content: text }) });
      fd.append('data', JSON.stringify(data)); fd.append('file_media', '');
    } else {
      data = Object.assign({}, base, { type: 'media', message_media: { type_media: 'image', file_media: {}, img_path: URL.createObjectURL(IMG), thumbnail_path: '', type_size: 'large', is_setting_image_map: 0, is_original_aspect_ratio: 1, is_setting_img_map_manually: 1, image_map: { template_id: '', img_width: '', img_height: '', img_alt: '', img_map_type: '' }, imageMapItems: [], text_video: '', action_id_video: '' } });
      fd.append('data', JSON.stringify(data)); fd.append('file_media', IMG, IMG.name);
    }
    [['thumbnail_media', ''], ['action_type', 'scenario'], ['templateName', ''], ['folderId', '0'], ['template_group_scenario', ''], ['is_new', '1'], ['is_clone', ''], ['_token', TK]].forEach(function (kv) { fd.append(kv[0], kv[1]); });
    var r = await fetch('/ajax/template-v2/save-template', { method: 'POST', headers: H, body: fd }).then(function (r) { return r.json(); });
    if (!r.success) throw new Error('メッセージを保存できませんでした：' + JSON.stringify(r).slice(0, 200));
  }

  // 2) タグの設定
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
  async function setupTags(expect) {
    var list = await scenarios();
    if (list.length < expect) throw new Error('「' + PREFIX + '」のステップ配信が ' + list.length + ' 本しか見つかりませんでした（' + expect + ' 本あるはず）');
    log.textContent = 'タグのフォルダを用意しています…';
    var cat = await folderId();
    var have = await tagsIn(cat), byName = {};
    have.forEach(function (t) { byName[t.name] = t; });
    var need = list.filter(function (sc) { return !byName[sc.name]; });
    if (need.length) {
      log.textContent = 'タグを ' + need.length + ' 個作っています…';
      for (var i = 0; i < need.length; i += 20) {
        var chunk = need.slice(i, i + 20), b = new URLSearchParams();
        chunk.forEach(function (sc, k) { b.append('tags[' + k + '][name]', sc.name); });
        b.append('category_id', cat); b.append('_token', TK);
        var c = await fetch('/ajax/v2/tag/create-multiple', { method: 'POST', headers: HF, body: b }).then(function (r) { return r.json(); });
        if (c.message !== 'success') throw new Error('タグを作れませんでした：' + (c.message || ''));
      }
      have = await tagsIn(cat); byName = {};
      have.forEach(function (t) { byName[t.name] = t; });
    }
    for (var n = 0; n < list.length; n++) {
      var sc = list[n], tag = byName[sc.name];
      if (!tag) throw new Error('「' + sc.name + '」のタグが見つかりませんでした');
      if (!startsScenario(tag, sc.id)) { await setAction(tag, sc, cat); await sleep(80); }
      bar.style.width = (90 + Math.round((n + 1) / list.length * 10)) + '%';
      log.textContent = 'タグの設定（' + (n + 1) + '/' + list.length + '）「' + sc.name + '」';
    }
    have = await tagsIn(cat); byName = {};
    have.forEach(function (t) { byName[t.name] = t; });
    var bad = list.filter(function (sc) { return !byName[sc.name] || !startsScenario(byName[sc.name], sc.id); });
    if (bad.length) throw new Error('設定できなかったタグがあります：' + bad.map(function (x) { return x.name; }).join('、'));
    return list.length;
  }

  go.onclick = async function () {
    go.disabled = true; running = true; errEl.textContent = '';
    var current = null;
    try {
      log.textContent = '配信文を読み込み中…';
      var DATA = await fetch(BASE + DATA_FILE + '?v=' + Date.now()).then(function (r) { return r.json(); });
      var blob = await fetch(BASE + 'm.jpg').then(function (r) { return r.blob(); });
      IMG = new File([blob], 'magohayasashiiwa.jpg', { type: 'image/jpeg' });
      var total = 0, count = 0, N = DATA.length;
      DATA.forEach(function (sc) { if (!done[sc.name]) sc.steps.forEach(function (s) { total += s.msgs.length; }); });
      for (var i = 0; i < N; i++) {
        var sc = DATA[i];
        if (done[sc.name]) continue;
        log.textContent = '（' + (i + 1) + '/' + N + '）「' + sc.name + '」を作成中…';
        var sid = await createScenario(sc.name);
        current = { name: sc.name, id: sid };
        for (var k = 0; k < sc.steps.length; k++) { await addStep(sid, k, sc.steps[k]); await sleep(80); }
        var list = await listSteps(sid);
        if (list.length !== sc.steps.length) throw new Error('配信タイミングの数が合いません（' + list.length + '/' + sc.steps.length + '）');
        for (var s = 0; s < list.length; s++) {
          var want = sc.steps[s], got = list[s];
          if (Number(got.delay_type) !== (want.time === 'start' ? 1 : 0) || Number(got.start_day) !== want.day) throw new Error('配信タイミングの順番が合いません（' + (s + 1) + '番目）');
          for (var m = 0; m < want.msgs.length; m++) {
            await addMsg(got.id, want.msgs[m]);
            count++; bar.style.width = Math.round(count / total * 90) + '%';
            log.textContent = '（' + (i + 1) + '/' + N + '）「' + sc.name + '」 ' + count + ' / ' + total + ' 通';
            await sleep(80);
          }
        }
        done[sc.name] = sid; current = null;
        try { localStorage.setItem(DONE_KEY, JSON.stringify(done)); } catch (e) {}
      }
      bar.style.width = '90%';
      var nTags = await setupTags(N);
      bar.style.width = '100%';
      log.textContent = 'ぜんぶ完了しました 🎉\n・「ステップ配信」の「' + SC_FOLDER + '」フォルダに「' + PREFIX + '」で始まる配信が ' + N + ' 本\n・「タグ管理」の「' + FOLDER + '」フォルダに、同じ名前のタグが ' + nTags + ' 個\n\n使い方：1:1チャットでお客様を開く → 右の🏷（タグ）→「…」→ お客様のコースのタグにチェック →「内容を保存」。すぐに1日目が届きます。';
      go.style.display = 'none'; closeBtn.textContent = '閉じてタグを見る';
      closeBtn.onclick = function () { location.href = '/basic/tag'; };
    } catch (e) {
      var msg = '止まってしまいました：' + (e && e.message ? e.message : e);
      if (current) msg += '\n\n途中まで作った「' + current.name + '」は、ステップ配信の一覧から削除してください。そのあと、もう一度ボタンを押すと続きから作ります（できあがった分は作り直しません）。';
      else msg += '\n\nもう一度ボタンを押すと、続きから作ります（同じ配信やタグが2つできることはありません）。';
      errEl.textContent = msg; log.textContent = '';
      go.disabled = false; go.textContent = 'もう一度ためす';
    }
    running = false;
  };
})();
