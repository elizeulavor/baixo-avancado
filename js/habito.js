// Hábito: o que faz o aluno voltar (docs/RADIX-2.md, seção 2).
// Presença (5 min contam como dia), semanas firmes (4+ dias, com conserto em 48 h), volta sem culpa
// por tempo de ausência, energia do dia, frase "se... então", projeto com data e o número real
// (ms, %, dB) no lugar do XP como herói.
import * as E from './estado.js';

export const META_SEMANA = 4; // dias com presença para a semana ser firme
export const MIN_PRESENCA = 5; // minutos que já contam como dia

export const habito = () => {
	const h = (E.estado.habito ??= {});
	h.energia ??= {};
	h.consertos ??= {};
	h.retornos ??= {};
	h.bonus ??= {};
	return h;
};

const dia = (k) => new Date(`${k}T12:00`);
export const somaDias = (k, n) => {
	const d = dia(k);
	d.setDate(d.getDate() + n);
	return E.hoje(d);
};
export const diasEntre = (a, b) => Math.round((dia(b) - dia(a)) / 864e5);

// ---------- presença ----------
// um dia conta quando houve 5 min de prática ou qualquer etapa do plano feita
export function presente(k) {
	if ((E.estado.sessoes[k] ?? 0) >= MIN_PRESENCA) return true;
	const p = E.estado.planos[k];
	return !!p && p.itens.some((i) => i.tipo !== 'escudo' && p.feitos[E.chaveItem(i)]);
}
export const presenteHoje = () => presente(E.hoje());

// ---------- semanas firmes ----------
export const segunda = (k) => {
	const d = dia(k);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
	return E.hoje(d);
};
export const diasDaSemana = (seg) => [...Array(7)].map((_, i) => somaDias(seg, i));
export function semana(seg) {
	const dias = diasDaSemana(seg).filter(presente).length;
	const conserto = habito().consertos[seg] ?? null;
	return {seg, dias, conserto, firme: dias >= META_SEMANA || (dias === META_SEMANA - 1 && !!conserto)};
}
// semana passada com 3 dias: um treino na segunda ou na terça a conserta (devolve true na hora em que consertou)
export function verificarConserto() {
	const k = E.hoje();
	const seg = segunda(k);
	if (diasEntre(seg, k) > 1 || !presente(k)) return false;
	const ant = somaDias(seg, -7);
	const s = semana(ant);
	if (s.firme || s.dias !== META_SEMANA - 1) return false;
	habito().consertos[ant] = k;
	E.salvar();
	return true;
}
// semanas firmes seguidas, contando da última fechada para trás; a semana atual soma se já for firme
export function semanasFirmes() {
	const atual = segunda(E.hoje());
	let n = semana(atual).firme ? 1 : 0;
	let seg = somaDias(atual, -7);
	const inicio = segunda(habito().inicio ?? E.estado.criado);
	while (seg >= inicio && semana(seg).firme) {
		n++;
		seg = somaDias(seg, -7);
	}
	return n;
}
// as últimas 12 semanas, da mais antiga à atual
export function grade(n = 12) {
	const atual = segunda(E.hoje());
	return [...Array(n)].map((_, i) => ({...semana(somaDias(atual, -7 * (n - 1 - i))), atual: i === n - 1}));
}

// ---------- ausência e volta sem culpa ----------
// dias vazios entre o último dia com presença e hoje (null = nunca treinou)
export function diasVazios() {
	const k = E.hoje();
	for (let i = 1; i <= 400; i++) {
		const d = somaDias(k, -i);
		if (presente(d)) return i - 1;
	}
	return null;
}
// como a tela inicial recebe o aluno hoje
export function modoRetorno() {
	if (presenteHoje()) return null;
	const v = diasVazios();
	if (v == null) return habito().onboarding ? 'primeiro' : 'novo';
	if (v === 0) return null;
	if (v <= 2) return 'ontem';
	if (v <= 9) return 'curto';
	if (v <= 59) return 'recalibrar';
	return 'temporada';
}
export const TEXTO_RETORNO = {
	primeiro: {t: 'Primeiro dia.', s: 'Comece pelo nivelamento: é o seu "antes", contra o qual tudo vai ser medido.'},
	ontem: {t: 'Ontem ficou vazio.', s: 'Hoje, 5 minutos valem em dobro. Não precisa compensar nada.'},
	curto: {t: 'Alguns dias fora.', s: 'Volte pelo plano mínimo: o mesmo drill de onde parou, 5 minutos.'},
	recalibrar: {t: 'Hora de recalibrar.', s: 'Um take de cada eixo para medir onde você está. O plano fica em 20 min por uma semana.'},
	temporada: {t: 'Temporada nova.', s: 'Seu histórico está guardado. Um nivelamento de 10 min e um projeto novo, e o antes e depois continua valendo.'},
};
// guarda o modo de volta do dia na primeira abertura (para dar o bônus quando a presença acontecer)
export function anotarRetorno() {
	const h = habito();
	const k = E.hoje();
	const m = modoRetorno();
	if (m && m !== 'primeiro' && m !== 'novo' && !h.retornos[k]) {
		h.retornos[k] = m;
		if (m === 'recalibrar' || m === 'temporada') h.reducaoAte = somaDias(k, 6);
		E.salvar();
	}
	return m;
}
// bônus de volta: uma vez por dia, quando o dia de volta vira presença
export function bonusDeRetorno() {
	const h = habito();
	const k = E.hoje();
	if (!h.retornos[k] || h.bonus[k] || !presenteHoje()) return 0;
	h.bonus[k] = true;
	E.salvar();
	return 100;
}

// ---------- energia do dia e plano mínimo ----------
export const energia = () => habito().energia[E.hoje()] ?? null;
export function escolherEnergia(v) {
	habito().energia[E.hoje()] = v;
	E.salvar();
}

// ---------- primeiros 14 dias ----------
// dia 8 em diante: pergunta se sobe de 20 para 30 min, só se teve 4+ dias de presença na semana
export function perguntarSubir() {
	const h = habito();
	if (!h.inicio || h.perguntouSubir || E.estado.config.minutos !== 20) return false;
	if (diasEntre(h.inicio, E.hoje()) < 7) return false;
	const dias = [...Array(7)].map((_, i) => somaDias(E.hoje(), -1 - i)).filter(presente).length;
	return dias >= META_SEMANA;
}
export function responderSubir(sim) {
	const h = habito();
	h.perguntouSubir = E.hoje();
	if (sim) E.estado.config.minutos = 30;
	E.salvar();
}
export const diaDoCurso = () => (habito().inicio ? diasEntre(habito().inicio, E.hoje()) : null);

// ---------- projeto com data ----------
export function progressoProjeto(p = habito().projeto) {
	if (!p) return null;
	let frac = 0, nome = p.titulo;
	if (p.alvo?.tipo === 'modulo') {
		const m = E.programa.modulos.find((x) => x.id === p.alvo.id);
		if (m) {
			frac = E.moduloConcluido(m) ? 1 : E.progressoModulo(m);
			nome ||= m.titulo;
		}
	} else if (p.alvo?.tipo === 'musica') {
		const mu = E.repertorio?.musicas.find((x) => x.id === p.alvo.id);
		if (mu) {
			const t = E.estado.repertorio?.[mu.id];
			frac = t?.feito ? 1 : Math.min(0.95, Object.values(t?.tarefas ?? {}).filter(Boolean).length / 5);
			nome ||= `${mu.titulo} (${mu.artista})`;
		}
	}
	const total = Math.max(1, diasEntre(p.criado, p.data));
	const passou = Math.max(0, Math.min(total, diasEntre(p.criado, E.hoje())));
	const restam = diasEntre(E.hoje(), p.data);
	const esperado = passou / total;
	return {nome, frac, restam, esperado, ritmo: frac >= 1 ? 'feito' : frac + 0.05 >= esperado ? 'no ritmo' : 'atrás'};
}

// ---------- o número real ----------
// métricas dos takes num intervalo de datas [de, ate]
function takesEntre(de, ate) {
	return Object.values(E.estado.drills).flatMap((p) => (p.historico ?? []).filter((h) => h.data >= de && h.data <= ate && h.met));
}
const mediana = (v) => {
	const s = v.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
	if (!s.length) return null;
	const m = s.length >> 1;
	return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export function eixos(de, ate) {
	const t = takesEntre(de, ate);
	return {
		takes: t.length,
		tempo: mediana(t.map((h) => h.met.dv)), // ms, menor é melhor
		notas: mediana(t.map((h) => h.met.ac)), // %, maior é melhor
		dinamica: mediana(t.map((h) => h.met.dn)), // dB de oscilação, menor é melhor
	};
}
export const eixosSemana = () => eixos(somaDias(E.hoje(), -6), E.hoje());
// curva de 8 semanas do desvio de tempo (null onde não houve take)
export function curvaTempo(n = 8) {
	const atual = segunda(E.hoje());
	return [...Array(n)].map((_, i) => {
		const seg = somaDias(atual, -7 * (n - 1 - i));
		return eixos(seg, somaDias(seg, 6)).tempo;
	});
}
// minutos dos últimos 7 dias (para o pulso do cockpit)
export const pulso = () => [...Array(7)].map((_, i) => {
	const k = somaDias(E.hoje(), i - 6);
	return {k, min: Math.round(E.estado.sessoes[k] ?? 0), presente: presente(k), hoje: i === 6};
});
