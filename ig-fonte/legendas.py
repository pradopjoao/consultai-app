#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Confere e grava a legenda de um carrossel em fila-instagram.json, pelas regras
da skill instagram-consultai: gancho ate 125 caracteres, 3 a 5 hashtags, uma CTA
so e a do dia da semana, sem travessao, sem preco, sem CTA de isca.

Uso: python3 ig-fonte/legendas.py NN arquivo_da_legenda.txt
Sai com erro e nao grava se alguma regra falhar. Criado em 09/12/2026.
"""
import sys, os, re, json, io
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CTA_DO_DIA = {'salvamento': ['salva aqui'], 'envio': ['manda pra'], 'perfil': ['link está na bio', 'link na bio']}
TODAS = ['salva aqui', 'manda pra', 'link está na bio', 'link na bio']
ISCA = ['marca um amigo', 'comenta sim', 'dois toques', 'compartilha se', 'segue para a parte']

def conferir(item, L):
    erros = []
    g = L.split('\n')[0]
    if len(g) > 125: erros.append('gancho com %d caracteres (max 125)' % len(g))
    n = len(re.findall(r'#\w+', L))
    if not 3 <= n <= 5: erros.append('%d hashtags (3 a 5)' % n)
    if '—' in L: erros.append('travessao')
    if 'R$' in L: erros.append('preco')
    low = L.lower()
    ctas = sum(low.count(c) for c in TODAS)
    if ctas != 1: erros.append('%d CTAs (precisa ser 1)' % ctas)
    if not any(c in low for c in CTA_DO_DIA[item['cta']]): erros.append('CTA do dia (%s) ausente' % item['cta'])
    isca = [i for i in ISCA if i in low]
    if isca: erros.append('CTA de isca: %s' % isca)
    if 'Consultaí, consulta online com médico.' not in L: erros.append('assinatura ausente')
    return erros, len(g), n

if __name__ == '__main__':
    nn, arq = sys.argv[1].lstrip('c'), sys.argv[2]
    L = io.open(arq, encoding='utf-8').read().strip()
    p = os.path.join(REPO, 'fila-instagram.json')
    fila = json.load(io.open(p, encoding='utf-8'))
    item = next(x for x in fila if x['carrossel'] == nn)
    erros, g, n = conferir(item, L)
    if erros:
        sys.exit('PAROU c%s: ' % nn + '; '.join(erros))
    for k in range(1, item['slides'] + 1):
        if not os.path.exists(os.path.join(REPO, 'ig', 'c' + nn, 'slide-%d.jpg' % k)):
            sys.exit('PAROU c%s: falta ig/c%s/slide-%d.jpg' % (nn, nn, k))
    item['legenda'] = L; item['pronto'] = True
    io.open(p, 'w', encoding='utf-8').write(json.dumps(fila, ensure_ascii=False, indent=2) + '\n')
    print('c%s %s pronto: gancho %d caracteres, %d hashtags, CTA %s' % (nn, item['data'], g, n, item['cta']))
