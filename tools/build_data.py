# -*- coding: utf-8 -*-
"""ステップ配信テキスト（SSD）→ エルメ登録用 data JSON を作る
使い方: python3 tools/build_data.py <出力json> [--prefix クロードコード2_] [--links links.json]
- ■見出しごとに1日（1つ目は開始直後、2つ目以降は毎朝7:00）
- 「■ 朝｜n通目」「■ 昼｜…」「■ 夜｜…」は同じ日の 開始直後 / 12:00 / 20:00 にまとめ、n通目ごとに別メッセージ
- 「※【…画像…送信】」→ 画像メッセージ（前後でテキストを分ける）
- 「※【PDF◯…送信】」→ その位置に冊子のURL（直前の空行は詰める）
- 送信指示のない「冊子はこちらです👇」には、旧 data.json の同じ日のURLを順に入れる（01/05/09用）
- それ以外の「※【」行は配信担当者向けなので消す
"""
import json, re, sys, pathlib, argparse, unicodedata
NFC = lambda x: unicodedata.normalize('NFC', x)
SRC = pathlib.Path('/Volumes/SSD-PHPU3A/クラウドコード真里亜/ファスティングLINE配信_右腕さん用')
HERE = pathlib.Path(__file__).resolve().parent.parent
SHORT = {'本番3日間': '3日', '本番5日間': '5日', '本番7日間': '7日', 'ワンデーファスティング': 'ワンデー'}
ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--prefix', default='クロードコード_'); ap.add_argument('--links', default='')
a = ap.parse_args()
LINKS = json.load(open(a.links, encoding='utf-8')) if a.links else {}
OLD = {s['file']: s for s in json.load(open(HERE / 'data.json', encoding='utf-8'))}
URL_RE = re.compile(r'https://drive\.google\.com/\S+')
PDF_RE = re.compile(r'^※【PDF([①②③④⑤⑥])')
NUM = '①②③④⑤⑥'

def default_links():
    # 旧データから PDF番号→URL を拾う（指示行の直後に入っていたURL）
    m = {}
    for f in sorted(SRC.glob('[01][0-9]_*.txt')):
        if NFC(f.stem) not in OLD: continue
        old_urls = [u for st in OLD[NFC(f.stem)]['steps'] for x in st['msgs'] if x['type'] == 'text' for u in URL_RE.findall(x['text'])]
        pdfs = [PDF_RE.match(l).group(1) for l in NFC(f.read_text(encoding='utf-8')).splitlines() if PDF_RE.match(l)]
        if len(pdfs) == len(old_urls):
            for p, u in zip(pdfs, old_urls): m.setdefault(f.stem[:2] == '13' and '1DAY' + p or p, u)
    return m

BASE_LINKS = default_links()
REV = {v: (k[4:] if k.startswith('1DAY') else k) for k, v in BASE_LINKS.items()}
def fb_all(st): return [u for x in st['msgs'] if x['type'] == 'text' for u in URL_RE.findall(x['text'])]

def link_for(fname, p):
    is1 = fname.startswith('13_')
    for key in ((('1DAY' + p),) if is1 else ()) + (p,):
        if key in LINKS: return LINKS[key]
        if key in BASE_LINKS: return BASE_LINKS[key]
    raise SystemExit(f'URLがない: {fname} PDF{p}')

def sections(text):
    lines = text.splitlines(); out = []; cur = None; i = 0
    while i < len(lines):
        l = lines[i]
        if l.startswith('■ ') and i > 0 and lines[i-1].startswith('━') and i+1 < len(lines) and lines[i+1].startswith('━'):
            cur = {'title': l[2:].strip(), 'lines': []}; out.append(cur); i += 2; continue
        if cur is not None and not (l.startswith('━') and i+1 < len(lines) and lines[i+1].startswith('■ ')):
            cur['lines'].append(l)
        i += 1
    return out

def to_msgs(fname, lines, fallback_urls):
    msgs = []; buf = []
    def flush():
        t = '\n'.join(buf).strip('\n')
        if t.strip(): msgs.append({'type': 'text', 'text': t})
        buf.clear()
    for l in lines:
        m = PDF_RE.match(l)
        if m:
            while buf and not buf[-1].strip(): buf.pop()
            buf.append(link_for(fname, m.group(1))); continue
        if l.startswith('※【') and '画像' in l and '送信' in l:
            flush(); msgs.append({'type': 'image'}); continue
        if l.startswith('※【'): continue
        buf.append(l.replace('【◯日（◯）】まで', '期間終了まで'))
    flush()
    # 指示行のない「こちらです👇」にURLを補う
    for x in msgs:
        if x['type'] != 'text': continue
        ls = x['text'].split('\n'); new = []
        for j, l in enumerate(ls):
            new.append(l)
            if l.rstrip().endswith('こちらです👇'):
                nxt = next((y for y in ls[j+1:] if y.strip()), '')
                if not nxt.startswith('https://'):
                    if not fallback_urls: raise SystemExit(f'URLを補えない: {fname} {l}')
                    new.append(fallback_urls.pop(0))
        x['text'] = '\n'.join(new)
    return msgs

def build(f):
    text = NFC(f.read_text(encoding='utf-8')); secs = sections(text)
    stem = NFC(f.stem); m = re.match(r'\d+_(本番\d日間|ワンデーファスティング)_準備食(.+?)スタート', stem)
    name = a.prefix + SHORT[m.group(1)] + '_' + m.group(2)
    old = OLD.get(stem); steps = []; day = 0
    TOD = {'朝': 'start', '昼': '12:00', '夜': '20:00'}
    groups = []
    for s in secs:
        key = s['title'].split('｜')[0]
        tod = key if key in TOD else None
        body = [l for l in s['lines'] if l.strip() and not l.startswith('※【')]
        if not body: continue
        if groups and groups[-1]['key'] == key and '｜' in s['title']: groups[-1]['parts'].append(s)
        else: groups.append({'key': key, 'tod': tod, 'title': s['title'], 'parts': [s]})
    for gi, g in enumerate(groups):
        if g['tod']:
            time = TOD[g['tod']]; d = 0
        else:
            d = day if gi == 0 else (steps[-1]['day'] + 1); time = 'start' if gi == 0 else '07:00'
        oldst = next((x for x in (old['steps'] if old else []) if x['title'] == g['title']), None)
        fb = [u for x in (oldst['msgs'] if oldst else []) if x['type'] == 'text' for u in URL_RE.findall(x['text'])]
        msgs = []
        for p in g['parts']: msgs += to_msgs(stem, p['lines'], fb)
        # 画像の指示行がないファイル（01/05/09）は、旧データで画像があった日に「画像をダウンロード」の文のあとへ画像を入れる
        if oldst and any(x['type'] == 'image' for x in oldst['msgs']) and not any(x['type'] == 'image' for x in msgs):
            idx = next(i for i, x in enumerate(msgs) if x['type'] == 'text' and 'こちらの画像をダウンロード' in x['text'])
            msgs.insert(idx + 1, {'type': 'image'})
        # 指示行も「こちらです👇」もない日（01/05/09）：旧データでその日に送っていた冊子を最後に足す
        if oldst:
            have = ' '.join(x.get('text', '') for x in msgs)
            for u in fb_all(oldst):
                p = REV.get(u)
                if p is None: continue
                url = link_for(stem, p)
                if url not in have and u not in have:
                    t = next(x for x in reversed(msgs) if x['type'] == 'text')
                    body = t['text'].rstrip('\n'); tail = ''
                    last = body.split('\n')[-1]
                    if '良い日になりますように' in last:
                        body = body[: -len(last)].rstrip('\n'); tail = '\n\n' + last
                    t['text'] = body + '\n\n冊子はこちらです👇\n' + url + tail
                    have += ' ' + url
        steps.append({'day': d, 'time': time, 'title': g['title'], 'msgs': msgs, 'k': g['title']})
    return {'file': stem, 'steps': steps, 'name': name}

data = [build(f) for f in sorted(SRC.glob('[01][0-9]_*.txt'))]
for s in data: assert len(s['name']) <= 20, s['name']
json.dump(data, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('OK', a.out, sum(len(x['msgs']) for s in data for x in s['steps']), '通')
