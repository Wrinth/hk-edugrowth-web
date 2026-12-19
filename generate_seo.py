#!/usr/bin/env python3
"""由後端官方公開數據生成靜態 SEO 頁面：地區×級別、校網。"""
import json, pathlib, urllib.request, html, urllib.parse
ROOT = pathlib.Path(__file__).resolve().parent
BASE = "https://hkedugrowth.com"
API = "https://hk-education-backend.a1yh3wkcz9kb6.ap-southeast-1.cs.amazonlightsail.com/api/v1/public/schools"
schools = json.load(urllib.request.urlopen(API, timeout=60))["data"]
LEVEL = {"kindergarten":"幼稚園","primary":"小學","secondary":"中學"}
FUNDING = {"government":"官立","aided":"資助","dss":"直資","private":"私立","caput":"按位津貼","esf":"英基","private-independent":"私立獨立"}
def page(title, desc, body, path):
    return f"""<!DOCTYPE html><html lang="zh-Hant-HK"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}｜升學全週期</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{BASE}{path}">
<meta property="og:title" content="{html.escape(title)}｜升學全週期">
<meta property="og:description" content="{html.escape(desc)}">
<style>body{{font-family:-apple-system,"PingFang HK",sans-serif;max-width:900px;margin:auto;padding:24px 18px;line-height:1.6;color:#16324a;background:#f4faf7}}a{{color:#12507e}}li{{margin:6px 0}}.card{{background:#fff;border:1px solid #d7e6ee;border-radius:14px;padding:14px 18px;margin:10px 0}}</style>
</head><body><p><a href="/">升學全週期</a> · 香港家長升學資訊與成長規劃</p>
<h1>{html.escape(title)}</h1><p>{html.escape(desc)}</p>{body}
<p>資料來自教育局及家校會官方公開數據，經後端自動同步。去 <a href="/">升學全週期</a> 用篩選、對比、算分器同升學指南任務規劃。</p>
</body></html>"""
def listing(items):
    rows=[]
    for s in sorted(items, key=lambda x:x["nameZh"]):
        extra = " · ".join(x for x in [FUNDING.get(s.get("fundingType"),""), s.get("gender",""), s.get("religion") or "", (str(s["schoolNet"])+" 校網") if s.get("schoolNet") else ""] if x)
        rows.append(f'<div class="card"><b>{html.escape(s["nameZh"])}</b> {html.escape(s.get("nameEn") or "")}<br>{html.escape(extra)}<br>{html.escape(s.get("addressZh") or "")}</div>')
    return "\n".join(rows)
urls=["/"]
out = ROOT/"seo"; out.mkdir(exist_ok=True)
districts = sorted({s["district"] for s in schools if s.get("district")})
for d in districts:
    for lv,label in LEVEL.items():
        items=[s for s in schools if s.get("district")==d and s["level"]==lv]
        if not items: continue
        slug=f"{d}-{label}"
        (out/f"{slug}.html").write_text(page(f"{d}{label}名單（{len(items)} 間）",
            f"{d}全部{label}官方公開數據：資助種類、性別、宗教、校網與地址一覽，附升學指南與對比工具。",
            listing(items), f"/seo/{slug}.html"),encoding="utf-8")
        urls.append(f"/seo/{slug}.html")
nets = sorted({str(s["schoolNet"]) for s in schools if s.get("schoolNet")}, key=lambda x:int(x) if x.isdigit() else 999)
for n in nets:
    items=[s for s in schools if str(s.get("schoolNet"))==n]
    slug=f"{n}校網小學"
    (out/f"{slug}.html").write_text(page(f"{n} 校網小學名單（{len(items)} 間）",
        f"{n} 校網小學官方公開數據一覽，附小一派位指南、自行分配與統一派位任務規劃。",
        listing(items), f"/seo/{slug}.html"),encoding="utf-8")
    urls.append(f"/seo/{slug}.html")
(ROOT/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
 "\n".join(f"<url><loc>{BASE}{urllib.parse.quote(u)}</loc><changefreq>weekly</changefreq></url>" for u in urls)+"\n</urlset>\n")
print("pages",len(urls)-1)
