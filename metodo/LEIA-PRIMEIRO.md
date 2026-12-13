# Método

## A ideia

Prática deliberada medida. Cada drill tem um critério numérico de aprovação. O aluno não "acha"
que está bom: o take passa ou não passa. O BPM só sobe quando passa.

## Estrutura

- **12 módulos em duas trilhas que andam juntas.** Trilha A: mão, tempo e groove (relógio interno,
  mão direita, mão esquerda, ghost notes, slap I e II). Trilha B: harmonia e linguagem (tétrades,
  escalas e modos, walking, Brasil, leitura e ouvido, improviso).
- **Módulo ativo** de cada trilha = o primeiro ainda não concluído. Concluído = todos os drills dominados.
- **Drill dominado** = aprovado no BPM meta em 2 dias diferentes.
- **Progressão:** aprovou no BPM atual, o próximo começa `passo` acima (ou abaixo, nos drills de
  tempo lento, onde a meta é mais devagar). Três reprovações no mesmo BPM no dia: o app manda
  descer 2 passos por 2 takes e voltar.

## Níveis, temporada e portfólio (Radix 2, fase 3)

- **Níveis R4 a R9** (`app/programa/curso.json`, lógica em `js/curso.js`): cada nível junta módulos das
  duas trilhas (R7 ganhou a7 Deslocamento e polirritmia; R8, b7 Choro e baixarias). Fecha com **exame**:
  3 peças sorteadas do nível (pelo menos uma de cada trilha), no BPM meta, aprovadas em sequência e com
  nota mínima (85 a 90). Errou uma, volta para a primeira. O exame abre a qualquer hora para o nível
  atual: é o **nivelamento**, quem passa pula o nível e os módulos dele contam como concluídos.
- **Temporada de 12 semanas**, começando na segunda. Semanas 1-5 e 7-11: um drill de foco por trilha
  (gira pelos drills do nível) que entra no plano antes dos outros. Semana 6: ensaio do exame no plano.
  Semana 12: exame. Depois da 12, ou de 60 dias fora, temporada nova. Passou no exame no meio: a
  temporada segue no nível seguinte.
- **Prova da semana:** o melhor take de cada semana (aprovado pesa mais, depois a nota) fica guardado
  para sempre em `#portfolio`, com áudio a 16 kHz, tempo, notas e dinâmica. **Rubrica dupla:** o aluno dá
  de 1 a 5 em som, groove e escolhas (o que o app não mede) e pode enviar o WAV com os números a um
  professor. No `/revisar`, peça essas notas: elas não vêm no backup do áudio, só em `curso.rubricas`.
- **Como eu penso** (Harmonia nas músicas): depois da resposta, cada acorde mostra a nota-alvo (3ª, e
  7ª nos tétrades), a escala que eu escolheria e o porquê, olhando o acorde seguinte. Regras em
  `progmus.js` (`escolha`); é raciocínio de improvisador, não a única resposta.

## Braço pessoal (Radix 2, fase 5)

Mapa > Braço pessoal (`app/js/braco.js`): o braço em pé, em perspectiva, com 4 camadas medidas:

- **precisão:** cada nota dos takes de drills com tablatura, na corda e casa escritas (erro = errada ou
  faltou; ±ms das certas). Só entra take com metade das notas casadas ou mais. Casa com menos de 3
  notas fica sem cor;
- **leitura:** tempo de leitura da pauta (relâmpago e corrida) por altura, pintado em toda casa que dá a nota;
- **busca:** tempo para achar a nota no Jogo do braço quando a corda é pedida;
- **cobertura:** quantas notas de take caíram em cada casa.

Tocar numa casa escolhe a região de 5 casas em volta; "Gerar o drill" cria `braco-p<casa inicial>` com
as 8 notas mais fracas da região (todas as camadas somadas), sobe e desce em colcheias, 60 a 100 BPM.
Fica em `estado.braco.drills` (fora do `programa.json`, módulo virtual "Braço pessoal"); gerar de novo
a mesma região mantém o id e o progresso. No `/revisar`, `estado.braco.pos["A:7"] = {n, e, dv}` mostra
onde o aluno erra no braço.

## Radix 3: aprender de verdade, banda, som, palco, laudo

- **Teste frio:** drill dominado volta em 2 e 7 dias, sem aviso, em outro tom e andamento. Passou nos dois:
  consolidado. No /revisar, a queda entre o melhor take do treino e o frio é a ilusão de fluência.
- **Take cego:** `historico[].au` é a nota que o aluno se deu (1-5); `estado.aprender.calib` guarda a
  calibração. Erro médio alto = o aluno não ouve o próprio take; isso vem antes de subir BPM.
- **Vetos** (`estado.aprender.vetos`) e **escolha da semana** (`escolhas`): leia o motivo. Veto "dói" é assunto
  de corpo, não de motivação. **Corpo** (`corpo`): dois "pesado" ou uma "dor" deixam o plano leve.
- **Banda** (`estado.banda.sessoes`), **som** (`estado.som.labs`, `rotulos`) e **palco** (`estado.palco`) entram
  no backup. A chave da API do laudo não entra (fica só no aparelho).

## Plano do dia (montado pelo app)

| Minutos | Itens |
|---|---|
| 20 | aquecimento, principal A, principal B, groove do dia (3 jogos curtos), revisão |
| 30 | + leitura ou ditado do dia |
| 45 | + um terceiro drill principal |
| 60+ | + desafio do módulo |

- **Aquecimento** gira entre os drills marcados `"aquecimento": true`.
- **Principal** = drill não dominado do módulo ativo com menor progresso (empate: o mais esquecido).
  Com temporada, o **foco da semana** de cada trilha vem antes, se ainda não estiver dominado.
- **Exame** entra no plano nas semanas 6 e 12 da temporada, ou quando todos os módulos do nível estão concluídos.
- **Revisão** = drill dominado treinado há mais tempo, no BPM meta (revisão espaçada).
- **Leitura e ditado** mudam todo dia (semente = data). Ninguém decora.
- **Presença** = 5 min de prática ou qualquer etapa feita (o plano mínimo conta como dia).
  **Semana firme** = 4 dias com presença; fechou com 3, um treino na segunda ou terça conserta.
  A tela nunca mostra sequência zerada (quebra exposta derruba a volta). A sequência diária de 80%
  segue só por baixo, para conquistas e escudos.
- **Volta sem culpa** (`js/habito.js`): 1 a 2 dias vazios, bônus de 100 XP ao voltar; 3 a 9, plano
  mínimo; 10 a 59, recalibração e plano de 20 min por 7 dias; 60+, temporada nova com nivelamento.
- **Dia 0** (`#comeco`): frase "se... então", hora e dias, projeto com data, nivelamento. Começa em
  20 min; no dia 8, com 4+ dias de presença, o app pergunta se sobe para 30.
- **Energia do dia:** baixa vira plano mínimo, alta soma 15 min.

## Critérios padrão (avançado)

| Medida | Padrão | Observação |
|---|---|---|
| Regularidade do tempo (desvio-padrão dos ataques) | ≤ 12 ms | profissional fica entre 5 e 10 ms |
| Pressa/atraso médio | ≤ 10 ms | só conta com latência calibrada ou clique ouvido na gravação |
| Notas certas | ≥ 95% | classe de altura (oitava é avisada à parte) |
| Notas faltando | ≤ 5% | ghost notes não detectadas não contam |
| Notas a mais | ≤ 10% | corda solta soando, ruído, nota extra |

Cada drill pode apertar ou afrouxar em `criterios` e `dinamica` (ver `formato-drill.md`).

## Como o aluno usa

1. Abre o app (lembrete do calendário no horário marcado).
2. Hoje: segue os cartões. Cada drill: ouvir o modelo (opcional), gravar o take, ler os números.
3. Uma vez por semana: Ajustes > Exportar progresso, e solta o arquivo em `entrada/` para o `/revisar`.

## O que o treinador (você) faz no /revisar

- Lê o backup. Para cada drill com takes na semana: BPM de início e fim, taxa de aprovação, notas.
- Aponta **onde trava**: drill com 10+ takes sem subir, ou aprovação < 30%.
- Aponta **padrões nas dicas** (ex.: "e" sempre atrasado, pausas sujas, dinâmica oscilando).
- Decide e aplica: apertar critério de quem passa fácil, dividir drill travado em um drill ponte,
  mudar o passo de BPM. Valida, empacota, publica de novo se o aluno quiser.
- Escreve `relatorios/AAAA-MM-DD.md`: 10 linhas no máximo, números e próximos passos.

Arquivos do método: `formato-drill.md` (como escrever drills), `avaliacao.md` (o que cada número
mede e os limites do microfone), `erros-e-licoes.md` (o que já deu errado).
