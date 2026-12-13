// Harmonia nas músicas: o trecho no vídeo oficial (player do YouTube) e a pergunta "qual é a
// progressão?". As opções erradas são variações próximas da certa (um grau trocado, outra ordem,
// a progressão de outra música do mesmo tamanho), sorteadas com a semente da música.
import * as E from './estado.js';
import * as A from './audio.js';
import * as J from './jogo.js';
import * as Hm from './harmonia.js';
import * as P from './professor.js';
import {parseAcorde, rng} from './musica.js';

let H = null;
export const instalar = (h) => (H = h);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const POOL = {
	maior: ['I', 'ii', 'iii', 'IV', 'V', 'vi'],
	menor: ['i', '♭III', 'iv', 'v', 'V', '♭VI', '♭VII', 'IV'],
	jazz: ['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'II7', 'III7', 'VI7', '♭II7', 'viiø'],
};
const poolDe = (m) => (m.nivel >= 4 && m.graus.some((g) => /7|ø/.test(g)) ? POOL.jazz : m.graus.some((g) => /^i\b|♭/.test(g)) ? POOL.menor : POOL.maior);
export const progresso = () => (E.estado.progMus ??= {});
export const certa = (id) => !!progresso()[id]?.acertou;

export function opcoes(m, todas) {
	const R = rng(`prog-${m.id}`);
	const chave = (g) => g.join(' – ');
	const vistas = new Set([chave(m.graus)]);
	const out = [];
	const add = (g) => {
		const k = chave(g);
		if (!vistas.has(k) && out.length < 3) {
			vistas.add(k);
			out.push(g);
		}
	};
	// progressão de outra música do mesmo tamanho (a confusão mais realista)
	for (const o of todas.filter((x) => x.id !== m.id && x.graus.length === m.graus.length).sort(() => R() - 0.5)) if (R() < 0.6) add(o.graus);
	const pool = poolDe(m);
	for (let k = 0; k < 60 && out.length < 3; k++) {
		const g = [...m.graus];
		if (R() < 0.5) {
			// troca um grau por outro do mesmo vocabulário
			const i = Math.floor(R() * g.length);
			const alt = pool.filter((x) => x !== g[i]);
			g[i] = alt[Math.floor(R() * alt.length)];
		} else {
			// troca dois de lugar
			const i = Math.floor(R() * g.length), j = (i + 1 + Math.floor(R() * (g.length - 1))) % g.length;
			[g[i], g[j]] = [g[j], g[i]];
		}
		add(g);
	}
	const todasOp = [m.graus, ...out].map((g) => ({g, s: R()})).sort((a, b) => a.s - b.s).map((x) => x.g);
	return {lista: todasOp, certa: todasOp.findIndex((g) => chave(g) === chave(m.graus))};
}

// cartão da tela Ouvido
export function cartaoOuvido() {
	const pr = E.progressoes;
	if (!pr) return '';
	const feitas = pr.musicas.filter((m) => certa(m.id)).length;
	const prox = pr.musicas.find((m) => !certa(m.id));
	return `<h2>Harmonia nas músicas</h2>
	<a class="cartao desafio-dia entra" href="#progmus${prox ? `/${prox.id}` : ''}"><div><p class="peq">${feitas} DE ${pr.musicas.length} PROGRESSÕES</p><h3>${prox ? `${H.esc(prox.titulo)} · ${H.esc(prox.artista)}` : 'Todas identificadas'}</h3><p class="sub">O trecho no vídeo oficial: diga os graus.</p></div><span class="xp-tag">${prox ? '+20' : '✓'}</span></a>
	<a class="peq" href="#progmus">ver todas ›</a>`;
}

export function tela(id) {
	const pr = E.progressoes;
	if (!id) return lista(pr);
	const m = pr.musicas.find((x) => x.id === id);
	if (!m) return (location.hash = '#progmus');
	const {lista: ops, certa: iCerta} = opcoes(m, pr.musicas);
	const reg = progresso()[m.id];
	H.tela.innerHTML = `<a class="voltar" href="#progmus">‹ Harmonia nas músicas</a>
	<span class="etiqueta B">Nível ${m.nivel} · ${H.esc(pr.niveis.find((n) => n.n === m.nivel)?.titulo ?? '')}</span>
	<h1>${H.esc(m.titulo)}</h1><p class="sub">${H.esc(m.artista)} · ouça <b>${H.esc(m.trecho)}</b></p>
	<div class="video"><div id="yt"></div></div>
	<p class="peq" id="yt-status">Carregando o vídeo oficial (${H.esc(m.canal)})…</p>
	<div class="botoes"><button id="ini">↺ Do começo do trecho</button><button class="principal" id="play">▶</button><button id="mais5">+5 s</button></div>
	<h2>Qual é a progressão?</h2>
	<div class="opcoes-prog">${ops.map((g, k) => `<button class="opcao" data-k="${k}">${g.map((x) => H.esc(x)).join(' – ')}</button>`).join('')}</div>
	<div id="retorno"></div>
	${reg?.acertou ? `<p class="peq">Você já acertou esta em ${reg.acertou}.</p>` : ''}`;
	let player = null;
	H.carregarYT().then((YT) => {
		if (!$('#yt')) return;
		player = new YT.Player('yt', {
			videoId: m.yt, width: '100%', height: '100%',
			playerVars: {playsinline: 1, rel: 0, modestbranding: 1, start: m.inicio},
			events: {
				onReady: () => ($('#yt-status').textContent = `Vídeo oficial · ${m.canal}. Ouça o baixo primeiro: ele diz onde cada acorde está.`),
				onStateChange: (e) => $('#play') && ($('#play').textContent = e.data === 1 ? '❚❚' : '▶'),
				onError: () => ($('#yt-status').innerHTML = `O vídeo não abriu aqui. <a href="https://www.youtube.com/watch?v=${m.yt}&t=${m.inicio}" target="_blank" rel="noopener">Abrir no YouTube</a>.`),
			},
		});
	}).catch(() => ($('#yt-status').textContent = 'Sem internet: o vídeo precisa de conexão.'));
	H.aoSair(() => {
		try {
			player?.destroy();
		} catch {}
	});
	$('#play').onclick = () => player?.getPlayerState && (player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo());
	$('#ini').onclick = () => player?.seekTo && (player.seekTo(m.inicio, true), player.playVideo());
	$('#mais5').onclick = () => player?.seekTo && player.seekTo(player.getCurrentTime() + 5, true);
	let respondeu = false;
	$$('[data-k]').forEach((b) => (b.onclick = () => {
		if (respondeu) return;
		respondeu = true;
		const ok = Number(b.dataset.k) === iCerta;
		const r = (progresso()[m.id] ??= {tentativas: 0, acertou: null});
		r.tentativas++;
		let ev = [];
		if (ok && !r.acertou) {
			r.acertou = E.hoje();
			ev = J.bonus(20, `Progressão: ${m.titulo}`);
		}
		E.salvar();
		A.somUI(ok ? 'xp' : 'tique');
		$$('[data-k]').forEach((x) => {
			x.disabled = true;
			if (Number(x.dataset.k) === iCerta) x.classList.add('certa');
			else if (x === b) x.classList.add('errada');
		});
		const cifras = m.cifras ? ` · em ${m.tom}: ${m.cifras.join(' – ')}` : '';
		const fala = ok ? {tom: 'elogio', txt: `Isso: ${m.graus.join(', ')}.`} : {tom: 'correcao', txt: `Era ${m.graus.join(', ')}. ${m.explica.split('.')[0]}.`};
		$('#retorno').innerHTML = `<div class="metrica ${ok ? 'ok' : 'nok'}"><div class="topo-m"><span>${ok ? '✓ Certo' : '✗ Não era essa'}</span><b class="peq">${H.esc(m.graus.join(' – '))}</b></div><small>${H.esc(m.explica)}${H.esc(cifras)}</small></div>
		${P.escrito() ? `<div class="prof-inline"><b>Professor</b> ${H.esc(fala.txt)}</div>` : ''}
		${comoPenso(m)}
		<div class="botoes">${m.cifras ? '<button id="piano">▶ No piano</button><button id="groove">▶ Com groove</button>' : ''}${proxima(m) ? `<a class="botao principal" href="#progmus/${proxima(m).id}">Próxima música ›</a>` : '<a class="botao principal" href="#progmus">Todas ›</a>'}</div>`;
		if (!P.escrito()) setTimeout(() => P.dizer(fala.txt, fala.tom), 400);
		const acs = () => m.cifras.map((c) => parseAcorde(c.replace('♭', 'b')));
		$$('#piano').forEach((x) => (x.onclick = async () => {
			player?.pauseVideo?.();
			await A.preparar(Hm.GRUPOS);
			Hm.tocarAcordes(acs(), {timbre: 'piano', dur: 1.2});
		}));
		$$('#groove').forEach((x) => (x.onclick = async () => {
			player?.pauseVideo?.();
			await A.preparar(Hm.GRUPOS);
			Hm.tocar({alvo: acs(), orientador: [], estilo: m.estilo}, {timbre: 'groove', orientar: false});
		}));
		H.comemorar(ev, ok);
	}));
}
const proxima = (m) => {
	const ms = E.progressoes.musicas;
	return ms.find((x) => !certa(x.id) && x.id !== m.id) ?? null;
};
function lista(pr) {
	H.tela.innerHTML = `<a class="voltar" href="#ouvido">‹ Ouvido</a><h1>Harmonia nas músicas</h1>
	<p class="objetivo">Progressões que voltam o tempo todo na música. Ouça o trecho no vídeo oficial e escolha os graus. Dica: ache a tônica cantando a nota em que a música "descansa", depois siga o baixo.</p>
	${pr.niveis.map((n) => `<div class="cartao nivel-rep entra"><div class="topo-m"><div><span class="etiqueta B">Nível ${n.n}</span><h3>${H.esc(n.titulo)}</h3></div><b class="num">${pr.musicas.filter((m) => m.nivel === n.n && certa(m.id)).length}/${pr.musicas.filter((m) => m.nivel === n.n).length}</b></div><p class="sub">${H.esc(n.meta)}</p>
		${pr.musicas.filter((m) => m.nivel === n.n).map((m) => `<a class="drill-linha" href="#progmus/${m.id}"><span class="est ${certa(m.id) ? 'dom' : ''}">${certa(m.id) ? '✓' : '○'}</span><span>${H.esc(m.titulo)} <span class="peq">· ${H.esc(m.artista)}</span></span><span class="peq">${m.graus.length} acordes</span></a>`).join('')}</div>`).join('')}`;
}

// ---------- "Como eu penso" (Radix 2, fase 3) ----------
// Para cada acorde da progressão: a nota-alvo (nota de acorde antes de escala), a escala que eu
// escolheria e o porquê, olhando para o acorde seguinte. É raciocínio de improvisador, não regra.
const RAIZ = {I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11};
function lerGrau(g) {
	const r = /^(♭|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(maj7|7|ø|°)?$/.exec(g);
	if (!r) return null;
	const rom = r[2];
	const menor = rom === rom.toLowerCase();
	const suf = r[3] ?? '';
	return {g, alt: r[1] ?? '', rom: rom.toUpperCase(), menor, suf, dom: !menor && suf === '7', semi: (RAIZ[rom.toUpperCase()] + (r[1] === '♭' ? -1 : r[1] === '#' ? 1 : 0) + 12) % 12};
}
function escolha(a, prox, todos) {
	const id = a.alt + a.rom;
	const tonicaMenor = todos.some((x) => x && x.rom === 'I' && !x.alt && x.menor);
	const vaiTonicaMenor = prox && prox.rom === 'I' && !prox.alt && prox.menor;
	const vaiMenor = prox && prox.menor;
	if (a.suf === 'ø') return ['lócrio ♮2', 'Meio-diminuto: é o ii de um ii–V menor. O lócrio cabe; a 9ª natural suaviza.'];
	if (a.dom) {
		if (id === '♭II') return ['lídio dominante', 'SubV: substitui o V7 a um trítono de distância. O lídio dominante dele tem as notas da alterada do V.'];
		if (id === 'II' && !(prox && prox.rom === 'V' && !prox.menor)) return ['lídio dominante', 'II7 que não vai para o V (cor de bossa): a #11 é nota do tom, a 4ª natural chocaria.'];
		if (id === 'V') return vaiTonicaMenor ? ['frígio dominante', `V7 resolvendo na tônica menor: a ♭9 e a ♭13 puxam para a 5ª e a 3ª de ${prox.g}.`] : ['mixolídio', `Dominante: a 7ª menor cai na 3ª de ${prox?.g ?? 'I'} por meio tom. Quer mais tensão antes de resolver: alterada.`];
		if (vaiMenor) return ['frígio dominante', `Dominante secundário resolvendo em menor (${prox.g}): a ♭9 e a ♭13 puxam para notas do acorde seguinte.`];
		if (id === 'I') return ['mixolídio', 'I7 é o V do IV: a 7ª menor da tônica é a ponte para o IV.'];
		return ['mixolídio', `Dominante que resolve em maior: a 7ª menor cai na 3ª de ${prox?.g ?? 'I'} por meio tom. Quer mais tensão: alterada.`];
	}
	if (a.menor) {
		if (id === 'I') return todos.some((x) => x && x.rom === 'IV' && !x.menor && !x.alt) ? ['dórico', 'O IV maior na música entrega a 6ª maior: a tônica é dórica.'] : ['eólio', 'Tônica menor: eólio. A 6ª menor é a cor; evite pousar nela no tempo forte.'];
		if (id === 'II') return ['dórico', 'Modo natural do ii: a 6ª maior soa bem e prepara a 3ª do V.'];
		if (id === 'III') return ['frígio', 'Modo natural do iii: a ♭2 só de passagem, nunca pousada.'];
		if (id === 'VI') return ['eólio', 'Relativo menor: as notas do tom, com o centro no vi.'];
		if (id === 'IV') return ['dórico', 'iv emprestado do menor paralelo: a ♭3 do iv (♭6 do tom) é a nota que faz a cor. Mire nela.'];
		if (id === 'V') return prox && prox.rom === 'I' && prox.dom ? ['dórico', 'v7 indo para I7 é um ii–V para o IV: dórico.'] : ['eólio', 'v menor, sem sensível: eólio. É o que deixa o som modal, sem cadência forte.'];
		return ['dórico', 'Acorde menor fora do campo: dórico é a escolha mais neutra.'];
	}
	// maiores
	if (id === 'I') return ['jônio', 'Tônica: a 4ª natural raspa na 3ª. Nos tempos fortes fique em 1-3-5; para abrir o som, a #4 do lídio.'];
	if (id === 'IV') return tonicaMenor ? ['mixolídio', 'IV maior com tônica menor é a marca do dórico: o mixolídio do IV tem as mesmas notas do dórico da tônica.'] : ['lídio', 'Modo natural do IV: a #4 é a sensível do tom e soa aberta, sem choque.'];
	if (id === 'V') return vaiTonicaMenor || tonicaMenor ? ['frígio dominante', 'V maior no tom menor vem da menor harmônica: frígio dominante. A 3ª dele é a sensível da tônica.'] : ['mixolídio', 'Dominante do campo: a 4ª do mixolídio é a tônica; passe por ela, não pouse.'];
	if (id === '♭VII') return ['mixolídio', 'Empréstimo do menor paralelo: o mixolídio do ♭VII tem as mesmas notas do eólio da tônica.'];
	if (id === '♭VI') return ['lídio', 'Também emprestado do menor: o lídio do ♭VI é o eólio da tônica visto do ♭VI.'];
	if (id === '♭III') return ['jônio', 'No tom menor, o ♭III é o relativo maior: mesmas notas do eólio.'];
	if (id === 'III') return ['mixolídio ♭13', 'Maior fora do campo: a 3ª dele é a sensível do vi e é ela que dá a cor. Mire nela; o resto, notas do tom.'];
	if (id === 'II') return ['mixolídio', 'Dominante secundário (V do V): a 3ª é a #4 do tom.'];
	return ['jônio', 'Acorde maior emprestado: comece pelas notas do acorde e ouça qual 4ª e 7ª a música usa.'];
}
const LETRAS = 'CDEFGAB';
const PC_LETRA = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
function grafar(raiz, iv, passos) {
	const l = raiz[0];
	const pcR = (PC_LETRA[l] + (raiz[1] === '#' ? 1 : raiz[1] === 'b' ? -1 : 0) + 12) % 12;
	const alvo = (pcR + iv) % 12;
	const L = LETRAS[(LETRAS.indexOf(l) + passos) % 7];
	let d = (alvo - PC_LETRA[L] + 12) % 12;
	if (d > 6) d -= 12;
	return L + (d === 1 ? '#' : d === 2 ? '##' : d === -1 ? 'b' : d === -2 ? 'bb' : '');
}
export function comoPenso(m) {
	const gs = m.graus.map(lerGrau);
	const raizTom = /^([A-G])([#b♭]?)/.exec(m.tom ?? '');
	const pcTom = raizTom ? (('C D EF G A B'.indexOf(raizTom[1])) + (raizTom[2] === '#' ? 1 : raizTom[2] ? -1 : 0) + 12) % 12 : null;
	// armadura com sustenidos ou bemóis, pela tônica (maior ou menor)
	const sustenidos = raizTom && (raizTom[2] === '#' || (/m/.test((m.tom ?? '').slice(raizTom[0].length, raizTom[0].length + 1)) ? ['E', 'B'] : ['G', 'D', 'A', 'E', 'B']).includes(raizTom[1] + raizTom[2]));
	const nomes = sustenidos ? ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] : ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
	const vistos = new Set();
	const linhas = [];
	gs.forEach((a, i) => {
		if (!a) return;
		const prox = gs.slice(i + 1).find(Boolean) ?? gs.find(Boolean);
		const chave = `${a.g}>${prox?.g}`;
		if (vistos.has(chave)) return;
		vistos.add(chave);
		const [esc, porque] = escolha(a, prox, gs);
		const ter = a.menor || a.suf === 'ø' ? 3 : 4;
		const set = a.suf === 'maj7' ? 11 : a.suf ? 10 : null;
		// grafia pela letra: a 3ª de C é sempre um tipo de E, a 7ª um tipo de B
		const raiz = m.cifras?.[i] ? /^([A-G][#b♭]?)/.exec(m.cifras[i])[1].replace('♭', 'b') : pcTom == null ? null : nomes[(pcTom + a.semi) % 12];
		const nm = (iv, graus) => (raiz == null ? '' : ` ${grafar(raiz, iv, graus)}`);
		const alvo = `3ª${nm(ter, 2)}${set != null ? ` · 7ª${nm(set, 6)}` : ''}`;
		linhas.push(`<div class="penso"><div class="pg"><b>${H.esc(m.cifras?.[i] ?? a.g)}</b><span class="tl">${H.esc(a.g)}${prox ? ` → ${H.esc(prox.g)}` : ''}</span></div><div><span class="tl">ALVO</span> <b class="alvo">${H.esc(alvo)}</b> <b class="ouro">${H.esc(esc)}</b><small>${H.esc(porque)}</small></div></div>`);
	});
	return linhas.length ? `<section class="como-penso"><span class="tl">COMO EU PENSO · NOTA DE ACORDE ANTES DE ESCALA</span>${linhas.join('')}<p class="peq">É o raciocínio de quem improvisa sobre esta progressão, não a única resposta. Toque o alvo no tempo forte; a escala serve para chegar nele.</p></section>` : '';
}
