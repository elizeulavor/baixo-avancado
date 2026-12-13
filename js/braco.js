// Braço pessoal (Radix 2, fase 5): o braço do baixo em perspectiva, pintado com os dados do aluno.
// Quatro camadas, todas medidas, nada estimado:
//   precisão  : cada nota de cada take, na corda e casa escritas no drill (errada/faltou e ±ms)
//   leitura   : tempo de leitura da pauta (Leitura relâmpago e corrida), por altura, em toda casa que dá aquela nota
//   busca     : tempo para achar a nota no Jogo do braço quando a corda é pedida
//   cobertura : quantas notas de take caíram em cada casa (onde você nunca vai)
// Tocar numa região gera um drill dela (id braco-p<casa inicial>, guardado no estado).
import * as E from './estado.js';
import {AFINACOES, CORDAS} from './musica.js';
import {somDe} from './partitura.js';

export const CASAS = 15;
export const JANELA = 5; // casas por região
export const CAMADAS = {
	precisao: {nome: 'Precisão', desc: 'Erros e desvio de tempo das notas dos seus takes, na corda e casa do drill.'},
	leitura: {nome: 'Leitura', desc: 'Quanto você demora para ler a nota na pauta (Leitura relâmpago e corrida), em todas as casas que dão aquela nota.'},
	busca: {nome: 'Busca', desc: 'Quanto você demora para achar a nota no Jogo do braço com a corda pedida.'},
	cobertura: {nome: 'Cobertura', desc: 'Quantas notas dos seus takes caíram em cada casa. Escuro é onde você não vai.'},
};

export function estadoBraco() {
	E.estado.braco ??= {pos: {}, busca: {}, drills: {}};
	return E.estado.braco;
}
const k = (corda, casa) => `${corda}:${casa}`;

// ---------- coleta ----------
// esperado: eventos do drill com t (s), corda, casa; notasTake: saída de avaliar() (t = t esperado)
export function registrarTake(esperado, notasTake) {
	const B = estadoBraco();
	const porT = new Map(esperado.filter((e) => !e.pausa && e.corda && e.casa != null).map((e) => [Math.round(e.t * 1000), e]));
	let n = 0;
	for (const x of notasTake) {
		if (x.fantasma) continue;
		const e = porT.get(Math.round(x.t * 1000));
		if (!e) continue;
		const c = (B.pos[k(e.corda, e.casa)] ??= {n: 0, e: 0, dv: null});
		c.n++;
		n++;
		const errou = x.erro == null || x.certa === false;
		if (errou) c.e++;
		else c.dv = c.dv == null ? Math.abs(x.erro) : c.dv * 0.85 + Math.abs(x.erro) * 0.15;
		// o recente pesa mais: acima de 60 notas na casa, as contagens encolhem
		if (c.n > 60) (c.n *= 0.9), (c.e *= 0.9);
	}
	return n;
}
export function registrarBusca(corda, casa, ms) {
	const B = estadoBraco();
	const c = (B.busca[k(corda, casa)] ??= {ms: 0, n: 0});
	c.ms = c.n ? c.ms * 0.7 + ms * 0.3 : ms;
	c.n++;
}

// tempo de leitura por altura que soa (MIDI), a partir do estado da Leitura relâmpago
function leituraPorMidi() {
	const L = E.estado.leitura?.notas ?? {};
	const m = {};
	for (const [ch, h] of Object.entries(L)) {
		if (!h.n && !h.erros) continue;
		const [passo, acid] = ch.split(':').map(Number);
		const midi = somDe(passo, acid) - 12;
		const ms = h.ms + h.erros * 800;
		m[midi] = m[midi] == null ? ms : Math.min(m[midi], ms);
	}
	return m;
}

// ---------- leitura dos dados ----------
// Cada célula: {corda, casa, midi, v (valor da camada ou null), nivel 0..1 (0 bom, 1 ruim), rotulo}
export function celulas(camada, afinNome = E.estado.config?.afinacao ?? 'EADG') {
	const afin = AFINACOES[afinNome] ?? AFINACOES.EADG;
	const B = estadoBraco();
	const lm = camada === 'leitura' ? leituraPorMidi() : null;
	const maxCob = camada === 'cobertura' ? Math.max(1, ...Object.values(B.pos).map((c) => c.n)) : 1;
	const out = [];
	for (const corda of afin) {
		for (let casa = 0; casa <= CASAS; casa++) {
			const midi = CORDAS[corda] + casa;
			let v = null, nivel = null, rotulo = 'sem dado';
			if (camada === 'precisao') {
				const c = B.pos[k(corda, casa)];
				if (c && c.n >= 3) {
					const pe = (c.e / c.n) * 100;
					v = pe;
					// 0 a 15% de erro e 0 a 25 ms: o que pesar mais
					nivel = Math.min(1, Math.max(pe / 15, (c.dv ?? 0) / 25));
					rotulo = `${Math.round(pe)}% de erro${c.dv != null ? ` · ±${Math.round(c.dv)} ms` : ''} · ${Math.round(c.n)} notas`;
				} else if (c) rotulo = `${Math.round(c.n)} nota(s): pouco para medir`;
			} else if (camada === 'leitura') {
				if (lm[midi] != null) {
					v = lm[midi];
					nivel = Math.min(1, Math.max(0, (v - 800) / 1800));
					rotulo = `lê em ${(v / 1000).toFixed(1).replace('.', ',')} s`;
				}
			} else if (camada === 'busca') {
				const c = B.busca[k(corda, casa)];
				if (c) {
					v = c.ms;
					nivel = Math.min(1, Math.max(0, (v - 900) / 2100));
					rotulo = `acha em ${(v / 1000).toFixed(1).replace('.', ',')} s`;
				}
			} else {
				const c = B.pos[k(corda, casa)];
				v = c?.n ?? 0;
				nivel = 1 - Math.min(1, Math.log1p(v) / Math.log1p(maxCob));
				rotulo = v ? `${Math.round(v)} notas` : 'nunca tocada em take';
			}
			out.push({corda, casa, midi, v, nivel, rotulo});
		}
	}
	return {afin, celulas: out};
}

// região = JANELA casas a partir de casaIni, todas as cordas
export const inicioRegiao = (casa) => Math.max(0, Math.min(CASAS + 1 - JANELA, casa - 2));
export function regiao(casaIni, camada) {
	const {celulas: cs} = celulas(camada);
	const dentro = cs.filter((c) => c.casa >= casaIni && c.casa < casaIni + JANELA);
	const medidas = dentro.filter((c) => c.nivel != null);
	const media = medidas.length ? medidas.reduce((s, c) => s + c.nivel, 0) / medidas.length : null;
	const fracas = [...medidas].filter((c) => c.nivel >= 0.45).sort((a, b) => b.nivel - a.nivel);
	return {casaIni, dentro, media, fracas, medidas: medidas.length};
}

// a pior região de uma camada (para o texto do topo)
export function piorRegiao(camada) {
	let pior = null;
	for (let ini = 0; ini <= CASAS + 1 - JANELA; ini++) {
		const r = regiao(ini, camada);
		if (r.medidas >= 3 && r.media != null && (!pior || r.media > pior.media)) pior = r;
	}
	return pior;
}

// ---------- drill da região ----------
// Notas da região com peso pela fraqueza em todas as camadas; as 8 mais fracas (uma por altura),
// em ordem de altura, sobe e desce, em colcheias. Na região sem dado nenhum, a escala cromática
// da posição (um dedo por casa) faz o papel de reconhecimento.
export function gerarDrill(casaIni) {
	const B = estadoBraco();
	const pesos = new Map();
	for (const cam of ['precisao', 'leitura', 'busca', 'cobertura']) {
		for (const c of regiao(casaIni, cam).dentro) {
			if (c.nivel == null) continue;
			const chave = k(c.corda, c.casa);
			pesos.set(chave, (pesos.get(chave) ?? 0) + c.nivel * (cam === 'cobertura' ? 0.5 : 1));
		}
	}
	const {celulas: cs} = celulas('cobertura');
	const dentro = cs.filter((c) => c.casa >= casaIni && c.casa < casaIni + JANELA && c.casa > 0);
	const porMidi = new Map();
	for (const c of dentro.map((c) => ({...c, p: pesos.get(k(c.corda, c.casa)) ?? 0})).sort((a, b) => b.p - a.p)) {
		if (!porMidi.has(c.midi)) porMidi.set(c.midi, c);
	}
	let escolha = [...porMidi.values()].slice(0, 8);
	if (escolha.length < 4) escolha = dentro.slice(0, 8);
	escolha.sort((a, b) => a.midi - b.midi);
	const ida = escolha.map((c) => `${c.corda}${c.casa}`);
	// sobe e desce; o compasso fecha com pausa (fecharCompasso), que é o respiro antes da volta
	const seq = [...ida, ...[...ida].reverse().slice(1)];
	const linha = seq.map((t, i) => (i === 0 ? `${t}:8` : t)).join(' ');
	const id = `braco-p${casaIni}`;
	const fim = casaIni + JANELA - 1;
	const def = {
		id,
		titulo: `Braço: casas ${casaIni || 1} a ${fim}`,
		objetivo: `As notas mais fracas da região, medidas por você: ${escolha.map((c) => `${c.corda}${c.casa}`).join(' ')}.`,
		instrucao: 'Um dedo por casa, sem olhar o braço depois da 1ª volta. Cada nota com o mesmo volume.',
		linha,
		bpm: {inicio: 60, meta: 100, passo: 4},
		voltas: 4,
		click: '2e4',
		dinamica: {tipo: 'uniforme', max: 4},
		gerado: E.hoje(),
	};
	B.drills[id] = def;
	E.salvar();
	return def;
}
