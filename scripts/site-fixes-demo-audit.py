import json
from pathlib import Path
from html.parser import HTMLParser
class Audit(HTMLParser):
    def __init__(self):
        super().__init__(); self.h1=0; self.p=0; self.ld=False; self.schemas=[]
    def handle_starttag(self, tag, attrs):
        self.h1 += tag=='h1'; self.p += tag=='p'
        if tag=='script': self.ld=dict(attrs).get('type')=='application/ld+json'
    def handle_endtag(self, tag):
        if tag=='script': self.ld=False
    def handle_data(self, data):
        if self.ld:
            try: self.schemas.append(json.loads(data))
            except ValueError: pass
def creative(value):
    if isinstance(value,list): return any(map(creative,value))
    if not isinstance(value,dict): return False
    t=value.get('@type',[])
    return ('CreativeWork' in (t if isinstance(t,list) else [t])) or any(creative(v) for v in value.values())
files=list(Path('out/creative-demos').rglob('index.html'))
failures=[]
for f in files:
    audit=Audit(); audit.feed(f.read_text())
    if not (audit.h1 and audit.p and any(map(creative,audit.schemas))): failures.append(str(f))
result={'demosScanned':len(files),'h1ParagraphCreativeWorkPassed':len(files)-len(failures),'failures':failures}
Path('reports/aeo/site-fixes-demo-audit.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result))
assert not failures
crawl=json.loads(Path('reports/aeo/site-fixes-crawl-after.json').read_text())
print(json.dumps({'noH1':[r['url'] for r in crawl['rows'] if r['h1']==0], 'noJsonLd':[r['url'] for r in crawl['rows'] if not r['ld_types']]},indent=2))
