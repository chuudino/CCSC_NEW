#!/usr/bin/env python3
"""Create the Seed 73 EPUB from the website's reviewed articles and local issue images."""
import argparse
import io
import json
from html import escape
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

from lxml import etree, html
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument('--images', type=Path, required=True, help='Directory with the image cache and images.json URL map')
ap.add_argument('--output', type=Path, default=ROOT / 'public/ebooks/seed-73.epub')
args = ap.parse_args()
assets = json.loads((args.images / 'images.json').read_text())
index = json.loads((ROOT / 'src/data/seed/index.json').read_text())['73']
bodies = json.loads((ROOT / 'src/data/seed/73.json').read_text())
esc = lambda value: escape(str(value), quote=True)
name = '《芥子》第 73 期'
ALLOWED = {'p', 'strong', 'em', 'br', 'blockquote', 'ol', 'ul', 'li', 'b', 'div', 'a', 'figure', 'img', 'i'}


def https(url):
    parts = urlsplit(url)
    if parts.scheme != 'https' or not parts.hostname or parts.username or parts.password:
        raise ValueError(f'Unexpected source link: {url}')
    return esc(url)


def page(title, content):
    return f'''<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="zh-Hant" xml:lang="zh-Hant"><head><meta charset="UTF-8"/><title>{esc(title)}</title><link rel="stylesheet" href="book.css" type="text/css"/></head><body>{content}</body></html>'''


images = {}
chapters = []
for item in index:
    key, title = str(item['id']), item['title']
    author = item.get('author') or item.get('publisher')
    byline = f'<p>{esc(author)}</p>' if author else ''
    if key in bodies:
        frag = html.fragment_fromstring(bodies[key], create_parent='div')
        for child in list(frag.iterdescendants()):
            if child.tag not in ALLOWED:
                raise ValueError(f'Unexpected element in {key}: {child.tag}')
            old = dict(child.attrib)
            child.attrib.clear()
            if child.tag == 'img':
                source = old['src']
                cached = assets[source]['name']
                if Path(cached).name != cached or not cached.endswith('.jpg'):
                    raise ValueError('Unexpected cache filename')
                if cached not in images:
                    with Image.open(args.images / cached) as image:
                        image = image.convert('RGB')
                        image.thumbnail((880, 880))
                        encoded = io.BytesIO()
                        image.save(encoded, format='JPEG', quality=63, optimize=True, progressive=True)
                        images[cached] = encoded.getvalue()
                child.set('src', 'images/' + cached)
                child.set('alt', old.get('alt') or '原刊附圖：' + title)
            if child.tag == 'a':
                https(old['href'])
                child.set('href', old['href'])
            if child.tag == 'i':
                child.tag = 'em'
        text = ''.join(etree.tostring(child, encoding='unicode') for child in frag)
    elif item.get('summary'):
        text = f'<p><strong>轉載摘要</strong></p><p>{esc(item["summary"])}</p>'
    else:
        raise ValueError(f'Unclassified entry: {key}')
    follow = f'<p><a href="{https(item["sourceUrl"])}">{"前往原文閱讀全文" if key not in bodies else "查看原刊文章"}</a></p>'
    if item.get('publisherUrl'):
        follow += f'<p><a href="{https(item["publisherUrl"])}">前往刊載來源</a></p>'
    for link in item.get('relatedLinks', []):
        follow += f'<p><a href="{https(link["url"])}">{esc(link["label"])}</a></p>'
    chapters.append((key, title, page(title, f'<main><header><h1>{esc(title)}</h1>{byline}</header>{text}<footer>{follow}</footer></main>')))

toc = '<nav epub:type="toc" id="toc"><h1>本期目錄</h1><ol><li><a href="intro.xhtml">本期說明</a></li>'
toc += ''.join(f'<li><a href="article-{key}.xhtml">{esc(title)}</a></li>' for key, title, _ in chapters) + '</ol></nav>'
intro = f'<main><h1>{name}</h1><p>天主教中華基督神修小會北美分會</p><p>原刊日期：2026 年 10 月 31 日。</p><p>共 {len(index)} 則：{len(bodies)} 篇站內原刊、{len(index)-len(bodies)} 則轉載摘要。轉載全文請連線開啟原文。</p><p><a href="https://ccsc.chuudino.chatgpt.site/publications/seed/73/read">在小會網站連續閱讀</a></p></main>'
item_xml = ''.join(f'<item id="a{key}" href="article-{key}.xhtml" media-type="application/xhtml+xml"/>' for key, _, _ in chapters)
item_xml += ''.join(f'<item id="i{i}" href="images/{path}" media-type="image/jpeg"/>' for i, path in enumerate(images))
spine = ''.join(f'<itemref idref="a{key}"/>' for key, _, _ in chapters)
opf = f'''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="pub-id" version="3.0" xml:lang="zh-Hant" prefix="rendition: http://www.idpf.org/vocab/rendition/#">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="pub-id">urn:uuid:cf7ac7b6-3f97-57e7-87b8-4bf6d0b28818</dc:identifier><dc:title>{name}</dc:title><dc:language>zh-Hant</dc:language><dc:publisher>天主教中華基督神修小會北美分會</dc:publisher><meta property="dcterms:modified">2026-12-11T03:00:00Z</meta><meta property="rendition:layout">reflowable</meta></metadata>
<manifest><item id="intro" href="intro.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/><item id="style" href="book.css" media-type="text/css"/>{item_xml}</manifest><spine><itemref idref="intro"/>{spine}</spine></package>'''
container = '<?xml version="1.0" encoding="utf-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
style = 'body{line-height:1.8;margin:5%;overflow-wrap:break-word}h1{line-height:1.35}p{margin:0 0 1em}figure{margin:1.2em 0}img{max-width:100%;height:auto}footer{margin-top:2em}'
args.output.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(args.output, 'w') as book:
    def put(path, data, compression=ZIP_DEFLATED):
        book.writestr(ZipInfo(path, (2026, 12, 11, 0, 0, 0)), data, compression)
    put('mimetype', 'application/epub+zip', ZIP_STORED)
    put('META-INF/container.xml', container)
    put('EPUB/book.opf', opf)
    put('EPUB/book.css', style)
    put('EPUB/intro.xhtml', page('本期說明', intro))
    put('EPUB/nav.xhtml', page('本期目錄', toc))
    for key, _, chapter in chapters:
        put(f'EPUB/article-{key}.xhtml', chapter)
    for path, data in images.items():
        put('EPUB/images/' + path, data, ZIP_STORED)
with ZipFile(args.output) as book:
    assert book.testzip() is None
    assert len(chapters) == 39 and len(bodies) == 28
print(f'{args.output}: {len(chapters)} entries, {len(images)} offline images, {args.output.stat().st_size} bytes')
