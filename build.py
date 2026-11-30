#!/usr/bin/env python3
"""サイトを docs/ に生成する。使い方: python3 build.py
中身は content/site.json と content/ui.json、見た目は assets/、ページの組み立てはこのファイル。"""
import json
import shutil
from datetime import date
from html import escape as e
from pathlib import Path

ROOT = Path(__file__).parent
OUT = ROOT / "docs"
D = json.loads((ROOT / "content/site.json").read_text(encoding="utf-8"))
UI = json.loads((ROOT / "content/ui.json").read_text(encoding="utf-8"))
SITE, PAGES, REP = D["site"], D["pages"], D["replace"]
MENU = ["home", "events", "projects", "archive", "about"]  # 上の帯。どのページでも同じ並びで切り替えられる
TABS = ["home", "events", "projects", "archive", "about"]  # スマホの下のメニュー
MINOR = {"archive", "about"}  # 上の帯の幅が足りないときに畳む項目
PATHS = {"home": "", "events": "events/", "archive": "archive/", "projects": "projects/", "about": "about/"}

WD = {"ja": "月火水木金土日", "en": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
CUR = ' aria-current="page"'
MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


class Page:
    """1ページ分の言語と置き場所。リンクは相対で作るので、サイトをどの階層に置いても動く。"""

    def __init__(self, lang, path):
        self.lang, self.path = lang, path
        self.full = ("en/" if lang == "en" else "") + path
        self.root = "../" * self.full.count("/")
        self.sep = "・" if lang == "ja" else " · "

    def t(self, v):
        return e(v[self.lang]) if isinstance(v, dict) else e(v)

    def ui(self, key):
        return e(UI[key][self.lang])

    def href(self, path, lang=None):
        lang = lang or self.lang
        return (self.root + ("en/" if lang == "en" else "") + path) or "./"

    def asset(self, path):
        return self.root + path

    def day(self, iso, big=False):
        d = date.fromisoformat(iso)
        w = WD[self.lang][d.weekday()]
        if self.lang == "ja":
            return (f"{d.month}/{d.day}", w) if big else f"{d.year}年{d.month}月{d.day}日（{w}）"
        return (f"{MON[d.month - 1]} {d.day}", w) if big else f"{w}, {MON[d.month - 1]} {d.day}, {d.year}"


def ext(url):
    return f'href="{e(url)}" target="_blank" rel="noopener"'


def nav_links(p, key, keys, label="menu", fold=False):
    minor = ' class="nav-minor"'
    return "".join(
        f'<a{minor if fold and k in MINOR else ""} href="{p.href(PATHS[k])}"{CUR if k == key else ""}>{p.t(PAGES[k].get(label, PAGES[k]["menu"]))}</a>'
        for k in keys
    )


def share_meta(p, title):
    ev = home_day_events()[0]
    day = date.fromisoformat(ev["date"])
    md, wd = p.day(ev["date"], big=True)
    when = f"{day.month}月{day.day}日（{wd}） {ev['start']}" if p.lang == "ja" else f"{wd} {md}, {ev['start']}"
    description = e(SITE["share_description"][p.lang].format(when=when))
    image = SITE["share_image"]
    return f'''<meta name="description" content="{description}">
<meta property="og:title" content="{title}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{e(p.t(SITE["name"]))}">
<meta property="og:url" content="{SITE['base_url']}{p.full}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="{SITE['base_url']}assets/media/{image["file"]}">
<meta property="og:image:width" content="{image["width"]}">
<meta property="og:image:height" content="{image["height"]}">
<meta property="og:image:alt" content="{e(p.t(image["alt"]))}">
<meta name="twitter:card" content="summary_large_image">'''


def layout(p, key, title, main):
    tabs = nav_links(p, key, TABS, label="tab")
    nav = nav_links(p, key, MENU, fold=True)
    foot_nav = nav_links(p, key, MENU)
    dusk = '<div class="dusk-horizon" aria-hidden="true"></div>'
    M = D["manifesto"]
    other = "en" if p.lang == "ja" else "ja"
    base = SITE["base_url"]
    full_title = p.t(SITE["name"]) if key == "home" and not title else f'{title}｜{p.t(SITE["name"])}'
    foot_links = "".join(
        f"<li><a {ext(url)}>{p.ui(u)}</a></li>"
        for url, u in [(SITE["links"]["luma"], "c_luma"), (REP["openchat_url"], "c_line"), (SITE["links"]["openai"], "c_openai")] if url
    )
    src_credit = f'<p class="foot-sources">{p.ui("sources_foot")}</p>' if key == "home" else ""
    # ホームは、冒頭の映像の部品と画を、スクリプトが要求するより先に取りに行く（再生は画がそろってから始まる）。
    # 画の名前は hero/city.js の loadPlate と hero/hero.js の地球の画像に合わせる
    preloads = ""
    if key == "home":
        preloads = "".join(
            f'\n<link rel="modulepreload" href="{p.asset(src)}">' for src in ["hero/hero.js", "hero/city.js", "hero/japan.js"]
        ) + "".join(
            f'\n<link rel="preload" as="image" href="{p.asset(f"assets/media/{name}.jpg")}">'
            for name in ["hq-aerial", "earth-blackmarble", "sky-airliner", "sky-ahead", "sea-approach", "ynu-aerial"]
        )
    return f'''<!doctype html>
<html lang="{p.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#040508">
<title>{full_title}</title>
{share_meta(p, full_title)}
<link rel="icon" href="{p.asset("assets/icon.svg")}" type="image/svg+xml">
<link rel="canonical" href="{base}{p.full}">
<link rel="alternate" hreflang="ja" href="{base}{p.path}">
<link rel="alternate" hreflang="en" href="{base}en/{p.path}">
<link rel="stylesheet" href="{p.asset("assets/style.css")}">{preloads}
<script>document.documentElement.classList.add("js");document.documentElement.classList.add("journey");setTimeout(function(){{if(!window.__site){{window.__siteOff=1;document.documentElement.classList.remove("js","journey","journey-static","has-splash","splash-cut")}}}},6000);if(matchMedia("(prefers-reduced-motion: reduce)").matches||/[?&]static=1/.test(location.search))document.documentElement.classList.add("journey-static");(function(){{try{{var q=location.search.includes("splash=1"),k="ynu-osc:splash",n=performance.getEntriesByType?.("navigation")?.[0];if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(sessionStorage.getItem("ynu-osc:cut")){{sessionStorage.removeItem("ynu-osc:cut");document.documentElement.classList.add("has-splash","splash-cut");return}}if(navigator.webdriver&&!q)return;if(!sessionStorage.getItem(k)||(n&&n.type==="reload")||q){{document.documentElement.classList.add("has-splash");sessionStorage.setItem(k,"1")}}}}catch(e){{}}}})()</script>
<script type="module" src="{p.asset("assets/site.js")}"></script>
</head>
<body class="page-{key}">
<div class="splash" data-splash data-optics="{p.asset("hero/splash.js")}" role="button" tabindex="0" aria-label="{p.ui("splash_skip")}">
<div class="splash-shutter splash-top" aria-hidden="true"></div>
<div class="splash-shutter splash-bot" aria-hidden="true"></div>
<canvas class="splash-optics" aria-hidden="true"></canvas>
<div class="splash-lockup" aria-hidden="true">
<span class="splash-coord">{e(M["eyebrow"])}</span>
<span class="splash-brand">{p.t(M["splash"])}</span>
<span class="splash-page">{p.t(PAGES[key]["menu"])}</span>
<span class="splash-sub">{e(M["splash_sub"])}</span>
</div>
</div>
<a class="skip" href="#main">{p.ui("skip")}</a>
<header class="head">
<div class="head-crown" data-horizon data-src="{p.asset("hero/horizon.js")}" aria-hidden="true"></div>
<div class="wrap head-in">
<a class="brand" href="{p.href("")}"><span class="brand-a">{SITE["brand_a"]}</span><span class="brand-b">{p.t(SITE["brand_b"])}</span></a>
<div class="head-instruments">
</div>
<nav class="nav" aria-label="{p.ui("nav_label")}">{nav}</nav>
<a class="lang" href="{p.href(p.path, other)}" lang="{other}" hreflang="{other}">{p.ui("lang_switch")}</a>
</div></header>
<nav class="tabbar" aria-label="{p.ui("nav_label")}">{tabs}</nav>
<main id="main">
{main}
</main>
{dusk}
<footer class="foot">
<div class="wrap foot-in">
<div class="foot-top">
<p class="foot-name">{p.t(SITE["name"])}</p>
<ul class="foot-links">{foot_links}</ul>
</div>
<nav class="foot-nav" aria-label="{p.ui("nav_foot_label")}">{foot_nav}</nav>
<p class="foot-note">{p.t(SITE["disclaimer"])}</p>
{src_credit}
</div></footer>
</body>
</html>
'''


def home_day_events():
    """大きく出す回と、同じ日に続けて開く回。登録ページは回ごとに別。"""
    ev = next(x for x in D["events"] if x.get("home"))
    return [ev] + [x for x in D["events"] if x["state"] == "set" and x is not ev and x["date"] == ev["date"]]


def big_countdown(p):
    """開始までの残りを、日・時間・分・秒（100分の1秒まで）で刻む。開始後は site.js が隠す。"""
    ev = home_day_events()[0]
    cell = lambda k, unit, w=2: f'<span class="cd-cell"><b data-cd="{k}">{"0" * w}</b><i>{p.ui(unit)}</i></span>'
    return (
        f'<div class="cd" data-cd-start="{ev["date"]}T{ev["start"]}:00+09:00" role="timer" aria-label="{p.ui("cd_label")}" hidden>'
        f'<p class="cd-label">{p.ui("cd_label")}</p>'
        f'<p class="cd-row">{cell("d", "cd_d", 1)}{cell("h", "cd_h")}{cell("m", "cd_m")}'
        f'<span class="cd-cell"><b><span data-cd="s">00</span><small data-cd="cs">.00</small></b><i>{p.ui("cd_s")}</i></span></p></div>'
    )


def register_label(p, ev):
    return e(UI["register_at"][p.lang].format(time=ev["start"], name=ev["short"][p.lang]))


def page_top(above, h1, lede=""):
    """下層ページの冒頭。夜明け前の常盤台の画に見出しを重ね、明暗の境目を越えて紙面へ続く。"""
    return f'''<section class="pagehead" data-pagehead><div class="wrap pagehead-in">
{above}
<h1>{h1}</h1>
{f'<p class="lede">{lede}</p>' if lede else ""}
</div></section>
<div class="dawn-horizon" data-dawn-seam aria-hidden="true"></div>'''


def pagehead(p, key):
    pg = PAGES[key]
    return page_top(f'<p class="eyebrow">{p.t(pg["menu"])}</p>', p.t(pg["heading"]), p.t(pg["lede"]) if pg.get("lede") else "")


def paper(body):
    """下層ページの本文を載せる紙面。"""
    return f'<div class="paper-world subpage-world" data-paper-world>{body}</div>'


def section(title, body, cls="", num="", sid=""):
    id_attr = f' id="{e(sid)}"' if sid else ""
    idx = f'<span class="sec-num">{e(num)}</span>' if num else ""
    return f'<section class="sec {cls}"{id_attr}><div class="wrap sec-meridian"><div class="sec-head reveal">{idx}<h2>{title}</h2></div>{body}</div></section>'


def block(body):
    """見出しを付けない節。ページの見出しだけで用件が分かるところに使う。"""
    return f'<section class="sec sec-plain"><div class="wrap sec-meridian">{body}</div></section>'


def next_link(p):
    """読み終えた人を次回の開催案内へ送る1行。"""
    return f'<p class="more reveal"><a class="arrow" href="{p.href(PATHS["events"])}">{p.ui("see_events")}</a></p>'


def soon_or_link(p, url, label, mail=False):
    """差し替える値が空のうちは、リンクにせず「準備中」を添える。"""
    if not url:
        return f'<li class="chan is-soon"><span class="chan-t">{label}</span><span class="tag">{p.ui("soon")}</span></li>'
    href = f'href="mailto:{e(url)}"' if mail else ext(url)
    return f'<li class="chan"><a {href}><span class="chan-t">{label}</span><span class="chan-go">{e(url) if mail else p.ui("open")}</span></a></li>'


def channels(p, keys):
    table = {
        "line": (REP["openchat_url"], "c_line"), "academy": (SITE["links"]["academy"], "c_academy"),
        "form": (REP["form_url"], "c_form"), "mail": (REP["email"], "c_mail"),
        "luma": (SITE["links"]["luma"], "c_luma"), "openai": (SITE["links"]["openai"], "c_openai"),
    }
    return '<ul class="chans reveal">' + "".join(soon_or_link(p, table[k][0], p.ui(table[k][1]), k == "mail") for k in keys) + "</ul>"


def photo(p, ph, cls=""):
    return f'<img class="{cls}" src="{p.asset("assets/photos/" + ph["file"])}" alt="{p.t(ph["alt"])}" loading="lazy">'


def mol_frame(p):
    mol = D["showcase"]["molecule"]
    return f'''<div class="mol-lab-frame">
<div class="mol-lab" data-molecule-lab data-src="{p.asset("assets/lab/molecule.js")}" data-sdf-base="{p.asset("assets/lab/molecules/")}" data-lang="{p.lang}" data-app-url="{e(mol["url"])}">
<noscript><p class="mol-noscript">{p.t(mol["title"])} — <a {ext(mol["url"])}>{p.ui("open_work")}</a></p></noscript>
</div>
</div>'''


def mol_links(p, more=False):
    """てのひら分子を触ったあとの行き先。more は理念ページ用で、制作例のページへの行も足す。"""
    mol = D["showcase"]["molecule"]
    rows = [f'<a class="arrow" {ext(mol["url"])}>{p.ui("open_full_app")}</a>', f'<a class="arrow" {ext(mol["story_url"])}>{p.ui("mol_story")}</a>']
    if more:
        rows.append(f'<a class="arrow" href="{p.href(PATHS["projects"])}">{p.ui("exhibit_more")}</a>')
    return '<p class="mol-links">' + "".join(rows) + "</p>"


def molecule_block(p):
    mol = D["showcase"]["molecule"]
    return f'''<section class="night-slab showcase-mol"><div class="wrap reveal">
<p class="showcase-tag">{p.t(mol["tag"])}</p>
<h2 class="showcase-title">{p.t(mol["title"])}</h2>
{mol_frame(p)}
<p class="mol-after">{p.t(mol["maker"])}</p>
{mol_links(p)}
</div></section>'''


def todoku_block(p):
    td = D["showcase"]["todoku"]
    return f'''<article class="showcase-video reveal">
<div class="sv-media">
<video controls muted playsinline preload="metadata" poster="{p.asset("assets/works/" + td["poster"])}" src="{p.asset("assets/works/" + td["video"])}" aria-label="{p.t(td["title"])}"></video>
</div>
<div class="sv-body">
<h2 class="showcase-title">{p.t(td["title"])}</h2>
<p class="sv-hook">{p.t(td["hook"])}</p>
<p class="sv-desc">{p.t(td["desc"])}</p>
</div>
</article>'''


def arc_block(p):
    arc = "".join(
        f'<li style="--i:{i - 1}"><span class="va-k"><span class="va-n">{i:02d}</span>{e(a["name"])}</span><span class="va-verb">{e(a["verb"])}</span><span class="va-t">{p.t(a["what"])}</span></li>'
        for i, a in enumerate(D["vision"]["arc"], 1)
    )
    return f'<ol class="vision-arc" data-scroll-sync>{arc}</ol>'


def event_poster(p, ev, lazy=False):
    poster = ev["poster"]
    width, height = poster["size"]
    loading = ' loading="lazy"' if lazy else ""
    return (f'<img class="poster" src="{p.asset("assets/media/" + poster["file"])}" '
            f'alt="{p.t(poster["alt"])}" width="{width}" height="{height}"{loading}>')


def lead_cards(p, lazy=False):
    cards = []
    loading = ' loading="lazy"' if lazy else ""
    for lead in D["leads"]:
        name = p.t(lead["name"])
        if lead["photo"]:
            width, height = lead["photo_size"]
            pic = (f'<img src="{p.asset("assets/photos/" + lead["photo"])}" alt="{name}" '
                   f'width="{width}" height="{height}"{loading}>')
        else:
            pic = f'<span class="ph">{p.ui("photo_soon")}</span>'
        affiliation = p.t(lead["affiliation"])
        aff = f'<span class="lead-aff">{affiliation}</span>' if affiliation else ""
        cards.append(f'''<li class="lead"><span class="lead-pic">{pic}</span><span class="lead-text">
<span class="lead-role">Campus Lead</span><span class="lead-name">{name}</span>{aff}</span></li>''')
    return "".join(cards)


def chapter_photos(p):
    """3章に添える、直近の回の写真2枚（運営の2人が話している場面）。"""
    a, b = D["records"][0]["photos"][:2]
    return (f'<figure class="chapter-photo chapter-photo-a" data-scroll-sync>{photo(p, a)}</figure>'
            f'<figure class="chapter-photo chapter-photo-b" data-scroll-sync>{photo(p, b)}</figure>')


def chapter(p, i, ch):
    paras = "".join(f"<p>{e(x)}</p>" for x in ch["body"][p.lang])
    h = ch["heading"][p.lang]
    phrased = isinstance(h, list)
    heading = "".join(f'<span class="phrase" style="--i:{n}"><span>{e(x)}</span></span>' for n, x in enumerate(h)) if phrased else e(h)
    prose = f'<div class="chapter-prose" data-scroll-sync>{paras}</div>'
    body = prose
    sid = ""
    cls = "chapter"
    if ch.get("exhibit") == "molecule":
        # 先に触ってもらい、説明はそのあとに置く
        cls += " night-slab"
        body = f'''<p class="chapter-lead" data-scroll-sync>{p.t(ch["lead"])}</p>
<figure class="exhibit" data-scroll-sync>
{mol_frame(p)}
</figure>
{prose}
<div class="chapter-after" data-scroll-sync>{mol_links(p, more=True)}</div>'''
    if ch.get("arc"):
        cls += " has-photos"
        body = chapter_photos(p) + "\n" + prose + "\n" + arc_block(p)
    if ch.get("built"):
        sid = ' id="built"'
        cls += " night-slab"
        # 文字の説明は付けない。大きな画面に1つ目の映像を出しておき、下の札で切り替える
        works = [(p.asset("assets/works/" + x["video"] + ".mp4"), p.asset("assets/works/" + x["video"] + ".jpg"), p.t(x["what"])) for x in ch["built"]]
        cards = "".join(
            f'<li><button type="button" class="built-card" data-built-card data-video="{video}" data-poster="{poster}">'
            f'<span class="built-n">{n + 1:02d}</span><span class="built-what">{what}</span><i class="built-play" aria-hidden="true"></i></button></li>'
            for n, (video, poster, what) in enumerate(works)
        )
        body = f'''{prose}
<div class="built-show" data-built-show data-scroll-sync>
<div class="built-screen" aria-hidden="true"><video muted playsinline loop preload="none" poster="{works[0][1]}"></video></div>
<ol class="built-cards" aria-label="{p.t(ch["built_label"])}">{cards}</ol>
</div>'''
    return f'''<section class="{cls}"{sid}><div class="wrap">
<p class="chapter-label" data-scroll-sync><span class="chapter-n">{i:02d}</span><span class="chapter-kicker">{p.t(ch["kicker"])}</span></p>
<h2 class="chapter-h{" is-phrased" if phrased else ""}" data-scroll-sync>{heading}</h2>
{body}
</div></section>'''


def closing(p):
    """入口ページの最後。次の回の日時・残り時間・登録と、運営の2人・ポスターを並べる。"""
    ev = home_day_events()[0]
    register = e(D["journey"]["final"]["register"][p.lang].format(md=p.day(ev["date"], big=True)[0]))
    return f'''<section class="closing-world"><div class="wrap closing" data-scroll-sync>
<h2 class="closing-h">{p.ui("cd_end_h")}</h2>
<div class="closing-details">
{big_countdown(p)}
<a class="btn closing-btn" {ext(ev["url"])}>{register}</a>
<div class="closing-organizers">
<h3>{p.ui("leads_h")}</h3>
<ul class="leads">{lead_cards(p, lazy=True)}</ul>
</div>
</div>
<div class="closing-aside">
<p class="closing-welcome">{p.ui("closing_welcome")}</p>
{event_poster(p, ev, lazy=True)}
</div>
</div></section>'''


def home(lang):
    p = Page(lang, "")
    M = D["manifesto"]
    J = D["journey"]
    F = J["final"]
    ev = home_day_events()[0]
    register = e(F["register"][lang].format(md=p.day(ev["date"], big=True)[0]))
    # 映像の再生中は文字を出さない。終わってから、だれの集まりかと次の回への入口だけを出す
    hero = f'''<section class="eyecatch" data-eyecatch data-journey>
<div class="eyecatch-stage" data-hero data-src="{p.asset("hero/hero.js")}" data-tex="{p.asset("assets/media/earth-blackmarble.jpg")}" aria-hidden="true"></div>
<div class="eyecatch-vignette" aria-hidden="true"></div>
<div class="wrap eyecatch-in">
<div class="j-beats">
<div class="j-beat" data-beat="2">
<h1 class="hero-title">{"<br>".join(e(x) for x in F["title"][lang])}</h1>
<p class="hero-sub">{p.t(F["body"])} <strong class="hero-perk">{p.t(F["perk"])}</strong></p>
{big_countdown(p)}
<div class="hero-actions"><a class="btn btn-light" {ext(ev["url"])}>{register}</a><a class="hero-read" href="{p.href(PATHS["events"])}">{p.t(F["details"])}<i aria-hidden="true">→</i></a></div>
</div>
</div>
<div class="eyecatch-bar">
<div class="bar-line" aria-hidden="true"><i data-journey-line></i></div>
<button type="button" class="bar-toggle" data-journey-toggle data-label-pause="{p.t(J["pause"])}" data-label-play="{p.t(J["play"])}" data-label-replay="{p.t(J["replay"])}">{p.t(J["replay"])}</button>
<a class="scroll-cue" href="#manifesto"><span class="cue-t">{p.t(M["read"])}</span><i aria-hidden="true">↓</i></a>
</div>
</div>
</section>
<div class="dawn-horizon" data-dawn-seam aria-hidden="true"></div>'''
    paper = (
        f'<div class="paper-world manifesto" id="manifesto" data-paper-world aria-label="{p.ui("manifesto_label")}">'
        '<div class="meridian-rail" aria-hidden="true"><i class="meridian-pulse"></i></div>'
        + "".join(chapter(p, i, ch) for i, ch in enumerate(M["chapters"], 1))
        + closing(p)
        + "</div>"
    )
    return p, layout(p, "home", "", hero + paper)


def day_names(p, day):
    """その日に開く回の名前を、1回1行で並べた題。行末の「＆」は、次の行の回が同じ日に続くことを示す。"""
    # ＆だけが次の行へ落ちないよう、名前とのあいだは改行しない空白でつなぐ
    joiner = f'&nbsp;<i>{p.ui("names_and")}</i>'
    rows = " ".join(f'<span>{p.t(ev["name"])}{"" if ev is day[-1] else joiner}</span>' for ev in day)
    return f'<h2 class="poster-h">{rows}</h2>'


def events(lang):
    """次の開催日のポスターと、回の名前・残り時間・回ごとの登録ボタンを出す。日時・場所・特典はポスターが伝える。"""
    p = Page(lang, PATHS["events"])
    day = home_day_events()
    buttons = "".join(f'<a class="btn" {ext(ev["url"])}>{register_label(p, ev)}</a>' for ev in day)
    body = f'''<div class="poster-row reveal">
{event_poster(p, day[0])}
<div class="poster-go">{day_names(p, day)}{big_countdown(p)}{buttons}</div>
</div>'''
    main = pagehead(p, "events") + paper(block(body))
    return p, layout(p, "events", p.t(PAGES["events"]["heading"]), main)


def archive(lang):
    p = Page(lang, PATHS["archive"])
    rows = "".join(
        f'''<li><a class="rec reveal" href="{p.href("archive/" + r["slug"] + "/")}"><span class="prev-media">{photo(p, r["photos"][0])}</span>
<span class="rec-text"><span class="rec-when">{p.day(r["date"])}{p.sep}{p.t(r["where"])}</span><span class="rec-title">{p.t(r["title"])}</span><span class="prev-desc">{p.t(r["body"])}</span><span class="arrow">{p.ui("read_record")}</span></span></a></li>''' for r in D["records"]
    )
    main = pagehead(p, "archive") + paper(block(f'<ul class="reclist">{rows}</ul>{next_link(p)}'))
    return p, layout(p, "archive", p.t(PAGES["archive"]["heading"]), main)


def work_cards(p, works):
    out = []
    for w in works:
        rec = next((r for r in D["records"] if r["slug"] == w.get("record")), None)
        made = f'<span class="meta">{p.ui("made_at")}: <a href="{p.href("archive/" + rec["slug"] + "/")}">{p.t(rec["title"])}</a></span>' if rec else ""
        out.append(f'''<li class="work"><img src="{p.asset("assets/works/" + w["image"])}" alt="{p.t(w["title"])}" loading="lazy">
<span class="work-t">{p.t(w["title"])}</span><span class="meta">{p.t(w["maker"])}</span><span>{p.t(w["note"])}</span>{made}
<a class="arrow" {ext(w["url"])}>{p.ui("open_work")}</a></li>''')
    return f'<ul class="works reveal">{"".join(out)}</ul>'


def record(lang, r):
    p = Page(lang, f'archive/{r["slug"]}/')
    figs = "".join(f"<figure>{photo(p, ph)}</figure>" for ph in r["photos"])
    mats = "".join(f'<li><a {ext(m["url"])}>{p.t(m["label"])}</a></li>' for m in r.get("materials", []))
    works = [w for w in D["works"] if w.get("record") == r["slug"]]
    head = page_top(
        f'<p class="crumb"><a href="{p.href(PATHS["archive"])}">{p.t(PAGES["archive"]["menu"])}</a></p>',
        p.t(r["title"]), f'{p.day(r["date"])}{p.sep}{p.t(r["where"])}')
    # 写真を先に見せる。教材と作品の節は、載せるものがある回だけ出す
    main = head + paper(
        block(f'<div class="photos reveal">{figs}</div><p class="body reveal">{p.t(r["body"])}</p><p class="body reveal">{p.ui("photo_note")}</p>')
        + (section(p.ui("materials_h"), f'<ul class="mats">{mats}</ul>') if mats else "")
        + (section(p.ui("record_works_h"), work_cards(p, works)) if works else "")
        + f'<div class="wrap">{next_link(p)}<p class="back"><a class="arrow-back" href="{p.href(PATHS["archive"])}">{p.ui("back_list")}</a></p></div>'
    )
    return p, layout(p, "archive", p.t(r["title"]), main)


def projects(lang):
    p = Page(lang, PATHS["projects"])
    # 1文で画面が変わる体験 → 触れる制作例 → 録画、の順。参加者の作品は載せるものができてから出す
    works = section(p.ui("works_h"), work_cards(p, D["works"])) if D["works"] else ""
    main = pagehead(p, "projects") + paper(molecule_block(p) + block(todoku_block(p) + next_link(p)) + works)
    return p, layout(p, "projects", p.t(PAGES["projects"]["heading"]), main)


def about(lang):
    p = Page(lang, PATHS["about"])
    main = pagehead(p, "about") + paper(
        section(p.ui("program_h"), f'<p class="body reveal">{p.t(D["about"]["program"])}</p>', num="01")
        + section(p.ui("leads_h"), f'<ul class="leads reveal">{lead_cards(p)}</ul>', num="02")
        + section(p.ui("contact_h"), f'<p class="body reveal">{p.t(D["about"]["contact"])}</p>' + channels(p, ["mail", "form", "line", "openai", "academy"]), num="03")
    )
    return p, layout(p, "about", p.t(PAGES["about"]["heading"]), main)


def not_found():
    """見つからないURLに GitHub Pages が出すページ（docs/404.html）。どの階層のURLでも同じHTMLが出るので、
    スタイルを内に持ち、リンクは site.base_url からの絶対URLで書く。日本語と英語を1枚に並べる。"""
    base = SITE["base_url"]
    ja, en = Page("ja", ""), Page("en", "")
    sans = '"Helvetica Neue",Inter,"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif'
    mono = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace'
    return f'''<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#040508">
<meta name="robots" content="noindex">
<title>{ja.ui("notfound_title")}｜{ja.t(SITE["name"])}</title>
<link rel="icon" href="{base}assets/icon.svg" type="image/svg+xml">
<style>
*,*::before,*::after{{box-sizing:border-box}}
html{{-webkit-text-size-adjust:100%;background:#040508}}
body{{margin:0;min-height:100svh;display:flex;flex-direction:column;background:#040508;color:#f7f5f0;font:16.5px/1.85 {sans};font-feature-settings:"palt";-webkit-font-smoothing:antialiased}}
header,main,footer{{width:min(100% - clamp(40px,8vw,80px),1320px);margin-inline:auto}}
header{{display:flex;align-items:center;height:66px;border-bottom:1px solid rgba(247,245,240,.12)}}
.brand{{display:flex;flex-direction:column;line-height:1.22;color:inherit;text-decoration:none}}
.brand b{{font-size:16px;letter-spacing:.01em;white-space:nowrap}}
.brand span{{font-size:11.5px;letter-spacing:.06em;color:rgba(247,245,240,.72)}}
main{{flex:1;display:flex;flex-direction:column;justify-content:center;padding-block:9vh 13vh}}
.code{{margin:0 0 clamp(16px,2.2vw,26px);font:13px/1 {mono};letter-spacing:.18em;color:#ff9a3e}}
h1{{margin:0;font-size:clamp(22px,7.4vw,76px);line-height:1.16;font-weight:800;letter-spacing:-.02em;text-wrap:balance}}
h1 span{{display:block;margin-top:clamp(10px,1.3vw,18px);font-size:clamp(18px,2vw,26px);line-height:1.4;font-weight:500;letter-spacing:0;color:rgba(247,245,240,.72)}}
.go{{display:flex;flex-wrap:wrap;gap:6px 40px;margin:clamp(30px,5vw,60px) 0 0}}
.go a{{display:inline-flex;align-items:center;gap:10px;padding:10px 0;font-size:15.5px;font-weight:600;letter-spacing:.04em;color:inherit;text-decoration:none;border-bottom:1px solid rgba(247,245,240,.16);transition:border-color .25s ease}}
.go a:hover,.go a:focus-visible{{border-color:#ff9a3e}}
.go i{{font:15px/1 {mono};color:#ff9a3e}}
footer{{padding-block:18px 32px;border-top:1px solid rgba(247,245,240,.16);font-size:14px;line-height:1.75;color:rgba(247,245,240,.72)}}
footer p{{margin:0}}
</style>
</head>
<body>
<header><a class="brand" href="{base}"><b>{SITE["brand_a"]}</b><span>{ja.t(SITE["brand_b"])}</span></a></header>
<main>
<p class="code" aria-hidden="true">404</p>
<h1>{ja.ui("notfound_title")}<span lang="en">{en.ui("notfound_title")}</span></h1>
<p class="go"><a href="{base}">{ja.ui("notfound_home")}<i aria-hidden="true">→</i></a><a href="{base}en/" lang="en" hreflang="en">{en.ui("notfound_home")}<i aria-hidden="true">→</i></a></p>
</main>
<footer><p>{ja.t(SITE["disclaimer"])}</p><p lang="en">{en.t(SITE["disclaimer"])}</p></footer>
</body>
</html>
'''


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    built = []
    for lang in ("ja", "en"):
        for p, html in [home(lang), events(lang), archive(lang), projects(lang), about(lang)] + [record(lang, r) for r in D["records"]]:
            f = OUT / p.full / "index.html"
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(html, encoding="utf-8")
            built.append(p.full or "/")
    shutil.copytree(ROOT / "assets", OUT / "assets")
    if (ROOT / "hero").exists():
        (OUT / "hero").mkdir()
        for f in (ROOT / "hero").glob("*.js"):
            shutil.copy(f, OUT / "hero" / f.name)
    (OUT / "404.html").write_text(not_found(), encoding="utf-8")
    (OUT / ".nojekyll").write_text("")
    print(f"built {len(built)} pages -> docs/")


if __name__ == "__main__":
    main()
