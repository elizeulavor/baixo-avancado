// Radix 3, fase 1: aprender de verdade. O que fica do treino, não só o desempenho do dia.
//   faixa pessoal   : o take comparado com o seu próprio normal no drill (média ± 1,5 dp)
//   take cego       : você diz como foi antes de ver a nota; a calibração mede o quanto acerta
//   teste frio      : o drill dominado volta 2 e 7 dias depois, sem aviso, em outro tom e andamento
//   rodízio         : 15 min trocando de drill a cada take, com um parâmetro mudando
//   vetos, escolha da semana e corpo (check-in de mão, antebraço e ombro)
import * as E from './estado.js';

const st = () => (E.estado.aprender ??= {calib: [], frio: {}, vetos: {}, escolhas: {}, corpo: {}, rodizios: []});
const somaDias = (k, n) => {
	const d = new Date(`${k}T12:00:00`);
	d.setDate(d.getDate() + n);
	return d.toISOString().slice(0, 10);
};

// ---------- faixa pessoal ----------
// Últimos 12 takes do drill, sem o atual. Precisa de 5 para dizer alguma coisa.
const METR = [
	{k: 'dv', nome: 'Regularidade', un: 'ms', menorMelhor: true},
	{k: 'ac', nome: 'Notas certas', un: '%', menorMelhor: false},
	{k: 'dn', nome: 'Volume', un: 'dB', menorMelhor: true},
];
export function faixa(d, met) {
	const hist = (E.estado.drills[d.id]?.historico ?? []).slice(0, -1).slice(-12);
	if (hist.length < 5) return null;
	const out = [];
	for (const m of METR) {
		const xs = hist.map((h) => h.met?.[m.k]).filter((v) => v != null);
		const v = met?.[m.k];
		if (xs.length < 5 || v == null) continue;
		const media = xs.reduce((s, x) => s + x, 0) / xs.length;
		const dp = Math.sqrt(xs.reduce((s, x) => s + (x - media) ** 2, 0) / (xs.length - 1)) || 0.5;
		const z = (v - media) / dp;
		const melhor = m.menorMelhor ? z < 0 : z > 0;
		out.push({...m, v, media, dp, dentro: Math.abs(z) <= 1.5, melhor});
	}
	return out.length ? out : null;
}

// ---------- take cego e calibração ----------
// cego: 'nunca' | 'as-vezes' | 'sempre'. "Às vezes" começa em 1 take a cada 3 e vira 1 a cada 2
// quando a sua percepção já acerta (erro médio < 8 pontos nos últimos 10): menos número, mais ouvido.
export const modoCego = () => E.estado.config.cego ?? 'as-vezes';
export function cegoAgora(d, prova) {
	if (prova) return false;
	const m = modoCego();
	if (m === 'nunca') return false;
	if (m === 'sempre') return true;
	const n = E.estado.drills[d.id]?.tentativas ?? 0;
	const c = calibracao();
	return n % (c && c.erro < 8 ? 2 : 3) === 0;
}
// 1 a 5 viram a nota que você acha que tirou
export const NOTA_DE_AUTO = {1: 50, 2: 68, 3: 80, 4: 88, 5: 95};
export function registrarAuto(d, auto, nota) {
	const s = st();
	s.calib.push({d: d.id, auto, nota, data: E.hoje()});
	if (s.calib.length > 60) s.calib.splice(0, s.calib.length - 60);
	const h = E.estado.drills[d.id]?.historico?.at(-1);
	if (h) h.au = auto;
	E.salvar();
}
export function calibracao() {
	const c = st().calib.slice(-10);
	if (c.length < 4) return null;
	const erro = c.reduce((s, x) => s + Math.abs(NOTA_DE_AUTO[x.auto] - x.nota), 0) / c.length;
	const vies = c.reduce((s, x) => s + (NOTA_DE_AUTO[x.auto] - x.nota), 0) / c.length;
	return {erro, vies, n: c.length};
}

// ---------- teste frio ----------
export function agendarFrio(d) {
	const s = st();
	if (s.frio[d.id]) return;
	s.frio[d.id] = {desde: E.hoje(), d2: somaDias(E.hoje(), 2), d7: somaDias(E.hoje(), 7), feitos: {}};
	E.salvar();
}
export function friosDoDia(data = E.hoje()) {
	const out = [];
	for (const [id, f] of Object.entries(st().frio)) {
		for (const et of ['d2', 'd7']) if (!f.feitos[et]?.aprovado && f[et] <= data) {
			out.push({id, etapa: et});
			break;
		}
	}
	return out;
}
// d2: 8% mais lento e 2 semitons acima; d7: no BPM meta e 2 semitons abaixo (o que der no braço)
export function variacaoFrio(d, etapa) {
	const {meta, passo} = d.bpm;
	const fator = etapa === 'd2' ? (passo < 0 ? 1.08 : 0.92) : 1;
	return {bpm: Math.round(meta * fator), transp: etapa === 'd2' ? 2 : -2};
}
export function resultadoFrio(d, etapa, res) {
	const f = st().frio[d.id];
	if (!f) return null;
	f.feitos[etapa] = {data: E.hoje(), nota: res.nota, aprovado: res.aprovado};
	// reprovou: volta em 2 dias
	if (!res.aprovado) f[etapa] = somaDias(E.hoje(), 2);
	E.salvar();
	return {consolidado: consolidado(d), etapa, aprovado: res.aprovado};
}
export const consolidado = (d) => {
	const f = st().frio[d.id];
	return !!(f?.feitos?.d2?.aprovado && f?.feitos?.d7?.aprovado);
};
// queda do treino para o frio: a melhor nota na meta antes do frio menos a nota do frio
export function quedaFrio(d) {
	const f = st().frio[d.id];
	const notas = Object.values(f?.feitos ?? {}).map((x) => x.nota);
	if (!notas.length) return null;
	const antes = (E.estado.drills[d.id]?.historico ?? []).filter((h) => h.data < f.desde || h.data === f.desde).map((h) => h.nota);
	if (!antes.length) return null;
	return Math.max(...antes) - Math.min(...notas);
}

// Transpõe os eventos do drill em semitons, na mesma corda (casa + n). Sem caber no braço
// (casa < 0 ou > 15), tenta a outra direção; sem caber nas duas, não transpõe.
export function transpor(eventos, n) {
	if (!n) return {eventos, n: 0};
	for (const k of [n, -n]) {
		const ok = eventos.every((e) => e.pausa || e.casa == null || (e.casa + k >= 0 && e.casa + k <= 15));
		if (ok) return {eventos: eventos.map((e) => (e.pausa || e.midi == null ? e : {...e, midi: e.midi + k, casa: e.casa != null ? e.casa + k : e.casa})), n: k};
	}
	return {eventos, n: 0};
}

// ---------- rodízio ----------
// 4 drills, 12 takes, troca a cada take; o parâmetro muda a cada volta (andamento, tom).
const MUTA = [{f: 1, tr: 0}, {f: 0.92, tr: 2}, {f: 1.06, tr: -2}];
export function montarRodizio(ids) {
	const lista = [];
	for (let v = 0; v < 3; v++) for (const id of ids) {
		const d = E.drillPorId(id);
		if (!d) continue;
		const base = E.progresso(d).bpm;
		lista.push({id, bpm: Math.round(base * MUTA[v].f), tr: MUTA[v].tr, volta: v + 1});
	}
	const r = {inicio: E.hoje(), lista, notas: []};
	try {
		sessionStorage.setItem('radix-rodizio', JSON.stringify(r));
	} catch {}
	return r;
}
export function rodizio() {
	try {
		return JSON.parse(sessionStorage.getItem('radix-rodizio'));
	} catch {
		return null;
	}
}
export function notaRodizio(i, nota) {
	const r = rodizio();
	if (!r) return;
	r.notas[i] = nota;
	sessionStorage.setItem('radix-rodizio', JSON.stringify(r));
}
export function fimRodizio() {
	const r = rodizio();
	if (!r) return null;
	const v = (k) => r.lista.map((x, i) => ({...x, nota: r.notas[i]})).filter((x) => x.volta === k && x.nota != null).map((x) => x.nota);
	const med = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
	const res = {data: E.hoje(), takes: r.notas.filter((x) => x != null).length, voltas: [1, 2, 3].map((k) => med(v(k)))};
	// custo da troca: nota no rodízio contra a média recente do mesmo drill em bloco
	const blocos = r.lista.map((x, i) => {
		const h = (E.estado.drills[x.id]?.historico ?? []).filter((y) => y.data < r.inicio).slice(-5).map((y) => y.nota);
		return r.notas[i] != null && h.length ? med(h) - r.notas[i] : null;
	}).filter((x) => x != null);
	res.custo = med(blocos);
	st().rodizios.push(res);
	E.salvar();
	sessionStorage.removeItem('radix-rodizio');
	return res;
}

// ---------- vetos e escolha da semana ----------
export const MOTIVOS = ['já domino', 'chato', 'dói', 'não serve agora'];
export const veto = (id) => st().vetos[id] ?? null;
export function vetar(id, motivo) {
	if (motivo) st().vetos[id] = {motivo, data: E.hoje()};
	else delete st().vetos[id];
	E.salvar();
}
export const segunda = (k = E.hoje()) => {
	const d = new Date(`${k}T12:00:00`);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return d.toISOString().slice(0, 10);
};
export const escolhaDaSemana = () => st().escolhas[segunda()] ?? null;
export function escolher(id) {
	st().escolhas[segunda()] = id;
	E.refazerPlanoMantendo();
}
// 3 propostas: o drill menos avançado de cada trilha ativa e o mais esquecido entre os pendentes
export function propostas() {
	const vet = st().vetos;
	const ativos = ['A', 'B'].map((t) => E.moduloAtivo(t)).filter(Boolean);
	const pend = ativos.flatMap((m) => m.drills.map((d) => E.drillPorId(d.id))).filter((d) => d && !E.dominado(d) && !d.aquecimento && !vet[d.id]);
	const out = [];
	for (const t of ['A', 'B']) {
		const d = pend.filter((x) => x.modulo.trilha === t).sort((a, b) => E.fracao(a) - E.fracao(b))[0];
		if (d) out.push({d, porque: `o mais atrasado da trilha ${t}`});
	}
	const ult = (d) => E.estado.drills[d.id]?.historico?.at(-1)?.data ?? '0000';
	const esq = pend.filter((d) => !out.some((o) => o.d === d)).sort((a, b) => ult(a).localeCompare(ult(b)))[0];
	if (esq) out.push({d: esq, porque: ult(esq) === '0000' ? 'nunca tocado' : `parado desde ${ult(esq)}`});
	return out;
}

// ---------- corpo ----------
export const CORPO = {ok: 'Ok', pesado: 'Pesado', dor: 'Dor'};
export const corpoHoje = () => st().corpo[E.hoje()] ?? null;
// vale para o plano de amanhã (o de hoje já está andando)
export function marcarCorpo(v) {
	st().corpo[E.hoje()] = v;
	E.salvar();
}
