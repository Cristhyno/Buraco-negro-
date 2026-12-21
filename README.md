
Simulação aproximada do buraco negro




Autoria: Ciber-E (Cristino)

Simulação de um buraco negro com disco de acreção, lente gravitacional, efeito Doppler, campo de estrelas e troca contínua de cores. A cena inteira é calculada por ray marching: para cada pixel, um raio sai da câmera, é curvado pela gravidade do buraco negro e acumula a luz do disco ao cruzar o plano de acreção.

O projeto tem duas implementações do mesmo efeito:

- Web (WebGL puro), interativa, em tempo real.
- Python (numpy), que gera imagem PNG ou animação GIF.

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `buraco-negro-amarelo-3-1.html` | Estrutura da página e CSS |
| `buraco-negro.js` | Shader (física da luz), paletas, câmera, zoom e interação |
| `buraco_negro.py` | Versão alternativa em Python |

Os arquivos `.html` e `.js` devem ficar na mesma pasta.

## Dependências

Versão web: nenhuma. O projeto usa a API WebGL do navegador diretamente e não importa three.js.

Versão Python: Python 3.8 ou superior, numpy e Pillow.

```
pip install numpy pillow
```

Observação sobre o three.js: como o código não o utiliza, não é preciso baixá-lo para rodar este projeto. Se você precisar dele para integrar a outro projeto, o pacote é o `three`:

- npm: `npm install three`
- Releases oficiais: https://github.com/mrdoob/three.js/releases
- Site e documentação: https://threejs.org

## Como usar a versão web

1. Coloque os dois arquivos, `.html` e `.js`, na mesma pasta.
2. Abra `buraco-negro-amarelo-3-1.html` no navegador.

Se preferir um servidor local:

```
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000/buraco-negro-amarelo-3-1.html`.

Controles:

- Arrastar com mouse ou dedo: gira a câmera.
- Roda do mouse ou pinça com dois dedos: zoom.
- Clique ou toque no centro do buraco negro: abre a página definida em `PAGINA_URL`.

### Configurações

Ficam no começo da parte de configuração de `buraco-negro.js`:

| Constante | Padrão | Função |
| --- | --- | --- |
| `PAGINA_URL` | `pagina.html` | Página aberta ao clicar no centro |
| `ABRIR_EM_NOVA_ABA` | `false` | `true` abre em outra aba |
| `TEMPO_FIXA` | `8` | Segundos parado em cada cor |
| `TEMPO_TRANSICAO` | `3` | Segundos de transição entre cores |
| `RS_JS` | `0.8` | Raio do horizonte usado na área de clique; deve ser igual a `RS` no shader |
| `CAM_DIST` | `26` | Distância inicial da câmera |
| `ZOOM_MIN`, `ZOOM_MAX` | `2.2`, `60` | Limites do zoom |
| `SCALE` | `0.7` | Fator de resolução. Menor é mais rápido, maior é mais nítido |
| `PALETAS` | 6 paletas | Cores: externa, média e quente. A primeira é o amarelo original |

Para mudar o tamanho do horizonte de eventos, altere `const float RS` dentro de `FRAGMENT_SHADER` e o mesmo valor em `RS_JS`.

## Como usar a versão Python

Imagem única:

```
python3 buraco_negro.py
```

Gera `buraco-negro.png` com 640x360.

Opções:

| Opção | Padrão | Função |
| --- | --- | --- |
| `--largura` | 640 | Largura em pixels |
| `--altura` | 360 | Altura em pixels |
| `--tempo` | 0.0 | Instante da animação em segundos; define a cor e o giro do disco |
| `--yaw` | 0.0 | Ângulo horizontal da câmera, em radianos |
| `--pitch` | 0.16 | Ângulo vertical da câmera, em radianos |
| `--distancia` | 26.0 | Distância da câmera |
| `--saida` | automático | Nome do arquivo de saída |
| `--animar` | 0 | Duração em segundos; se maior que zero, gera GIF |
| `--fps` | 12 | Quadros por segundo do GIF |

Exemplos:

```
python3 buraco_negro.py --largura 1280 --altura 720 --tempo 12 --saida azul.png
python3 buraco_negro.py --animar 6 --fps 12 --largura 480 --altura 270
```

Uso como biblioteca:

```python
from buraco_negro import renderizar, salvar_imagem

imagem = renderizar(largura=800, altura=450, tempo=5.0, yaw=0.8, pitch=0.2)
salvar_imagem("saida.png", imagem)
```

`renderizar` devolve um array numpy de formato `(altura, largura, 3)` com valores de 0 a 255. O parâmetro `cores` aceita três cores RGB (externa, média, quente) com valores de 0 a 1; se omitido, as cores são calculadas a partir de `tempo`.

## Diferenças entre as versões

A versão Python reproduz o mesmo algoritmo do shader: mesma câmera, mesma curvatura do raio, mesmo disco, mesmas paletas e mesmo mapeamento de cores. Por ser executada na CPU e gerar quadros isolados, não tem interação, zoom ou área de clique. Pequenas diferenças de ruído e das estrelas em relação ao navegador são esperadas, porque a GPU e a CPU calculam funções como `sin` com precisão diferente.

## Licença e autoria

Autor: Ciber-E (Cristino).
