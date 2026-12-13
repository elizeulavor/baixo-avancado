// Curso de verdade (Radix 2, fase 3): níveis R4 a R9 com exame, temporadas de 12 semanas e a prova
// da semana. Os níveis vêm de programa/curso.json; o estado mora em E.estado.curso.
import * as E from './estado.js';
import * as H from './habito.js';

const cur = () => (E.estado.curso ??= {temporada: null, exames: {}, rubricas: {}});
export const niveis = () => E.curso?.niveis ?? [];
export const nivel = (id) => niveis().find((n) => n.id === id) ?? null;
export const modulosDe = (n) => n.modulos.map((id) => E.programa.modulos.find((m) => m.id === id)).filter(Boolean);
export const drillsDe = (n) => modulosDe(n).flatMap((m) => m.drills.map((d) => ({...d, modulo: m})));
export const passou = (n) => !!cur().exames[n.id]?.passou;
// nível atual = o primeiro sem exame aprovado (null: curso fechado)
export const nivelAtual = () => niveis().find((n) => !passou(n)) ?? null;
export const progressoNivel = (n) => {
	const ds = drillsDe(n);
	return ds.length ? ds.reduce((s, d) => s + E.fracao(d), 0) / ds.length : 0;
};
// o exame "fica pronto" quando todos os módulos do nível foram concluídos; antes disso é nivelamento
export const exameSugerido = (n) => modulosDe(n).every((m) => m.drills.every(E.dominado));

// ---------- exame do nível ----------
// 3 peças sorteadas (pelo menos uma de cada trilha), no BPM meta, aprovadas em sequência e com nota
// mínima. Errou uma, volta para a peça 1. Passou: o nível inteiro conta como concluído.
const elegiveis = (n) => drillsDe(n).filter((d) => !d.gerar?.diario && !d.aquecimento);
export function exame(n) {
	const c = cur();
	let x = c.exames[n.id];
	if (!x || (!x.passou && x.dia !== E.hoje())) {
		const pool = [...elegiveis(n)].sort(() => Math.random() - 0.5);
		const k = n.exame?.pecas ?? 3;
		const escolha = [];
		for (const tr of ['A', 'B']) {
			const d = pool.find((y) => y.modulo.trilha === tr && !escolha.includes(y));
			if (d) escolha.push(d);
		}
		for (const d of pool) if (escolha.length < k && !escolha.includes(d)) escolha.push(d);
		x = c.exames[n.id] = {...(x ?? {}), dia: E.hoje(), drills: escolha.sort(() => Math.random() - 0.5).map((d) => d.id), etapa: 0, tentativas: x?.dia === E.hoje() ? x.tentativas : 0, notas: []};
		E.salvar();
	}
	return x;
}
export const bpmExame = (d) => d.bpm.meta;
export const notaExame = (n) => n.exame?.nota ?? 85;
// devolve {passouAgora, aprovadoNaPeca}
export function resultadoExame(n, res) {
	const x = exame(n);
	const ok = res.aprovado && res.nota >= notaExame(n);
	if (ok) {
		x.notas = [...(x.notas ?? []), res.nota];
		x.etapa++;
		if (x.etapa >= x.drills.length) {
			x.passou = E.hoje();
			x.media = Math.round(x.notas.reduce((s, v) => s + v, 0) / x.notas.length);
		}
	} else {
		x.etapa = 0;
		x.notas = [];
		x.tentativas++;
	}
	E.salvar();
	return {ok, passouAgora: !!x.passou && ok && x.etapa >= x.drills.length};
}

// ---------- temporada de 12 semanas ----------
// Começa numa segunda. Semanas 1-5 e 7-11: um drill de foco por trilha (gira pelos drills do nível).
// Semana 6: ensaio do exame. Semana 12: exame e take final. Depois da 12, ou de 60 dias fora, outra.
export function temporada() {
	const c = cur();
	if (!E.estado.habito?.onboarding) return null;
	const hoje = E.hoje();
	const t = c.temporada;
	const semanaDe = (tt) => Math.floor(H.diasEntre(tt.inicio, hoje) / 7) + 1;
	const longe = (H.diasVazios?.() ?? 0) >= 60;
	if (!t || semanaDe(t) > 12 || (longe && t.inicio !== H.segunda(hoje))) {
		const n = nivelAtual();
		c.temporada = {n: (t?.n ?? 0) + 1, inicio: H.segunda(hoje), nivel: n?.id ?? null};
		E.salvar();
	}
	const tt = c.temporada;
	// passou no exame no meio da temporada: a temporada segue no nível seguinte
	const nt = nivel(tt.nivel);
	if (nt && passou(nt) && nivelAtual()) {
		tt.nivel = nivelAtual().id;
		E.salvar();
	}
	return {...tt, semana: Math.min(12, semanaDe(tt)), info: semana(tt, Math.min(12, semanaDe(tt)))};
}
export function semana(t, k) {
	const n = nivel(t.nivel) ?? nivelAtual();
	if (!n) return {k, tipo: 'livre', tema: 'Curso fechado: revisão e repertório.'};
	if (k === 6) return {k, tipo: 'meio', tema: `Ensaio do exame do ${n.id}`, nivel: n.id};
	if (k === 12) return {k, tipo: 'final', tema: `Exame do ${n.id} e take final`, nivel: n.id};
	const i = k < 6 ? k - 1 : k - 2;
	const lista = (tr) => elegiveis(n).filter((d) => d.modulo.trilha === tr);
	const foco = {};
	for (const tr of ['A', 'B']) {
		const l = lista(tr);
		if (l.length) foco[tr] = l[i % l.length].id;
	}
	const tema = ['A', 'B'].filter((tr) => foco[tr]).map((tr) => E.drillPorId(foco[tr]).titulo).join(' + ');
	return {k, tipo: 'normal', tema, foco, nivel: n.id};
}
// drill de foco da semana numa trilha (para o plano do dia)
export function focoDaSemana(tr) {
	const t = temporada();
	return t?.info?.foco?.[tr] ? E.drillPorId(t.info.foco[tr]) : null;
}
// item de exame para o plano: semanas 6 e 12, ou quando o nível já está pronto
export function itemExame() {
	const n = nivelAtual();
	if (!n) return null;
	const t = temporada();
	const k = t?.semana;
	if (!(k === 6 || k === 12 || exameSugerido(n))) return null;
	const x = cur().exames[n.id];
	if (x?.dia === E.hoje() && x.tentativas >= 3) return null;
	return {tipo: 'exame', id: `exame:${n.id}`, nivel: n.id, papel: k === 6 && !exameSugerido(n) ? 'Ensaio do exame (semana 6)' : `Exame do ${n.id}`, minutos: 12};
}

// ---------- prova da semana e portfólio ----------
// O melhor take de cada semana fica guardado (áudio a 16 kHz e os 3 números) com a rubrica dupla:
// o que o app mede e o que o aluno (ou um professor) julga.
export const RUBRICA = [['som', 'Som'], ['groove', 'Groove'], ['escolha', 'Escolhas']];
export function rubrica(seg) {
	return cur().rubricas[seg] ?? {};
}
export function darNota(seg, chave, v) {
	const r = (cur().rubricas[seg] ??= {});
	r[chave] = v;
	E.salvar();
}
