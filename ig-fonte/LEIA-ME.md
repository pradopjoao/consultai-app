# Fonte dos carrosséis

Esta pasta é o que permite montar carrossel novo sem depender de ninguém.

```
ig-fonte/
  c01.html          carrossel tipográfico, sem foto. Exemplo completo
  c07.html          carrossel com foto. Exemplo completo
  c07/              as três fotos do c07
  montar.js         HTML -> PNG 1360x1700 -> JPEG 1080x1350
```

## Como montar

```bash
npm install playwright sharp     # só na primeira vez
node ig-fonte/montar.js c07
```

Sai em `ig/c07/slide-1..9.jpg`, que é o que a rotina de publicação serve e a Meta busca.

## Os dois exemplos cobrem tudo

**`c01.html`** é o caso sem foto: capa tipográfica D com trama de pulso, slide de passos com numeração grande, bloco de dois lados em duas cores, painel teal cheio, fecho em teal. Seis tratamentos visuais diferentes em nove slides.

**`c07.html`** é o caso com foto: capa com véu teal, foto em painel arredondado no meio, mito e verdade com painel escuro, e CTA com foto.

Carrossel novo nasce copiando um dos dois e trocando o conteúdo. **Não redesenhe do zero.**

## O que não pode mudar no montar.js

A receita foi aferida contra um export original do canvas de Design e bate em **98,6% dos pixels**. Cada passo tem motivo:

| Passo | Por quê |
|---|---|
| viewport 340x425 com `deviceScaleFactor: 4` | sai 1360x1700. Trocar por `transform: scale(4)` desloca o texto 1 a 2 px |
| injetar `text-wrap:balance` nos títulos | sem isso a quebra de linha muda e o título fica errado |
| esperar `document.fonts.status === 'loaded'` | capturar antes disso rende fonte de sistema |
| esperar todas as imagens com `naturalWidth > 0` | senão sai quadro cinza no lugar da foto |
| zerar `border-radius` e `box-shadow` antes de capturar | o Instagram não tem canto arredondado |
| JPEG qualidade 90, `chromaSubsampling: 4:4:4` | a API só aceita JPEG, e a subamostragem borra o coral do texto |

## Depois de montar

1. Commitar `ig/cNN/slide-1..9.jpg` e o `cNN.html` em `ig-fonte/`.
2. Em `fila-instagram.json`, preencher a `legenda` e virar `"pronto": true`.
3. Atualizar o `CLAUDE.md` do artifact com o tema entregue.

Enquanto `pronto` for `false`, a rotina não publica naquele dia e registra o aviso no `/api/health`. **Nunca publica pela metade.**
