"""Puts the project field (src/field.js, field.css, field_content.json) into the Work view of the built site.

build.py calls apply(html) as its last step. It can also run on the committed file, without the original source:

  python3 src/integrate_field.py          # updates ../index.html in place; safe to run again
"""
import json, pathlib, re

HERE = pathlib.Path(__file__).parent
CSS_TAG, JS_TAG = '<style id="hn-field-css">', '<script id="hn-field-js">'

FIELD = """<div id="fx" data-nt>
    <section class="s-matter">
      <div class="ctl"><div class="wrap"><div class="set" id="fx-lens" role="group"></div></div></div>
      <div id="fx-field"><div id="fx-sky" aria-hidden="true"><canvas id="fx-cv"></canvas></div><div class="wrap"><div id="fx-stage"></div></div><p id="fx-hint"></p><button id="fx-pau"></button></div>
    </section>
    <section class="s-space" aria-live="polite" hidden><div class="wrap" id="fx-out"></div></section>
    <dialog id="fx-dlg"></dialog>
  </div>
  <div class="wrap" id="fx-list" style="padding-top:48px;padding-bottom:96px" hidden>
    <div class="ctrl">"""


def once(html, old, new):
    assert html.count(old) == 1, f"expected once, found {html.count(old)}: {old[:80]}"
    return html.replace(old, new)


def apply(html):
    css = (HERE / "field.css").read_text(encoding="utf8")
    content = json.dumps(json.loads((HERE / "field_content.json").read_text(encoding="utf8")), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    js = (HERE / "field.js").read_text(encoding="utf8").replace("/*FIELD_CONTENT*/", content)
    # drop an earlier copy, so that this can run again
    html = re.sub(re.escape(CSS_TAG) + r".*?</style>\n", lambda m: "", html, flags=re.S)
    html = re.sub(re.escape(JS_TAG) + r".*?</script>\n", lambda m: "", html, flags=re.S)
    if 'id="fx"' not in html:
        a = html.index("function work(){"); b = html.index("function workBind(){", a)
        work = html[a:b]
        work = once(work, '<section class="phead s-energy">', '<section class="phead phead-w s-energy">')
        work = once(work, '<div class="wrap" style="padding-top:48px;padding-bottom:96px">\n    <div class="ctrl">', FIELD)
        html = html[:a] + work + html[b:]
        html = once(html, " window.initMeaning && initMeaning();", " window.initMeaning && initMeaning(); window.initField && initField();")
    html = once(html, "</head>", CSS_TAG + "\n" + css + "</style>\n</head>")
    i = html.rindex("</body>")
    return html[:i] + JS_TAG + "\n" + js + "</script>\n" + html[i:]


if __name__ == "__main__":
    f = HERE.parent / "index.html"
    f.write_text(apply(f.read_text(encoding="utf8")), encoding="utf8")
    print("index.html updated")
