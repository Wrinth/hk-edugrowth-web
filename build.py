#!/usr/bin/env python3
"""把樣本 JSON 注入模板，產生可直接開啟的單檔 index.html。

正式版會改為靜態生成多頁（SEO），此單檔版只作模組 A 原型驗證。
用法：python3 build.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
template = (ROOT / "index.template.html").read_text(encoding="utf-8")
data = json.loads((ROOT / "data" / "module-a-sample-data.json").read_text(encoding="utf-8"))
# 學校數據改由後端官方公開數據 API 即時載入，不再注入虛構樣本；
# 補習與大學課程暫保留標示為樣本的結構數據，待合法公開來源對接。
data["schools"] = []
data["tutoringCentres"] = []
# v2.5 真實 JUPAS 課程數據（JUPAS/院校官方公開資料整理）取代樣本課程
prog_file = ROOT / "data" / "jupas-programmes.json"
if prog_file.exists():
    data["programmes"] = json.loads(prog_file.read_text(encoding="utf-8"))

dates_file = ROOT / "data" / "jupas-dates.json"
if dates_file.exists():
    template = template.replace("/*__JUPAS_DATES__*/null",
        json.dumps(json.loads(dates_file.read_text(encoding="utf-8")), ensure_ascii=False))

placeholder = "/*__DATA__*/null"
assert placeholder in template, "模板缺少數據注入點"
html = template.replace(placeholder, json.dumps(data, ensure_ascii=False))
out = ROOT / "index.html"
out.write_text(html, encoding="utf-8")
print(f"built {out} ({len(html)} bytes, schools loaded from backend API)")
