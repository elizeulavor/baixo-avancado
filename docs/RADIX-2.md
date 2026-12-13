# Radix 2: projeto

Proposta para aprovação, 2026-12-13. Saiu de quatro pesquisas em paralelo: cursos avançados (SBL,
Berklee Online, vermus, Open Studio, ArtistWorks, TalkingBass, BassBuzz), ciência do hábito contra o
"começo e largo", análise de áudio e vídeo de nível professor, e visual e tecnologia. Nada aqui foi
construído ainda. O aluno ainda não começou a usar o app, então não há progresso a proteger, mas a
regra continua: mudou o estado, sobe `VERSAO` em `estado.js` e escreve a migração.

## O problema que manda no projeto

O aluno é intermediário superior ou avançado e o histórico dele é começar e largar. Portanto, a ordem
de prioridade é: **1) fazer voltar todo dia, 2) medir como professor, 3) impressionar.** O visual
futurista serve às duas primeiras, não o contrário.

## 1. Estrutura do curso (o que os melhores fazem)

| Ideia | De onde vem | Como fica no Radix |
|---|---|---|
| Níveis fechados por prova de performance | SBL Players Path (9 níveis, prova final por nível) | **Níveis R4 a R9.** Cada um fecha com um exame de 2 ou 3 peças com nota mínima medida pelo app. Teste de nivelamento na entrada para pular o que já domina. |
| Ciclos de 12 semanas, 1 tema por semana, projeto no meio e no fim | Berklee Online (Jazz Bass, R&B Bass) | **Temporadas de 12 semanas** com começo numa segunda-feira. Semana 6: projeto do meio. Semana 12: tune completa gravada. |
| Entrega semanal gravada sobre base | Berklee (vídeo + PDF toda semana) | **Prova da semana:** o app separa o melhor take, com 3 números, e guarda no portfólio. |
| Resposta do professor em vídeo, pública para a turma | ArtistWorks Video Exchange | **Rubrica dupla:** o que o app mede (tempo, notas, dinâmica) e o que o aluno ou um professor julga (som, groove, escolha). |
| "Como eu penso" a escolha da escala | vermus (Thiago Espirito Santo) | Em cada acorde das progressões: as opções e o porquê da escolha, não só a escala certa. Nota de acorde antes de escala (ordem TalkingBass). |
| Partitura sincronizada ao vídeo | Open Studio Living Notation | Partitura viva sincronizada ao replay do take. |
| Linhagem por mestre | Berklee R&B, Open Studio | Lições "à maneira de" Jamerson, Ray Brown, Luizão Maia, Arismar: ensinam a tirar de ouvido, sem reproduzir linha protegida. |
| Sessão guiada de roteiro fechado | Open Studio, BassBuzz | Aquecer, foco, aplicar, gravar. Nada de cardápio livre. |

Os 12 módulos e 69 drills atuais continuam, com os mesmos ids. Eles passam a ser distribuídos nos
níveis e nas temporadas. Os tópicos novos são: deslocamento rítmico, tocar à frente, atrás e no
centro, métricas ímpares, polirritmia 3:2 e 4:3, modulação métrica, rearmonização pelo baixo, rhythm
changes, choro (baixarias), maracatu, frevo, samba-jazz e chorus de solo sobre a forma.

## 2. Contra o "começo e largo" (com evidência)

| # | Mecanismo | Evidência |
|---|---|---|
| 1 | **Nunca falhar dois dias seguidos.** Depois de uma falta, a tela diz "ontem ficou vazio, hoje 5 min valem em dobro". A sequência zerada nunca aparece. | Megaestudo com 61 mil pessoas em academias: bônus por voltar depois de faltar, +27% (Milkman, Wharton). |
| 2 | **Semanas firmes** (4 ou mais dias) no lugar da sequência diária. Conserto em até 48 h. | Sequência quebrada derruba o engajamento; a possibilidade de consertar reduz o dano (Silverman e Barasch, 2023). |
| 3 | **5 minutos contam como dia.** Presença e meta separadas. Hoje o app exige 80% do plano. | Duolingo separou meta de sequência e ganhou +3,3% de retenção no dia 14. |
| 4 | **Frase "se... então"** no primeiro dia: gatilho, lugar e plano para o dia ruim. Aparece na tela inicial e no calendário. | Meta-análise com 94 testes, d = 0,65 (Gollwitzer). |
| 5 | **Projeto com data** (6 a 10 semanas). A barra começa com o que ele já domina. | Gradiente de meta (Kivetz). |
| 6 | **Prova da semana para uma pessoa real.** Clipe de 30 a 60 s com 3 números. | Relatório semanal a um amigo (Matthews): efeito modesto, mas real. |
| 7 | **Volta sem culpa por tempo de ausência:** 3 dias, oferece 5 min; 10 dias, recalibração curta e plano de 20 min por uma semana; 60 dias, temporada nova com nivelamento e o antes e depois preservado. | |
| 8 | **Ouvir o próprio progresso** depois de cada take: este take contra o de duas semanas atrás, e o recorde pessoal. | Recompensa imediata prevê persistência (Woolley e Fishbach). |
| 9 | **O herói é o número real** (ms de desvio, BPM limpo, Elo de ouvido), com curva de 8 semanas. XP fica secundário. | Recompensa tangível mina a motivação intrínseca (Deci, Koestner e Ryan, 1999). |
| 10 | **Prontidão:** um toque antes de começar ("energia baixa, ok, alta") ajusta o tamanho do plano. Dificuldade para ~85% de acerto. | |

O que o app não pode fazer: mostrar zero em vermelho, mandar notificação que cobra (máximo 1 por dia
e silêncio depois de 2 ignoradas), começar com plano de 45 a 60 min, ter ranking com estranhos.

Primeiros 14 dias:

- **Dia 0:** nivelamento de 10 min, que vira o primeiro "antes", mais a frase "se... então", o projeto e a pessoa da prova da semana.
- **Dias 1 a 4:** 20 min, e 5 min já contam.
- **Dia 5:** primeiro antes e depois.
- **Dia 8:** o app pergunta se ele quer subir para 30 min.
- **Dia 14:** o primeiro `/revisar` com o backup.

Como medir se funcionou, pelo backup: dias ativos por semana, tempo até voltar depois de uma falta e uso do plano mínimo.

## 3. Análise de professor (áudio e vídeo)

Limite de partida: **o Claude não ouve.** Nem a API nem o Claude Code recebem áudio. O professor-IA
trabalha com números, quadros de vídeo e espectrogramas, e o timbre continua sendo julgado pelo ouvido
do aluno.

**Pré-requisito físico:** com o fone no NUX e a base tocando por Bluetooth, o celular não ouve o baixo.
O caminho sério é uma **interface de áudio USB-C** classe compatível ligada ao celular (o Chrome para
Android a aceita como microfone). Ela melhora muito a leitura das notas graves e acaba com a latência
variável do Bluetooth (150 a 300 ms).

**Camada 1, ao vivo no celular** (JS puro, custo de CPU quase zero, prioridade máxima):

- bolso por posição da semicolcheia (1, e, &, a);
- empurra ou segura por tempo do compasso;
- razão de swing e a deriva dela;
- bolso contra a bateria da base;
- duração e articulação (corta cedo, deixa soar, abafamento);
- ghost notes e acentos;
- regularidade do ataque e do timbre nota a nota.

**Camada 2, depois do take no celular** (opcional):

- vídeo gravado junto do áudio, no mesmo relógio;
- reconhecimento de mão e corpo (MediaPipe), rodando num worker: postura, ângulo do punho (alerta de tendinite) e altura dos dedos (economia);
- revisão com os erros marcados na linha do tempo;
- exportação de um "pacote do take" (WAV, vídeo e números).

**Camada 3, estúdio no PC** (`scripts/estudio.mjs` + Claude):

- separação do baixo numa mistura (HTDemucs);
- transcrição (Basic Pitch) e afinação fina (CREPE);
- comparação com uma referência nota a nota (DTW);
- mão no vídeo inteiro a 30 a 60 fps;
- folha com os piores momentos.

O Claude escreve um laudo com o minuto e o compasso de cada problema, separando o que foi medido do que foi inferido.

Por último e experimental: qual dedo em qual casa pelo vídeo (ainda é tema de pesquisa). Pontos cegos
conhecidos: o B0 e o E1 pelo microfone do celular (sobra o harmônico e aparece erro de oitava).

## 4. Visual e tecnologia

**Linguagem:** painel de instrumento e telemetria (Teenage Engineering, Push 3, F1, Territory Studio,
Whoop). O ouro é sinal, não decoração: ouro é acerto ou o que vem agora, fogo é desvio, violeta é a
segunda trilha, o resto é cinza estrutural. **O sismógrafo do logo é a gramática:** toda transição e
todo gráfico seguem linha calma, golpe √ e vibração que decai. O movimento é de mola amortecida, como
uma corda. Duas distâncias de leitura: durante o take, só o que se lê a 1,5 m com o baixo no colo.

**Telas:**

1. **Cockpit (Hoje).** A linha do logo vira o pulso real dos últimos 7 dias. Um número dominante, três medidores finos e o plano com o botão "armar".
2. **Take ao vivo, a telemetria.** A onda rola com o "agora" a 70% da largura. Cada ataque acende acima (adiantado) ou abaixo (atrasado) da faixa dourada do bolso. As notas seguintes vêm da direita. Sem texto.
3. **Laudo.** Os pontos voam da tela ao vivo para a constelação (View Transition). Três anéis se fecham. Replay com cursor e partitura viva.
4. **Braço 2.5D.** Escala em perspectiva com mapa de calor dos erros e da lentidão de leitura. Tocar numa região gera o drill.
5. **Mapa da temporada.** Constelação: nível, módulos e drills, com portões e pré-requisitos.
6. **Arena de groove.** Anel de 16 semicolcheias. Cada nota marca o ângulo real e o bolso é um arco dourado.
7. **Leitura corrida.** Pauta rolando, com o tempo de leitura por compasso.
8. **Portfólio.** Sismograma de meses, provas semanais e antes e depois sobrepostos.

Recompensa: vibração `√`, uma amostra real curta e o golpe incandescente. Nunca durante a gravação,
porque o microfone capta.

**Stack:** continua vanilla e sem build (a regra do `CONTINUIDADE.md`).

- **Canvas 2D em OffscreenCanvas num worker** para o que é ao vivo (take e groove): o AudioWorklet manda os ataques direto para o worker de desenho.
- **SVG** para o que é estático (partitura, laudo, gráficos).
- **WebGL leve (OGL, copiado em `app/vendor/`)** só para o braço e a constelação, e só se o CSS 3D não bastar. WebGPU fica de fora: o suporte ainda é irregular no Android.
- **Orçamento de desempenho:**
  - 4 ms de desenho por quadro no take;
  - nada de blur animado;
  - menos de 60 KB de JS por tela, carregado sob demanda;
  - modo foco a 30 fps.

## 5. Fases

| Fase | Entrega | Por que nessa ordem |
|---|---|---|
| **1. Voltar todo dia** (feito, 2026-12-13) | Novo sistema visual (cores, tipografia, movimento), cockpit, plano mínimo de 5 min, semanas firmes, volta sem culpa, frase "se... então", projeto com data, nivelamento do dia 0 | Ataca o problema número 1 antes de qualquer outra coisa |
| **2. Telemetria do take** (feito, 2026-12-13; canvas no thread principal, sem worker por enquanto) | Tela ao vivo em canvas, camada 1 de análise (bolso por subdivisão, swing, articulação, ghost), laudo com anéis e antes e depois | O núcleo de "professor". Mexe em `analise.js`: obriga os 3 testes |
| **3. Curso de verdade** (feito, 2026-12-13; conteúdos novos: a7 e b7, o resto dos tópicos fica para depois) | Níveis R4 a R9 com exames, temporadas de 12 semanas, prova da semana, mapa em constelação, "como eu penso" nas progressões, conteúdos novos | Estrutura de longo prazo depois que o hábito pegar |
| **4. Vídeo e estúdio** (feito, 2026-12-13; MediaPipe roda no PC, não no celular; Basic Pitch e CREPE trocados pelo YIN do app) | Gravação de vídeo, MediaPipe no celular, pacote do take, `scripts/estudio.mjs` com Demucs, Basic Pitch e DTW, laudo com minuto e compasso | Depende da interface USB e de takes reais |
| **5. Braço 2.5D e leitura corrida** (feito, 2026-12-13; CSS 3D sobre SVG, sem WebGL; leitura corrida sem relógio, por compasso) | Mapa do braço pessoal e leitura infinita | Brilho final, com dados acumulados |

Cada fase termina publicada e usável. Nenhuma fica pela metade.

## Não verificado

- **Desempenho:** ainda não medido num Android médio. Por isso o protótipo da tela ao vivo é o primeiro teste da fase 2.
- **Precisão da análise:** nenhuma das bibliotecas de análise (MediaPipe, Basic Pitch, CREPE, Demucs) foi testada neste projeto. A precisão nas notas graves é desconhecida.
- **Origem da evidência:** os dados de retenção vêm de exercício físico, estudo acadêmico e idiomas, não de música. Apps de música não publicam esses números.
- **Cursos pagos:** o conteúdo interno pago (lições do SBL, rubricas da Berklee) não foi visto. O vermus é uma ferramenta de harmonia por assinatura, não um curso.
