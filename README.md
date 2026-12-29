# Simulador de Apartamento

Visita em 3D a um apartamento de dois quartos, em escala, para testar cores e móveis antes de comprar.

**Site:** https://natamuniz.github.io/SimuladorApartamento/

## O que dá para fazer

- Andar pelos 8 ambientes, ou ver tudo em maquete e em planta.
- Trocar entre 10 paletas prontas e 3 projetos com tintas Suvinil.
- Montar uma paleta com 5 cores, com busca por nome, código ou família.
- Alternar entre dia e noite.
- Copiar a lista de cores com códigos, RGB e áreas aproximadas.
- Escolher entre o modo leve, padrão no celular, e o modo com mais detalhes.

## Rodar no computador

O site é estático e não precisa de instalação. Ele precisa ser aberto por um servidor local, porque os módulos JavaScript não carregam direto do arquivo:

```bash
python3 -m http.server 8000
```

Depois, abra http://localhost:8000.

O Three.js 0.170.0 vem do jsDelivr e as fontes vêm do Google Fonts, então é preciso ter internet.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Página, painel de personalização e textos |
| `visor.js` | Câmeras, luz e navegação |
| `apto.js` | Paredes, pisos e móveis do apartamento |
| `quarto.js` | Quarto de casal, materiais e texturas |
| `paletas.js` | As 13 opções prontas e a paleta personalizada |
| `suvinil.json` | Catálogo de cores: nome, código, hex e família |
| `img/` | Imagem de cada ambiente em cada paleta |

## Publicar uma alteração

Todo envio para a branch `main` atualiza o site em alguns minutos.

## Aviso

Projeto pessoal e independente, sem vínculo com a Suvinil nem com as outras marcas citadas. Nomes e códigos das cores pertencem às respectivas marcas e aparecem só como referência. Os tons na tela são aproximados.

Os dados de cores vêm do catálogo público da Suvinil, a partir da cópia em [NatzPineapple/webape](https://github.com/NatzPineapple/webape).

As medidas foram tiradas de uma planta comercial. Confirme tudo na obra antes de comprar.
