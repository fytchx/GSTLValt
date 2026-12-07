#!/usr/bin/env python3
"""Pack dist/ into one self-contained HTML file (dist-single/index.html).

Run after `npm run build`. Inlines the JS and CSS, turns every /assets/... image
the code references into a compressed WebP data URI, and adds an in-memory
localStorage fallback for sandboxed iframes where storage is blocked.
"""
import base64, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
OUT_DIR = os.path.join(ROOT, "dist-single")

html = open(os.path.join(DIST, "index.html"), encoding="utf-8").read()
js_rel = re.search(r'<script type="module"[^>]*src="([^"]+)"', html).group(1)
css_rel = re.search(r'<link rel="stylesheet"[^>]*href="([^"]+)"', html).group(1)
js = open(os.path.join(DIST, js_rel.lstrip("/")), encoding="utf-8").read()
css = open(os.path.join(DIST, css_rel.lstrip("/")), encoding="utf-8").read()

cache = {}
def data_uri(rel):
    if rel in cache:
        return cache[rel]
    path = os.path.join(DIST, rel.lstrip("/"))
    if not os.path.isfile(path):
        return None
    ext = os.path.splitext(path)[1].lower()
    if ext == ".svg":
        raw, mime = open(path, "rb").read(), "image/svg+xml"
    else:
        with tempfile.NamedTemporaryFile(suffix=".webp") as tmp:
            args = ["convert", path]
            if "/icons/" in rel or "/ui-icons/" in rel:
                args += ["-resize", "96x96>"]
            args += ["-quality", "80", tmp.name]
            subprocess.run(args, check=True)
            raw, mime = open(tmp.name, "rb").read(), "image/webp"
    uri = f"data:{mime};base64," + base64.b64encode(raw).decode()
    cache[rel] = uri
    return uri

pat = re.compile(r"(?:res:/)?/assets/[A-Za-z0-9_\-./]+\.(?:png|jpg|jpeg|svg|webp)")
def sub(text):
    return pat.sub(lambda m: data_uri(m.group(0).replace("res:/", "", 1)) or m.group(0), text)
js, css = sub(js), sub(css)

shim = """<script>
(function(){try{window.localStorage.getItem('x');}catch(e){
var m={};var s={getItem:function(k){return k in m?m[k]:null;},setItem:function(k,v){m[k]=String(v);},
removeItem:function(k){delete m[k];},clear:function(){m={};},key:function(i){return Object.keys(m)[i]||null;},
get length(){return Object.keys(m).length;}};
try{Object.defineProperty(window,'localStorage',{value:s,configurable:true});}catch(_){}}})();
</script>"""

js_safe = js.replace("</script", "<\\/script")
html = re.sub(r'<script type="module"[^>]*></script>', lambda _: shim + '<script type="module">' + js_safe + "</script>", html)
html = re.sub(r'<link rel="stylesheet"[^>]*>', lambda _: "<style>" + css + "</style>", html)
icon = data_uri("/icon.svg")
if icon:
    html = html.replace('href="/icon.svg"', f'href="{icon}"')

os.makedirs(OUT_DIR, exist_ok=True)
out = os.path.join(OUT_DIR, "index.html")
open(out, "w", encoding="utf-8").write(html)
print(f"wrote {out}: {os.path.getsize(out)/1e6:.2f} MB, {len(cache)} assets inlined")
missing = sorted(set(m for m in pat.findall(js)))
if missing:
    print("unresolved:", missing[:10], file=sys.stderr)
