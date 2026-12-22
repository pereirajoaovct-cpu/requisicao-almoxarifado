"""Gera o index.html do site a partir do modelo.

Uso (na pasta do repositório):  python3 fonte-site/construir.py
O endereço do App da Web do Apps Script fica em fonte-site/api.txt (uma linha).
"""
import base64, json, os

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
VENDOR = os.path.join(RAIZ, 'painel', 'app', 'src', 'vendor')
ler = lambda p: open(p, encoding='utf-8').read()

t = ler(os.path.join(AQUI, 'template.html'))
itens = json.load(open(os.path.join(AQUI, 'itens.json'), encoding='utf-8'))
logo = 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(AQUI, 'logo.jpg'), 'rb').read()).decode()
t = t.replace('__LOGO__', logo)
t = t.replace('__ITEMS__', json.dumps(itens, ensure_ascii=False).replace('<', '\\u003c'))
t = t.replace('__JSPDF__', ler(os.path.join(VENDOR, 'jspdf.umd.min.js')).replace('</script', '<\\/script'))
t = t.replace('__AUTOTABLE__', ler(os.path.join(VENDOR, 'jspdf.plugin.autotable.min.js')).replace('</script', '<\\/script'))
t = t.replace('__PDFREQ__', ler(os.path.join(RAIZ, 'painel', 'app', 'src', 'pdf-requisicao.js')))
api_txt = os.path.join(AQUI, 'api.txt')
api = ler(api_txt).strip() if os.path.exists(api_txt) else ''
assert api == '' or api.startswith('https://script.google.com/'), 'api.txt deve ter o endereço do App da Web'
t = t.replace("'__API__'", json.dumps(api))
open(os.path.join(RAIZ, 'index.html'), 'w', encoding='utf-8').write(t)
print('index.html gerado:', len(t), 'bytes; API:', api or '(sem envio)')
