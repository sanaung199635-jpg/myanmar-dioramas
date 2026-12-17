"""Give every stylesheet and script of a page a version in its address.

GitHub Pages lets browsers keep files for ten minutes, so after an update a visitor could get
the new page with the old stylesheet. With ?v=<hash of the files> the page and its files always
belong together. Run this before committing a change to a page:

    python tools/stamp.py
"""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ['bagan-diorama', 'taunggyi-diorama', 'mandalay-diorama', 'lashio-diorama', 'naypyidaw-diorama', 'myeik-diorama', 'myitkyina-diorama', 'shwedagon-diorama', 'tachileik-diorama', 'mawlamyine-diorama', 'myawaddy-diorama', 'muse-diorama', 'rih-diorama', 'myanmar-map']

for name in PAGES:
    page = ROOT / name
    files = [page / 'style.css', *sorted((page / 'src').glob('*.js'))]
    digest = hashlib.sha256()
    # a page's data files count too: its scripts fetch them with the same ?v= (myanmar-map/src/geo.js)
    for f in [*files, *sorted((page / 'data').glob('*'))]:
        digest.update(f.name.encode())
        digest.update(f.read_bytes().replace(b'\r\n', b'\n') if f.suffix in ('.css', '.js', '.json') else f.read_bytes())
    v = digest.hexdigest()[:8]

    html = (page / 'index.html').read_text(encoding='utf-8')
    html = re.sub(r'((?:href|src)="\./(?:style\.css|src/[\w-]+\.js))(?:\?v=\w+)?"', rf'\1?v={v}"', html)

    # modules import each other by plain path; the import map sends those to the same version
    def remap(m):
        imports = json.loads(m.group(1))['imports']
        imports = {k: u for k, u in imports.items() if not k.startswith('./src/')}
        imports.update({f'./src/{f.name}': f'./src/{f.name}?v={v}' for f in files if f.suffix == '.js'})
        body = json.dumps({'imports': imports}, indent=2).replace('\n', '\n    ')
        return f'<script type="importmap">\n    {body}\n  </script>'

    html, n = re.subn(r'<script type="importmap">\s*(\{.*?\})\s*</script>', remap, html, flags=re.S)
    assert n == 1, f'{name}: import map not found'
    (page / 'index.html').write_text(html, encoding='utf-8', newline='\n')
    print(name, v)
