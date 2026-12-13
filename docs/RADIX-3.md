# Radix 3: de medir execução a formar um baixista excelente

Proposta de 2026-12-13, depois do Radix 2 (5 fases publicadas). Saiu de 4 agentes em paralelo
(pedagogia e aprendizado motor, tecnologia de áudio e IA, hábito de longo prazo, musicalidade de
estúdio), cruzados e filtrados pelo que roda num PWA sem servidor. Nada aqui foi testado com o aluno.

## O diagnóstico (onde o Radix 2 é ingênuo)

1. **Mede execução e chama de aprendizado.** Nota e ms a cada take criam dependência da guia: o
   desempenho sobe na sessão e some dias depois. Nada testa se o drill ficou: sem clique, em outro
   andamento, em outro tom, 2 dias depois.
2. **Mede acerto, nunca decisão.** O excelente se distingue pelo que escolhe: nota, espaço, dinâmica,
   quando não tocar. O app só confere a nota escrita.
3. **Groove contra o clique, não contra a banda.** Feel é relação com bateria e percussão. No samba
   a 2ª semicolcheia senta atrasada; no gospel o baixo senta atrás do bumbo. O app mede o bolso, mas
   não sabe onde o estilo pede que ele esteja nem toca com alguém que reage.
4. **Som quase não é treinado.** Duração da nota, consistência de ataque, ruído de corda solta e
   trastejo são o que o contratante ouve primeiro.
5. **Motivação extrínseca demais.** XP, combos e recordes viram ruído em semanas para um adulto
   avançado. Ele larga por novidade esgotada, platô invisível, treino sem consequência no mundo real e
   solidão, e não por falta de ponto.

## As fases

| Fase | O que muda | Viável sem servidor |
|---|---|---|
| **1. Aprender de verdade** | Treino que fica, não só desempenho do dia | alta, barato |
| **2. A banda viva** | Tocar com alguém que reage, e decidir em tempo real | alta a média |
| **3. Som** | Duração, ataque, ruído, trastejo | alta a média |
| **4. Palco e pessoas** | Treino com consequência real e alguém que vê | alta |
| **5. Professor no bolso** | Voz entre takes e laudo de IA no celular | média, depende de chave |

### 1. Aprender de verdade

- **Feedback em faixa e em esvanecimento:** o app só comenta o que sai da sua faixa pessoal (±1,5
  desvio-padrão do seu histórico). Com o tempo, takes "cegos": a nota só aparece depois que você diz
  como acha que foi (1 toque de 1 a 5). Mede a **calibração** (o quanto sua percepção bate com a
  medida); quanto melhor, menos número o app mostra.
- **Teste frio:** 2 e 7 dias depois, o drill volta sem aviso, sem preparo, com ±10% de andamento e
  outro tom. O drill só fica "dominado" se passar frio. O app mostra a queda entre o dia do treino e
  o teste frio, que é a ilusão de fluência medida.
- **Sessão intercalada:** um modo de 15 min em rodízio de 3 a 4 itens, troca a cada 90 s, com um
  parâmetro mudando (tom, andamento, feel, corda). Se o desempenho desabar depois da troca, a dose cai.
- **Autonomia:** toda semana você escolhe 1 entre 3 focos propostos e pode vetar um drill com motivo.
  "Dia ruim" troca a sessão por 5 min ou tocar livre, e ainda conta para a semana firme. Modo "sem
  nota". O treinador pode ser firme, gentil ou silencioso.
- **Corpo:** check-in de 10 s depois da sessão (mão, antebraço, ombro: ok, pesado, dor). Dois
  "pesado" seguidos trazem sessão leve; "dor" bloqueia drills de velocidade. Não é diagnóstico.
- **Higiene:** XP vira um número discreto, sem combos; treinador com 1 mensagem útil por dia.

### 2. A banda viva

- **Baterista que escuta:** bateria e percussão reais (os sons que o app já tem) num motor que
  reage ao seu pocket. Modos:
  - **segue:** o groove acompanha você;
  - **empurra:** puxa 5 a 15 ms à frente, para quem arrasta;
  - **pergunta e resposta:** ele faz 2 compassos, você responde;
  - **dropout:** a bateria some 2 compassos e o app mede o quanto você derivou.

  A nota continua medida contra o clique fixo; o modo é de treino.
- **Pocket por estilo, contra a bateria:** o app mede onde o baixo senta em relação ao bumbo, à
  caixa e ao surdo, e não só ao clique. Exercício "atrás de propósito" e "na frente de propósito" (±15
  a 25 ms pedidos). Os alvos por estilo (o atraso do samba, o laid-back do gospel) são hipótese até um
  professor ou uma gravação de referência confirmar.
- **Cifra cega:** progressão original sorteada (ii-V-I, blues, ciclo de dominantes, samba-canção), com
  o acorde revelado 1 compasso antes e depois só 1 tempo antes. Níveis: só tônica; tônica, quinta e
  aproximação; walking livre. Mede se a nota do 1 é do acorde, se a aproximação resolve e se você
  não parou.
- **Conversa e espaço:**
  - você só toca nos respiros do solista;
  - fill de 1 compasso só no fim da frase de 4;
  - "metade das notas": a mesma levada com 50% da densidade.

  Mede a densidade e as notas que caíram fora do respiro.
- **3 intenções:** a mesma cifra 3 vezes (esparso, melódico, empurrando). O app confronta a intenção
  com a densidade, a dinâmica e a duração medidas. A/B cego de dois takes seus antes de ver os números.

### 3. Som

- **Laboratório de som:** 16 notas iguais com alvo de duração (staccato, 50%, tenuto, até o próximo
  ataque). Mede:
  - a variância do ataque em dB;
  - a duração real;
  - o ruído entre notas (corda solta ressoando);
  - o brilho (centróide), com meta que você define.

  Compara dedo, palheta e polegar no mesmo trecho.
- **Trastejo e vazamento, do seu baixo:** um classificador pequeno treinado com takes que você mesmo
  marca ("trastejou aqui"). Ele funciona porque é um aluno e um baixo, e não generaliza.
- **Segunda opinião neural:** CREPE-tiny ou Basic Pitch rodando depois do take (ONNX no navegador),
  só onde o YIN teve dúvida: nota B grave, ghost, slide. Entra só se o `testar-real` mostrar ganho.

### 4. Palco e pessoas

- **Palco:** o projeto com data vira um evento real (ensaio, show, gravação, jam) com setlist de 3 a 8
  músicas. O plano da semana sai dele: música fraca vira drill. Mostra a prontidão por música como
  faixa, não como nota. Depois do evento, retrospectiva e próximo palco. Frase de identidade
  ("sou um baixista que...") na abertura, revista a cada temporada.
- **Alguém vê:** cartão semanal em imagem (semana firme, melhor take, meta da próxima) pelo
  compartilhar do celular, para um parceiro ou professor, sempre voluntário. "Mandar para o
  professor" com o pacote do take e uma pergunta.
- **Progresso lento visível:**
  - takes-âncora no 1º dia da temporada, regravados na semana 12, lado a lado;
  - mediana de 4 semanas em vez de nota do dia;
  - gráfico de variabilidade caindo.

  Com 3 semanas sem mudança, o app troca o tipo de estímulo em vez de cobrar.
- **Novidade planejada:** cada temporada com uma restrição criativa. Uma semana livre a cada 4. Uma
  temporada leve a cada 3.

### 5. Professor no bolso

- **Voz entre takes:** voz do sistema em pt-BR, só quando você para de tocar, com fone.
- **Laudo de IA no celular:** a API do Claude chamada direto do navegador com a sua própria chave,
  guardada só no aparelho. Manda só números agregados, nunca áudio nem vídeo. Custa centavos por
  laudo e não funciona sem internet. Decisão sua: a chave no celular é um risco pequeno, mas real.
- **Mão no vídeo:** MediaPipe Hand no navegador, depois do take, para ver alternância de dedos e
  estabilidade da mão esquerda. Só depois de uma prova de conceito: o braço do baixo esconde os
  dedos.

**Descartado por ora:** AR e WebXR (não ajudam baixo), relógio e wearable (o navegador não alcança),
LLM local (1 a 2 GB, lento num Android médio).

## Recomendação

O maior risco agora não é faltar recurso: é construir mais sem uso real. Nenhum take de verdade foi
gravado ainda, e os limiares da avaliação continuam validados só com som sintético. Ordem sugerida:

1. **Fase 1 agora** (barata, ataca a ilusão de progresso) **junto com 2 a 3 semanas de uso real.**
2. **Fase 2** com os números reais em mãos: é o salto mais empolgante e o que mais diferencia o
   Radix de qualquer app de baixo.
3. Fases 3, 4 e 5 conforme o que os dados mostrarem.

## Não verificado

- Nenhuma ideia foi testada com o aluno.
- Os alvos de pocket por estilo são hipótese.
- O ganho do pitch neural sobre o YIN no baixo é desconhecido.
- O MediaPipe Hand com o braço do baixo na frente é incerto.
- A latência de saída por Bluetooth inviabiliza o baterista que reage; ele pede fone com fio ou
  interface USB.

## Feito (2026-12-13)

As 5 fases entraram de uma vez, a pedido do aluno, antes do uso real. Estado `VERSAO` 6 (migração cria
`aprender`, `banda`, `som`, `palco` e agenda o teste frio dos drills já dominados).

1. **Aprender de verdade** (`js/aprender.js`): take cego (1 em 3, vira 1 em 2 quando a percepção acerta;
   Perfil > Take cego), calibração, faixa pessoal (±1,5 dp dos 12 últimos takes), teste frio em +2 e +7 dias
   (8% mais lento e +2 semitons; depois no BPM meta e −2), status "consolidado", rodízio de 4 drills e 12
   takes (`#rodizio`), escolha da semana entre 3, veto com motivo, check-in de corpo (dois "pesado" ou "dor":
   plano de 15 min sem exame). **Ficou de fora:** XP discreto sem combos e treinador com 1 mensagem por dia
   (mexe no jogo inteiro; decidir com os dados de uso).
2. **Banda viva** (`js/banda.js`, `#banda`): baterista segue / empurra / pergunta e resposta / dropout, com bolso
   pedido (no tempo, ±20 ms) medido contra a grade, a bateria e o bumbo/caixa; cifra cega (ii-V-I, blues, ciclo
   de dominantes, samba-canção em tom sorteado; acorde 1 compasso ou 1 tempo antes; 3 níveis); conversa
   (respiros do solista, fill no 4º, metade das notas); 3 intenções com A/B cego.
3. **Som** (`js/som.js`, `#som`): 16 notas, duração real (até −20 dB), variação de ataque, ruído entre notas,
   centroide; comparação dedo/palheta/polegar; trastejo por vizinhos mais próximos sobre as marcas do aluno.
   **Adiado:** pitch neural (só com ganho medido no `testar-real`).
4. **Palco e pessoas** (`js/palco.js`, `#palco`): evento com data e setlist (prontidão 1-5), retrospectiva,
   frase de identidade, cartão da semana (imagem 1080×1350 por Web Share), âncora da temporada (semana 1 e
   12), platô (mediana de 4 semanas), restrição criativa por temporada.
5. **Professor no bolso** (`js/laudo.js`, `#laudo`): laudo de IA com a chave da API do próprio aluno, guardada
   só no aparelho; vai um resumo em números. A voz entre takes já existia. **Adiado:** mão pela câmera no
   celular (o `maos.py` do estúdio cobre no PC).

Verificado no navegador com baixo simulado (oscilador): take cego, teste frio, rodízio, cifra cega (100% das
tônicas), lab de som (duração medida bate com a tocada), palco e cartão. **Não verificado:** tudo com baixo de
verdade; baterista reagindo com fone com fio; a chamada real à API do laudo (o carregamento do SDK pelo esm.sh
não foi testado aqui).
