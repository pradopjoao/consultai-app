#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Gera ig-fonte/cNN.html a partir da ficha ig-fonte/cNN.json, com o mesmo CSS do
c07.html e o esqueleto de 9 slides da skill instagram-consultai.

Uso:   python3 ig-fonte/gerar.py 04          (le ig-fonte/c04.json)
Depois: node ig-fonte/montar.js c04           (gera ig/c04/slide-1..9.jpg)

As fotos ficam em ig-fonte/cNN/foto-capa.jpg, foto-meio.jpg, foto-final.jpg.
Ficha de exemplo: ig-fonte/c04.json. Criado em 09/12/2026.
"""
import sys, os, json
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = open(os.path.join(REPO, 'ig-fonte', 'c07.html'), encoding='utf-8').read()
HEAD = base[:base.index('<body>') + len('<body>')]

LOGO_BRANCO = '<svg width="30" height="30" viewBox="0 0 120 120" fill="none"><rect x="14" y="16" width="92" height="74" rx="22" fill="#fff"/><path d="M34 86 L34 104 L52 86 Z" fill="#fff"/><polyline points="26,55 45,55 54,38 64,72 73,55 96,55" fill="none" stroke="#15A39A" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="99" cy="27" r="16" fill="#FF6B4A"/><path d="M99 19 v16 M91 27 h16" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>'
def logo_cor(px=26): return f'<svg width="{px}" height="{px}" viewBox="0 0 120 120" fill="none"><rect x="14" y="16" width="92" height="74" rx="22" fill="#15A39A"/><path d="M34 86 L34 104 L52 86 Z" fill="#15A39A"/><polyline points="26,55 45,55 54,38 64,72 73,55 96,55" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="99" cy="27" r="16" fill="#FF6B4A"/><path d="M99 19 v16 M91 27 h16" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>'
TICK = '<span class="tick"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></span>'
PLUS = '<span class="tick" style="background:#FF6B4A"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>'
ALERTA = '<span class="tick" style="background:#FF6B4A"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l9 15.5H3z"/></svg></span>'
def rod(n): return f'<div class="rod"><span class="wm">Consultaí</span><span class="cnt"><b>{n}</b> / 9</span></div>'
def item(txt, icone=TICK, coral=False, small=False):
    st = ' style="background:rgba(255,107,74,.09)' + (';padding:11px 15px"' if small else '"') if coral else (' style="padding:11px 15px"' if small else '')
    fs = ' style="font-size:13.5px"' if small else ''
    return f'<div class="item"{st}>{icone}<span class="t"{fs}>{txt}</span></div>'

def capa_foto(nn, foto, pos, h, sub, tom, final=False, cta_txt=None, n=1, tam=None, forte=False):
    if tom == 'teal':
        # forte: foto com rosto grande no meio do quadro. O veu escurece mais cedo
        # para o titulo branco nao cair sobre pele clara.
        g = ('rgba(12,74,82,.10) 0%,rgba(12,74,82,.50) 34%,rgba(12,74,82,.86) 58%,rgba(12,74,82,.96) 100%' if forte
             else 'rgba(21,163,154,.06) 0%,rgba(21,163,154,.42) 44%,rgba(12,74,82,.93) 100%')
        veu = (f'<div class="veu" style="background:linear-gradient(180deg,{g})"></div>'
               '<div class="veu" style="inset:0 0 auto 0;height:100px;background:linear-gradient(180deg,rgba(12,74,82,.42) 0%,rgba(12,74,82,0) 100%)"></div>')
        logo = f'<div class="logo">{LOGO_BRANCO}<span class="wm" style="color:#fff">Consult<span style="color:#FFB4A2">aí</span></span></div>'
        hc, acc, pc, rodc, cntc, cntb = '#fff', '#FFB4A2', 'rgba(255,255,255,.9)', '#fff', 'rgba(255,255,255,.55)', '#FFB4A2'
    else:  # veu claro: rgba(241,251,249) .00 -> .52 -> .98, scrim branco no topo
        veu = ('<div class="veu" style="background:linear-gradient(180deg,rgba(241,251,249,0) 0%,rgba(241,251,249,.52) 48%,rgba(241,251,249,.98) 100%)"></div>'
               '<div class="veu" style="inset:0 0 auto 0;height:100px;background:linear-gradient(180deg,rgba(255,255,255,.72) 0%,rgba(255,255,255,0) 100%)"></div>')
        logo = f'<div class="logo">{logo_cor(30)}<span class="wm">Consult<span style="color:#FF6B4A">aí</span></span></div>'
        hc, acc, pc, rodc, cntc, cntb = '#0C4A52', '#15A39A', '#14333A', '#0C4A52', 'rgba(12,74,82,.42)', '#FF6B4A'
    corpo = (f'<div style="position:relative"><h2 class="h" style="font-size:{tam or (27 if final else 30)}px;color:{hc}">{h.replace("[", f"<span style=\"color:{acc}\">").replace("]", "</span>")}</h2>'
             f'<p class="p" style="color:{pc};margin-top:11px;font-size:{14.5 if final else 15}px">{sub}</p></div>')
    if final:
        fim = (f'<div class="rod" style="padding-top:18px"><span class="wm" style="color:{rodc}">Consultaí</span>'
               f'<span class="cnt" style="color:{cntc}"><b style="color:{cntb}">9</b> / 9</span></div>')
    else:
        fim = f'<div class="cta"><span class="t" style="color:{hc}">Arraste para o lado</span><span class="b">→</span></div>'
    return (f'<div class="c" id="s{n}" style="padding-bottom:42px">'
            f'<img src="c{nn}/{foto}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:{pos}">'
            f'{veu}{logo}<div style="flex:1"></div>{corpo}{fim}</div>')

def segunda(h, painel):
    return (f'<div class="c" id="s2"><div class="bolha" style="right:-46px;top:-46px;width:150px;height:150px;background:rgba(21,163,154,.08)"></div>'
            f'<div class="logo">{logo_cor()}<span class="wm">Consult<span style="color:#FF6B4A">aí</span></span></div>'
            f'<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:16px;position:relative">'
            f'<h2 class="h" style="font-size:28px">{h.replace("[", "<span style=\"color:#15A39A\">").replace("]", "</span>")}</h2>'
            f'<div class="painel"><p class="p">{painel}</p></div></div>{rod(2)}</div>')

def jogo(icone_path, kick, h, painel):
    return (f'<div class="c" id="s3"><div class="bolha" style="left:-40px;bottom:-40px;width:130px;height:130px;background:rgba(21,163,154,.08)"></div>'
            f'<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px;position:relative">'
            f'<div class="chip"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#15A39A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{icone_path}</svg></div>'
            f'<div><div class="kick">{kick}</div><h3 class="h" style="font-size:25px;margin-top:9px">{h}</h3></div>'
            f'<div class="painel"><p class="p">{painel}</p></div></div>{rod(3)}</div>')

def lista(n, kick, h, itens, coral=False):
    kc = ' style="color:#FF6B4A"' if coral else ''
    its = ''.join(item(t, PLUS if coral else TICK, coral) for t in itens)
    return (f'<div class="c" id="s{n}"><div class="kick"{kc}>{kick}</div><h3 class="h" style="font-size:24px;margin-top:9px">{h}</h3>'
            f'<div style="flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:11px;position:relative;margin-top:6px">{its}</div>{rod(n)}</div>')

def painel_slide(n, kick, h, painel, coral=False):
    kc = ' style="color:#FF6B4A"' if coral else ''
    return (f'<div class="c" id="s{n}"><div class="bolha" style="right:-46px;bottom:-46px;width:150px;height:150px;background:rgba(21,163,154,.08)"></div>'
            f'<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:16px;position:relative">'
            f'<div><div class="kick"{kc}>{kick}</div><h3 class="h" style="font-size:25px;margin-top:9px">{h}</h3></div>'
            f'<div class="painel"><p class="p">{painel}</p></div></div>{rod(n)}</div>')

def foto_meio(nn, kick, h, pos, texto):
    return (f'<div class="c" id="s5"><div class="kick">{kick}</div><h3 class="h" style="font-size:22px;font-weight:700;margin-top:11px">{h}</h3>'
            f'<div style="position:relative;margin-top:14px;flex:1;min-height:0;border-radius:18px;overflow:hidden">'
            f'<img src="c{nn}/foto-meio.jpg" style="width:100%;height:100%;object-fit:cover;object-position:{pos};display:block"></div>'
            f'<p class="p" style="font-size:13.5px;margin-top:12px;position:relative">{texto}</p>'
            f'<div class="rod" style="padding-top:14px"><span class="wm">Consultaí</span><span class="cnt"><b>5</b> / 9</span></div></div>')

def mito(mito_txt, verdade):
    return (f'<div class="c" id="s7"><div class="bolha" style="right:-46px;top:-46px;width:150px;height:150px;background:rgba(21,163,154,.08)"></div>'
            f'<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:15px;position:relative">'
            f'<div><div class="kick" style="color:#FF6B4A">MITO</div><h3 class="h" style="font-size:23px;margin-top:9px">"{mito_txt}"</h3></div>'
            f'<div style="background:#0C4A52;border-radius:18px;padding:18px 20px;position:relative">'
            f'<div style="font-family:Poppins,sans-serif;font-weight:700;font-size:11px;letter-spacing:.16em;color:#8FE3D8;margin-bottom:8px">VERDADE</div>'
            f'<p class="p" style="color:#fff">{verdade}</p></div></div>{rod(7)}</div>')

def resumo(kick, h, itens):
    its = ''
    for t, tipo in itens:
        ic = {'ok': TICK, 'mais': PLUS, 'alerta': ALERTA}[tipo]
        its += item(t, ic, coral=(tipo != 'ok'), small=True)
    return (f'<div class="c" id="s8"><div class="kick">{kick}</div><h3 class="h" style="font-size:24px;margin-top:9px">{h}</h3>'
            f'<div style="flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:9px;position:relative;margin-top:4px">{its}</div>{rod(8)}</div>')

RELOGIO = '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>'
ICONES = {
    'relogio': RELOGIO,
    'cadeado': '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    'coracao': '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
    'alerta': '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    'calendario': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    'pergunta': '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.8 1c0 1.7-2.3 2-2.3 3.5M12 17h.01"/>',
    'documento': '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    'casa': '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
}

def montar_slides(f):
    nn, tom = f['carrossel'], f['tom']
    out = []
    for i, s in enumerate(f['slides'], 1):
        t = s['tipo']
        if t == 'capa':
            out.append(capa_foto(nn, s.get('foto', 'foto-capa.jpg'), s.get('pos', '60% 35%'), s['h'], s['sub'], tom,
                                 tam=s.get('tam'), forte=s.get('forte', False)))
        elif t == 'segunda':
            out.append(segunda(s['h'], s['painel']))
        elif t == 'jogo':
            out.append(jogo(ICONES[s.get('icone', 'relogio')], s.get('kick', 'POR QUE IMPORTA'), s['h'], s['painel']))
        elif t == 'lista':
            out.append(lista(i, s['kick'], s['h'], s['itens'], coral=s.get('coral', False)))
        elif t == 'painel':
            out.append(painel_slide(i, s['kick'], s['h'], s['painel'], coral=s.get('coral', False)))
        elif t == 'foto_meio':
            out.append(foto_meio(nn, s['kick'], s['h'], s.get('pos', '50% 50%'), s['texto']))
        elif t == 'mito':
            out.append(mito(s['mito'], s['verdade']))
        elif t == 'resumo':
            out.append(resumo(s.get('kick', 'SALVE PARA LEMBRAR'), s['h'], [tuple(x) for x in s['itens']]))
        elif t == 'final':
            out.append(capa_foto(nn, s.get('foto', 'foto-final.jpg'), s.get('pos', '60% 35%'), s['h'], s['sub'], tom,
                                 final=True, n=9, tam=s.get('tam'), forte=s.get('forte', False)))
        else:
            sys.exit('tipo de slide desconhecido: ' + t)
    if len(out) != 9:
        sys.exit('a ficha tem %d slides, o esqueleto pede 9' % len(out))
    return out

if __name__ == '__main__':
    nn = sys.argv[1].lstrip('c')
    ficha = json.load(open(os.path.join(REPO, 'ig-fonte', 'c%s.json' % nn), encoding='utf-8'))
    slides = montar_slides(ficha)
    html = HEAD + '\n' + '\n\n'.join(slides) + '\n\n</body>\n</html>\n'
    if '\u2014' in html.split('<body>')[1]:
        sys.exit('PAROU: travessao no texto dos slides')
    for pasta_foto in set(x.split('"')[0] for x in html.split('src="c%s/' % nn)[1:]):
        if not os.path.exists(os.path.join(REPO, 'ig-fonte', 'c%s' % nn, pasta_foto)):
            sys.exit('PAROU: falta a foto ig-fonte/c%s/%s' % (nn, pasta_foto))
    open(os.path.join(REPO, 'ig-fonte', 'c%s.html' % nn), 'w', encoding='utf-8').write(html)
    print('gravado ig-fonte/c%s.html, 9 slides' % nn)
