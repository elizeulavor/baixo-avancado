# Estúdio no PC (Radix 2, fase 4)

O que o celular não faz: refazer a análise com calma, comparar com uma referência nota a nota,
separar o baixo de uma mistura e olhar mão e postura no vídeo. Script: `scripts/estudio.mjs`;
comando do Claude: `/estudio`. Teste: `node scripts/testar-estudio.mjs` (só ffmpeg).

## No celular

- **Vídeo junto** (chave no drill, "vídeo junto (câmera frontal)"): a câmera grava enquanto o take
  roda, no relógio do áudio (`js/video.js`). O vídeo não entra na nota. Guarda os 3 últimos.
- **Revisão:** no resultado, o vídeo com os piores momentos marcados (compasso, tempo, o quê); tocar
  num deles pula para 1 s antes. Alinhamento pelo relógio do app: 10 a 40 ms de erro, serve para ver,
  não para medir milissegundos.
- **Pacote do take** (botão "↗ Pacote do take"): `radix-<data>-<hora>-<drill>.wav` (o take inteiro, na
  taxa original), `.json` (drill, BPM, latência, o `esperado` e as `opcoes` exatas da avaliação, o
  resumo e as métricas) e o vídeo, se houver. No Android sai pelo compartilhar (Drive, WhatsApp); no PC
  vira download.

## No PC

`node scripts/estudio.mjs` processa tudo o que é novo em `entrada/`. Modos:

| Entrada | O que faz |
|---|---|
| pacote (`.json` + `.wav` [+ vídeo]) | refaz `avaliar()` com os mesmos argumentos do celular (a nota tem de bater; se não bater, o WAV ou a versão da análise mudou) |
| gravação + `--drill id --bpm N` | avalia contra a linha do drill; o início sai do primeiro ataque, sem latência: vale a regularidade, não pressa/atraso |
| gravação + `--ref outra` | alinha as duas sequências de notas (estilo DTW/Needleman-Wunsch: mesma nota 0, oitava 0,35, outra 1, pular 0,8), ajusta uma reta de tempo nos pares certos e dá notas erradas, faltando, a mais, andamento (%) e erro de cada nota |
| gravação + `--bpm N` | grade de semicolcheia ajustada à própria gravação: andamento real, deriva, bolso 1/e/&/a |
| `--separar` | baixo separado da mistura com HTDemucs antes (também na `--ref`) |

Saída em `relatorios/estudio/<nome>/` (fora do git): `dados.json`, `laudo.md` (rascunho com números),
`folha.html` e `momentos/` com, para cada um dos até 8 piores momentos, o espectrograma de 2 s (0 a
1200 Hz, áudio reamostrado a 2400 Hz para ter resolução no grave) e o quadro do vídeo.

**Mão e postura** (`scripts/estudio/maos.py`, MediaPipe Pose, 10 quadros/s): flexão de cada punho
(ângulo entre antebraço e mão; 0 = reto), % do tempo acima de 30°, inclinação dos ombros. 2D, na
imagem: depende da câmera; compare só vídeos gravados do mesmo jeito. É inferência.

**Dependências opcionais** (`--preparar` mostra, `--instalar` instala com pip --user, só com ok do
aluno): `demucs` (~2 GB com PyTorch), `mediapipe` e `opencv-python`. Sem elas, tudo menos separação e
mão funciona só com o ffmpeg. Basic Pitch e CREPE ficaram de fora: a altura sai do mesmo YIN do app
(`notasLivres` em `analise.js`), validado com baixo; trocar só se a comparação com referência mostrar
erro de altura que o YIN não pega.

## Limites

- O Claude não ouve. O laudo sai de números, espectrogramas e quadros.
- Pacote refeito no PC com nota diferente da do celular: não conclua sobre a nota.
- Separação do HTDemucs deixa artefatos que podem virar ataques falsos; olhe os extras com cuidado.
- B0 e E1 pelo microfone do celular: sobra harmônico, erro de oitava aparece (a comparação trata
  oitava à parte).
