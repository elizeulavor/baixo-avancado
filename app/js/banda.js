// Radix 3, fase 2: a banda viva. Tocar com alguém que reage e decidir em tempo real.
//   Baterista : segue você, empurra 5-15 ms, pergunta e resposta, dropout (some 2 compassos)
//               com alvo de bolso (no tempo, atrás ou na frente de propósito) medido contra a bateria
//   Cifra cega: progressão original sorteada; o acorde aparece 1 compasso antes (ou 1 tempo antes)
//   Conversa  : só nos respiros do solista; fill só no fim da frase de 4; metade das notas
//   Intenções : 3 takes nas mesmas mudanças (sustentar, empurrar, respirar) e um A/B cego
// A nota de cada compasso é medida contra a grade fixa; o modo é de treino.
import * as E from './estado.js';
import * as A from './audio.js';
import * as S from './sons.js';
import * as P from './professor.js';
import {detectarAtaques, refinarLatencia, notasLivres} from './analise.js';
import {parseAcorde} from './musica.js';

let H = null;
export const instalar = (h) => (H = h);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const f0 = (v) => (v == null || Number.isNaN(v) ? '–' : Math.round(v).toString());
const mais = (v) => (v == null || Number.isNaN(v) ? '–' : `${v > 0 ? '+' : ''}${Math.round(v)}`);
const med = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const dp = (xs) => {
	if (xs.length < 2) return null;
	const m = med(xs);
	return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
const NOMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const nm = (pc) => NOMES[((pc % 12) + 12) % 12];

export const MODOS = {
	segue: ['Segue você', 'A bateria acompanha o seu tempo: se você corre, ela vem junto (metade do erro, até 15 ms por compasso). É o músico que escuta.'],
	empurra: ['Empurra', 'A bateria toca 5 a 15 ms à frente da grade, cada vez mais. Para quem arrasta: cole nela.'],
	pergunta: ['Pergunta e resposta', 'Ela faz 2 compassos (você descansa); você responde 2 compassos só com o chimbal.'],
	dropout: ['Dropout', '4 compassos com bateria, 2 sem nada. O app mede quanto você derivou no silêncio e na volta.'],
};
export const ALVOS = [[0, 'No tempo'], [20, 'Atrás 20 ms'], [-20, 'Na frente 20 ms']];
export const NIVEIS_CIFRA = {tonica: 'Só a tônica no 1', aprox: 'Tônica, quinta e aproximação', walking: 'Walking livre'};
export const CONVERSA = {respiros: ['Respiros', 'O solista toca 2 compassos, você fica quieto; nos 2 seguintes, você responde.'], fill: ['Fill no fim da frase', '3 compassos de levada constante, fill só no 4º.'], metade: ['Metade das notas', '4 compassos da sua levada, depois a mesma levada com metade das notas.']};
export const INTENCOES = [['sustentar', 'Sustentar', 'notas longas, colado na bateria'], ['empurrar', 'Empurrar', 'curto, um pouco à frente, energia'], ['respirar', 'Respirar', 'pouca nota, muito espaço']];

// ---------- progressões originais (sorteio de forma e tom) ----------
export const FORMAS = {
	iiVI: ['ii-V-I', (r) => [`${nm(r + 2)}m7`, `${nm(r + 7)}7`, `${nm(r)}maj7`, `${nm(r)}maj7`, `${nm(r + 4)}m7`, `${nm(r + 9)}7`, `${nm(r + 2)}m7`, `${nm(r + 7)}7`]],
	blues: ['Blues', (r) => [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7].map((x) => `${nm(r + x)}7`)],
	dominantes: ['Ciclo de dominantes', (r) => Array.from({length: 8}, (_, i) => `${nm(r - 5 * i)}7`)],
	sambacancao: ['Samba-canção', (r) => [`${nm(r)}maj7`, `${nm(r + 9)}7`, `${nm(r + 2)}m7`, `${nm(r + 7)}7`, `${nm(r + 4)}m7`, `${nm(r + 3)}dim7`, `${nm(r + 2)}m7`, `${nm(r + 7)}7`]],
};
export function sortearProgressao(forma, R = Math.random) {
	const k = forma && FORMAS[forma] ? forma : Object.keys(FORMAS)[Math.floor(R() * 4)];
	const raiz = Math.floor(R() * 12);
	return {forma: k, nome: `${FORMAS[k][0]} em ${nm(raiz)}`, acordes: FORMAS[k][1](raiz)};
}

// ---------- análise (pura, testável) ----------
// Ataques em segundos do início do compasso -> erros contra a grade de semicolcheia (ou tercina),
// contra a bateria (deslocada) e contra o bumbo/caixa/surdo mais próximo.
export function medirCompasso(ts, {sBeat, sub = 4, deslocBat = 0, golpes = []}) {
	const passo = sBeat / sub;
	const grade = [], bat = [], bumbo = [];
	for (const t of ts) {
		const n = Math.round(t / passo);
		grade.push((t - n * passo) * 1000);
		bat.push((t - n * passo - deslocBat) * 1000);
		let melhor = null;
		for (const g of golpes) if (melhor == null || Math.abs(t - g) < Math.abs(melhor)) melhor = t - g;
		if (melhor != null && Math.abs(melhor) < 0.06) bumbo.push(melhor * 1000);
	}
	return {n: ts.length, media: med(grade), dp: dp(grade), mediaBat: med(bat), bumbo: med(bumbo), nBumbo: bumbo.length};
}
// tempos (s, do início do ciclo) dos golpes graves do groove: bumbo, caixa, surdo
export function golpesGraves(g, sBeat) {
	const passoDur = (sBeat * g.ciclo) / g.passos;
	const out = [];
	for (const f of ['kick', 'snare', 'surdo']) {
		const pd = g.faixas[f];
		if (!pd) continue;
		[...pd].forEach((ch, k) => {
			if (ch === '.') return;
			let t = k * passoDur;
			if (g.swing && g.passos / g.ciclo === 4 && k % 2 === 1) t += g.swing * passoDur;
			out.push(t);
		});
	}
	return out.sort((a, b) => a - b);
}
// Cifra cega: a nota do 1 de cada compasso contra o acorde; aproximação = a última nota do compasso
// a 1 ou 2 semitons da nota do 1 seguinte.
export function avaliarCifra(notas, acordes, {barDur, sBeat, nivel}) {
	const out = [];
	for (let k = 0; k < acordes.length; k++) {
		const ac = parseAcorde(acordes[k]);
		const ini = k * barDur;
		const doComp = notas.filter((n) => n.t >= ini - 0.12 && n.t < ini + barDur - 0.12);
		const um = doComp.find((n) => Math.abs(n.t - ini) <= 0.15 && n.midi != null);
		const pc = um ? ((um.midi % 12) + 12) % 12 : null;
		const certo = pc == null ? false : nivel === 'tonica' ? pc === ac.raiz : ac.tons.includes(pc);
		const prox = notas.find((n) => Math.abs(n.t - (ini + barDur)) <= 0.15 && n.midi != null);
		const ult = [...doComp].reverse().find((n) => n.midi != null && n.t < ini + barDur - 0.12 && n !== um);
		const aprox = prox && ult ? Math.abs(ult.midi - prox.midi) <= 2 && ult.midi !== prox.midi : null;
		out.push({k, acorde: acordes[k], tocou: doComp.length > 0, notas: doComp.length, um: um?.midi ?? null, certo, aprox});
	}
	const tocados = out.filter((x) => x.tocou);
	const aps = out.filter((x) => x.aprox != null);
	return {compassos: out, um: out.length ? out.filter((x) => x.certo).length / out.length : 0, presenca: out.length ? tocados.length / out.length : 0, aprox: aps.length ? aps.filter((x) => x.aprox).length / aps.length : null, densidade: med(out.map((x) => x.notas))};
}

// ---------- o motor: bateria + microfone, compasso a compasso ----------
// cfg: {g, bpm, compassos, papel(k) -> {bateria: 'cheia'|'hat'|'nada', solista, avalia}, deslocBat(k) (s),
//       segue: bool, progressao: [acordes], aoCompasso(res), aoTempo(k, tempo), parar: () => bool}
async function motor(cfg) {
	const stream = await A.abrirMicrofone();
	P.microfone(true);
	const fone = E.semVazamento();
	const rec = A.gravar(stream);
	const ac = A.audio();
	await espera(150);
	const sBeat = 60 / cfg.bpm;
	const barDur = sBeat * 4;
	const sub = cfg.g.passos / cfg.g.ciclo === 3 ? 3 : 4;
	const golpes = golpesGraves(cfg.g, sBeat);
	const t0 = ac.currentTime + 0.5;
	let lat = E.latencia() ?? (ac.outputLatency || 0) + (ac.baseLatency || 0) + 0.02;
	let confiavel = E.latencia() != null;
	let refinada = false;
	const cliquesContagem = [];
	const barras = [];
	let desvio = 0, k = 0, acabou = false, raf = 0;
	const progTxt = cfg.progressao ? `| ${cfg.progressao.join(' | ')} |` : null;
	const fim = () => {
		if (acabou) return;
		acabou = true;
		ag.parar();
		cancelAnimationFrame(raf);
	};
	const ag = new A.Agendador((ate) => {
		while (!acabou) {
			if (k > cfg.compassos) return false;
			const tBar = t0 + k * barDur + desvio;
			if (tBar > ate) return true;
			agendar(k, tBar);
			k++;
		}
		return false;
	});
	function agendar(kk, tBar) {
		if (kk === 0) {
			for (let i = 0; i < 4; i++) {
				A.cliqueGroove(tBar + i * sBeat, i === 0 ? 1 : 0.6);
				cliquesContagem.push(tBar + i * sBeat);
			}
			barras[0] = {k: 0, t: tBar};
			return;
		}
		const p = cfg.papel(kk);
		const db = cfg.deslocBat?.(kk) ?? 0;
		barras[kk] = {k: kk, t: tBar, db, papel: p};
		if (p.bateria === 'cheia') A.cicloGroove(cfg.g, tBar + db, {bpmQ: cfg.bpm, soAgudos: !fone, progressao: fone ? progTxt : null, ciclo: kk - 1});
		else if (p.bateria === 'hat') for (let i = 0; i < 4; i++) A.cliqueGroove(tBar + i * sBeat, i === 0 ? 0.9 : 0.5);
		if (p.solista) for (const n of p.solista) S.nota('rhodes', n.midi, tBar + n.b * sBeat, {vel: 0.8, ganho: A.volumes.acordes * 0.9, dur: n.d * sBeat, soltar: 0.15});
		setTimeout(() => !acabou && cfg.aoInicio?.(kk, p), Math.max(0, (tBar - ac.currentTime - (ac.outputLatency || 0)) * 1000));
		setTimeout(() => !acabou && analisar(kk), Math.max(0, (tBar + barDur + 0.35 - ac.currentTime) * 1000));
	}
	function analisar(kk) {
		if (!refinada && !fone) {
			refinada = true;
			const tudo = rec.trecho(0);
			const l = tudo ? refinarLatencia(tudo.dados, tudo.sr, tudo.inicioCtx, cliquesContagem, lat) : null;
			if (l != null) (lat = l), (confiavel = true);
		}
		const b = barras[kk];
		const tr = rec.trecho(b.t + lat - 0.4);
		if (!tr) return;
		const {ataques} = detectarAtaques(tr.dados, tr.sr, fone ? {desde: 0.25} : {desde: 0.25, estrito: true});
		const ts = ataques.map((a) => tr.inicioCtx + a.t - lat - b.t - 0.006).filter((t) => t > -0.12 && t < barDur - 0.12);
		const res = {k: kk, papel: b.papel, db: b.db, ...medirCompasso(ts, {sBeat, sub, deslocBat: b.db, golpes})};
		b.res = res;
		// segue: a bateria anda metade do seu erro médio (até 15 ms por compasso)
		if (cfg.segue && res.n >= 2 && res.media != null && b.papel.bateria === 'cheia') desvio += Math.max(-0.015, Math.min(0.015, (res.media / 1000) * 0.5));
		cfg.aoCompasso?.(res, {confiavel});
		if (kk >= cfg.compassos) encerrar();
	}
	const anima = () => {
		const agora = ac.currentTime - (ac.outputLatency || 0) - t0 - desvio;
		if (agora >= 0) cfg.aoTempo?.(Math.floor(agora / barDur), Math.floor((agora % barDur) / sBeat));
		raf = requestAnimationFrame(anima);
	};
	raf = requestAnimationFrame(anima);
	let resolver;
	const pronto = new Promise((ok) => (resolver = ok));
	let encerrado = false;
	async function encerrar(cancelado = false) {
		if (encerrado) return;
		encerrado = true;
		fim();
		const take = await rec.parar();
		A.fecharMicrofone(stream);
		P.microfone(false);
		resolver({cancelado, barras, take, lat, confiavel, t0, barDur, sBeat, fone});
	}
	H.aoSair(() => !acabou && encerrar(true));
	ag.iniciar();
	return {pronto, parar: () => encerrar(true)};
}
// notas (com altura) do take inteiro, com t em segundos desde o compasso 1
function notasDoTake(r) {
	if (!r.take) return [];
	const t1 = r.barras[1]?.t ?? r.t0 + r.barDur;
	return notasLivres(r.take.dados, r.take.sr).map((n) => ({...n, t: r.take.inicioCtx + n.t - r.lat - t1 - 0.006, fim: r.take.inicioCtx + n.fim - r.lat - t1}));
}

// ---------- estado ----------
const st = () => (E.estado.banda ??= {sessoes: []});
function guardar(s) {
	const b = st();
	b.sessoes.push({data: E.hoje(), ...s});
	if (b.sessoes.length > 150) b.sessoes.splice(0, b.sessoes.length - 150);
	E.salvar();
}
export const sessoes = () => st().sessoes;

// ---------- a tela ----------
const grooves4 = () => E.grooves.filter((g) => !g.compasso);
const pref = () => {
	try {
		return JSON.parse(localStorage.getItem('radix-banda') ?? '{}');
	} catch {
		return {};
	}
};
const salvarPref = (p) => localStorage.setItem('radix-banda', JSON.stringify(p));

export function tela(aba = 'bateria') {
	const pr = {groove: 'funk', bpm: 90, modo: 'segue', alvo: 0, nivel: 'tonica', revelar: 'compasso', forma: '', conversa: 'respiros', ...pref()};
	const abas = {bateria: 'Bateria', cifra: 'Cifra', conversa: 'Conversa', intencoes: 'Intenção'};
	if (!abas[aba]) aba = 'bateria';
	const g = E.groovePorId(pr.groove) ?? grooves4()[0];
	const ult = sessoes().filter((s) => s.tipo === aba).slice(-5).reverse();
	H.tela.innerHTML = `<a class="voltar" href="#ferramentas">‹ Ferramentas</a>
	<h1>Banda viva</h1>
	<p class="sub">Tocar com alguém que reage. ${E.saida() === 'bluetooth' ? '<b>Bluetooth atrasa demais para a bateria reagir: use fone com fio ou interface USB.</b>' : 'Com fone, você ouve a banda inteira; sem fone, só a percussão aguda (o microfone precisa ouvir o baixo).'}</p>
	<div class="segmento" id="abas">${Object.entries(abas).map(([k, n]) => `<button data-aba="${k}" class="${k === aba ? 'ativo' : ''}">${n}</button>`).join('')}</div>
	<div class="form banda-form">
		<label>Groove <select id="bg">${grooves4().map((x) => `<option value="${x.id}" ${x.id === g.id ? 'selected' : ''}>${H.esc(x.nome)}</option>`).join('')}</select></label>
		<label>BPM <input id="bbpm" type="number" min="50" max="180" value="${pr.bpm}"></label>
		${aba === 'bateria' ? `<label>Modo <select id="bmodo">${Object.entries(MODOS).map(([k, [n]]) => `<option value="${k}" ${pr.modo === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
		<label>Bolso pedido <select id="balvo">${ALVOS.map(([v, n]) => `<option value="${v}" ${pr.alvo === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
		${aba === 'cifra' ? `<label>Forma <select id="bforma"><option value="">sorteada</option>${Object.entries(FORMAS).map(([k, [n]]) => `<option value="${k}" ${pr.forma === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
		<label>Nível <select id="bnivel">${Object.entries(NIVEIS_CIFRA).map(([k, n]) => `<option value="${k}" ${pr.nivel === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
		<label>O acorde aparece <select id="brev"><option value="compasso" ${pr.revelar === 'compasso' ? 'selected' : ''}>1 compasso antes</option><option value="tempo" ${pr.revelar === 'tempo' ? 'selected' : ''}>só 1 tempo antes</option></select></label>` : ''}
		${aba === 'conversa' ? `<label>Exercício <select id="bconv">${Object.entries(CONVERSA).map(([k, [n]]) => `<option value="${k}" ${pr.conversa === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
	</div>
	<p class="peq" id="bexpl">${H.esc(aba === 'bateria' ? MODOS[pr.modo][1] : aba === 'cifra' ? 'Progressão original sorteada. Mede a nota do 1 contra o acorde, se você não parou e se a aproximação resolve. A altura vem do microfone: confira a afinação antes.' : aba === 'conversa' ? CONVERSA[pr.conversa][1] : 'Três takes de 8 compassos no mesmo groove e nas mesmas mudanças, com três intenções. O app mede o que mudou; depois, um A/B cego: você ouve um trecho e diz qual intenção era.')}</p>
	<div class="carregando" id="carga"><div></div></div>
	<div class="palco-banda">
		<div class="acorde-banda" id="acorde-agora">${aba === 'cifra' ? '—' : ''}</div><div class="acorde-prox" id="acorde-prox"></div>
		<div class="estado-banda" id="bestado">${aba === 'intencoes' ? 'Take 1 de 3' : ''}</div>
		<div class="tempos-banda" id="btempos">${'<i></i>'.repeat(4)}</div>
		<div class="tira-banda" id="btira"></div>
		<div class="leitura-banda" id="bleitura"></div>
	</div>
	<div class="botoes"><button class="principal grande" id="bir" disabled>▶ Tocar</button></div>
	<div id="bres"></div>
	${ult.length ? `<h2>Últimas</h2><div class="lista-banda">${ult.map((s) => `<div><span class="tl">${s.data} · ${H.esc(s.rotulo ?? s.modo ?? '')}</span><b>${H.esc(s.resumo ?? '')}</b></div>`).join('')}</div>` : ''}`;
	const ler = () => ({...pr, groove: $('#bg').value, bpm: Math.max(50, Math.min(180, Number($('#bbpm').value) || 90)), modo: $('#bmodo')?.value ?? pr.modo, alvo: Number($('#balvo')?.value ?? pr.alvo), forma: $('#bforma')?.value ?? pr.forma, nivel: $('#bnivel')?.value ?? pr.nivel, revelar: $('#brev')?.value ?? pr.revelar, conversa: $('#bconv')?.value ?? pr.conversa});
	$$('#abas button').forEach((b) => (b.onclick = () => (location.hash = `#banda/${b.dataset.aba}`)));
	$$('.banda-form select, .banda-form input').forEach((el) => (el.onchange = () => {
		salvarPref(ler());
		tela(aba);
	}));
	A.preparar(A.GRUPOS.jogosGroove, (f, t) => $('#carga')?.firstElementChild && ($('#carga').firstElementChild.style.width = `${(100 * f) / t}%`)).then(() => {
		$('#carga') && ($('#carga').hidden = true);
		$('#bir') && ($('#bir').disabled = false);
	});
	$('#bir').onclick = async () => {
		const c = ler();
		salvarPref(c);
		await H.confirmarSaida?.();
		const fn = {bateria: jogarBateria, cifra: jogarCifra, conversa: jogarConversa, intencoes: jogarIntencoes}[aba];
		fn({...c, g: E.groovePorId(c.groove)});
	};
}

// tira de compassos e leitura ao vivo
function pintarCompasso(res, {alvo = 0, contra = 'grade'} = {}) {
	const v = contra === 'bat' ? res.mediaBat : res.media;
	const avalia = res.papel?.avalia !== false;
	const cls = !avalia ? (res.n ? 'invadiu' : 'quieto') : !res.n ? 'vazio' : Math.abs(v - alvo) <= 8 ? 'ok' : Math.abs(v - alvo) <= 18 ? 'meio' : 'ruim';
	$('#btira')?.insertAdjacentHTML('beforeend', `<i class="${cls}" title="compasso ${res.k}: ${mais(v)} ms"></i>`);
	if (avalia && res.n && $('#bleitura')) $('#bleitura').innerHTML = `<b class="num">${mais(v)} ms</b><span>${v - alvo > 8 ? 'atrás do pedido' : v - alvo < -8 ? 'à frente do pedido' : 'no bolso pedido'}${res.bumbo != null ? ` · contra bumbo/caixa ${mais(res.bumbo)} ms` : ''}</span>`;
}
function botaoParar(m) {
	const bt = $('#bir');
	bt.textContent = '■ Parar';
	bt.onclick = () => m.parar();
}
const tempos = (kk, t) => $$('#btempos i').forEach((el, i) => el.classList.toggle('a', i === t));

// ---------- Baterista ----------
async function jogarBateria(c) {
	const comp = c.modo === 'dropout' ? 24 : 16;
	const papel = (k) => {
		if (c.modo === 'pergunta') return (k - 1) % 4 < 2 ? {bateria: 'cheia', avalia: false} : {bateria: 'hat', avalia: true};
		if (c.modo === 'dropout') return (k - 1) % 6 < 4 ? {bateria: 'cheia', avalia: true} : {bateria: 'nada', avalia: true, drop: true};
		return {bateria: 'cheia', avalia: true};
	};
	const empurra = (k) => (c.modo === 'empurra' ? -(5 + Math.min(10, Math.floor((k - 1) / 4) * 3.5)) / 1000 : 0);
	$('#bres').innerHTML = '';
	const m = await motor({g: c.g, bpm: c.bpm, compassos: comp, papel, deslocBat: empurra, segue: c.modo === 'segue',
		aoInicio: (k, p) => ($('#bestado').textContent = p.drop ? 'SEM BATERIA' : p.avalia === false ? 'OUÇA' : c.modo === 'pergunta' ? 'SUA VEZ' : c.modo === 'empurra' ? `bateria ${Math.round(-empurra(k) * 1000)} ms à frente` : ''),
		aoCompasso: (res) => pintarCompasso(res, {alvo: c.modo === 'empurra' ? 0 : c.alvo, contra: c.modo === 'empurra' ? 'bat' : 'grade'}),
		aoTempo: tempos}).catch(() => null);
	if (!m) return ($('#bestado').innerHTML = '<span class="erro">Microfone negado ou indisponível.</span>');
	botaoParar(m);
	const r = await m.pronto;
	const bs = r.barras.slice(1).filter((b) => b?.res);
	const av = bs.filter((b) => b.papel.avalia && b.res.n);
	const out = {tipo: 'bateria', modo: c.modo, rotulo: MODOS[c.modo][0], g: c.g.id, bpm: c.bpm, alvo: c.alvo, compassos: bs.length, conf: r.confiavel};
	out.media = med(av.map((b) => b.res.media));
	out.dp = med(av.map((b) => b.res.dp).filter((x) => x != null));
	out.bumbo = med(av.map((b) => b.res.bumbo).filter((x) => x != null));
	if (c.modo === 'empurra') out.contraBat = med(av.map((b) => b.res.mediaBat));
	if (c.modo === 'pergunta') out.invadiu = bs.filter((b) => !b.papel.avalia && b.res.n > 0).length;
	if (c.modo === 'dropout') {
		const com = av.filter((b) => !b.papel.drop).map((b) => b.res.media), sem = av.filter((b) => b.papel.drop).map((b) => b.res.media);
		out.deriva = sem.length && com.length ? med(sem) - med(com) : null;
		const volta = bs.filter((b, i) => !b.papel.drop && bs[i - 1]?.papel.drop && b.res.n).map((b) => b.res.media);
		out.volta = med(volta);
	}
	const linhas = [
		['Bolso médio', `${mais(out.media)} ms`, `pedido ${mais(c.alvo)} ms${r.confiavel ? '' : ' · sem calibração: a média pode estar deslocada'}`],
		['Regularidade', `±${f0(out.dp)} ms`, 'desvio dentro do compasso'],
		out.bumbo != null ? ['Contra bumbo e caixa', `${mais(out.bumbo)} ms`, 'onde o baixo senta em relação aos golpes graves'] : null,
		out.contraBat != null ? ['Contra a bateria', `${mais(out.contraBat)} ms`, 'perto de 0: você colou nela'] : null,
		out.invadiu != null ? ['Invadiu a pergunta', `${out.invadiu}`, 'compassos em que tocou enquanto ela falava'] : null,
		out.deriva != null ? ['Deriva no silêncio', `${mais(out.deriva)} ms`, 'positivo: atrasou sem a bateria'] : null,
		out.volta != null ? ['Na volta da bateria', `${mais(out.volta)} ms`, ''] : null,
	].filter(Boolean);
	out.resumo = `${mais(out.media)} ms ±${f0(out.dp)}${out.deriva != null ? ` · deriva ${mais(out.deriva)}` : ''}`;
	if (!r.cancelado || bs.length >= 4) guardar(out);
	resultado(linhas, r.cancelado);
}
function resultado(linhas, cancelado) {
	$('#bres').innerHTML = `<h2>${cancelado ? 'Parado antes do fim' : 'Resultado'}</h2><div class="metricas">${linhas.map(([n, v, s]) => `<div class="metrica neutra"><div class="topo-m"><span>${n}</span><b>${v}</b></div><small>${H.esc(s)}</small></div>`).join('')}</div>
	<p class="peq">Não verificado: os alvos por estilo são hipótese; o app mede ataques, quem julga se o groove senta é você.</p>
	<div class="botoes"><button class="principal" id="bmais">▶ De novo</button></div>`;
	$('#bmais').onclick = () => tela(location.hash.split('/')[1] || 'bateria');
	$('#bres').scrollIntoView({behavior: 'smooth', block: 'start'});
}

// ---------- Cifra cega ----------
async function jogarCifra(c) {
	const pg = sortearProgressao(c.forma || null);
	const acordes = [...pg.acordes, ...pg.acordes].slice(0, pg.acordes.length === 12 ? 12 : 16);
	$('#bres').innerHTML = '';
	$('#bestado').textContent = pg.nome;
	let ultK = -1;
	const m = await motor({g: c.g, bpm: c.bpm, compassos: acordes.length, papel: () => ({bateria: 'cheia', avalia: true}), progressao: acordes,
		aoCompasso: (res) => pintarCompasso(res),
		aoTempo: (k, t) => {
			tempos(k, t);
			if (k === ultK && !(c.revelar === 'tempo' && t === 3)) return;
			if (k !== ultK) ultK = k;
			const atual = k >= 1 ? acordes[k - 1] : null, prox = acordes[k];
			$('#acorde-agora').textContent = atual ?? (k === 0 ? 'contagem' : '');
			$('#acorde-prox').textContent = prox && (c.revelar === 'compasso' || t === 3) ? `próximo: ${prox}` : '';
		}}).catch(() => null);
	if (!m) return ($('#bestado').innerHTML = '<span class="erro">Microfone negado ou indisponível.</span>');
	botaoParar(m);
	const r = await m.pronto;
	const notas = notasDoTake(r);
	const tocados = r.barras.filter((b) => b?.res).length;
	const av = avaliarCifra(notas, acordes.slice(0, Math.max(0, tocados)), {barDur: r.barDur, sBeat: r.sBeat, nivel: c.nivel});
	const out = {tipo: 'cifra', rotulo: `${pg.nome} · ${NIVEIS_CIFRA[c.nivel]}`, nivel: c.nivel, revelar: c.revelar, bpm: c.bpm, um: Math.round(av.um * 100), presenca: Math.round(av.presenca * 100), aprox: av.aprox != null ? Math.round(av.aprox * 100) : null, densidade: av.densidade};
	out.resumo = `1 certo ${out.um}% · sem parar ${out.presenca}%${out.aprox != null ? ` · aproximação ${out.aprox}%` : ''}`;
	if (av.compassos.length >= 4) guardar(out);
	resultado([
		[c.nivel === 'tonica' ? 'Tônica no 1' : 'Nota do acorde no 1', `${out.um}%`, 'altura medida pelo microfone; afinação ruim derruba este número'],
		['Sem parar', `${out.presenca}%`, 'compassos com pelo menos uma nota'],
		out.aprox != null ? ['Aproximação resolve', `${out.aprox}%`, 'última nota a 1 ou 2 semitons do 1 seguinte'] : null,
		['Notas por compasso', `${f0(out.densidade)}`, c.nivel === 'walking' ? 'walking pede 4' : ''],
	].filter(Boolean), r.cancelado);
	$('#bres').insertAdjacentHTML('beforeend', `<div class="grade-cifra">${av.compassos.map((x) => `<span class="${x.certo ? 'ok' : x.tocou ? 'ruim' : 'vazio'}"><b>${H.esc(x.acorde)}</b><small>${x.um != null ? nm(x.um) : '—'}</small></span>`).join('')}</div>`);
}

// ---------- Conversa ----------
function fraseSolista(R = Math.random) {
	const escala = [0, 3, 5, 7, 10, 12, 15];
	const base = 64 + Math.floor(R() * 5);
	const out = [];
	let b = R() < 0.5 ? 0 : 0.5;
	while (b < 7.5) {
		const d = [0.5, 0.5, 1, 1.5][Math.floor(R() * 4)];
		out.push({b, d: Math.min(d, 8 - b), midi: base + escala[Math.floor(R() * escala.length)]});
		b += d + (R() < 0.25 ? 0.5 : 0);
	}
	return out;
}
async function jogarConversa(c) {
	const comp = 16;
	const frases = {};
	const papel = (k) => {
		const p = (k - 1) % 4;
		if (c.conversa === 'respiros') {
			if (p === 0) frases[k] = fraseSolista();
			return p < 2 ? {bateria: 'cheia', avalia: false, solista: p === 0 ? frases[k] : null, escuta: true} : {bateria: 'cheia', avalia: true};
		}
		if (c.conversa === 'fill') return {bateria: 'cheia', avalia: true, fill: p === 3};
		return {bateria: 'cheia', avalia: true, metade: k > 8};
	};
	$('#bres').innerHTML = '';
	const m = await motor({g: c.g, bpm: c.bpm, compassos: comp, papel,
		aoInicio: (k, p) => ($('#bestado').textContent = p.escuta ? 'SOLISTA · ESPERE' : p.fill ? 'FILL' : p.metade ? 'METADE DAS NOTAS' : c.conversa === 'respiros' ? 'RESPIRO · SUA VEZ' : 'LEVADA'),
		aoCompasso: (res) => pintarCompasso(res), aoTempo: tempos}).catch(() => null);
	if (!m) return ($('#bestado').innerHTML = '<span class="erro">Microfone negado ou indisponível.</span>');
	botaoParar(m);
	const r = await m.pronto;
	const notas = notasDoTake(r).filter((n) => n.midi == null || n.midi < 60); // o solista toca acima do dó central
	const porComp = (k) => notas.filter((n) => n.t >= (k - 1) * r.barDur - 0.12 && n.t < k * r.barDur - 0.12).length;
	const bs = r.barras.slice(1).filter((b) => b?.res);
	const out = {tipo: 'conversa', modo: c.conversa, rotulo: CONVERSA[c.conversa][0], bpm: c.bpm};
	let linhas;
	if (c.conversa === 'respiros') {
		const esc = bs.filter((b) => b.papel.escuta), resp = bs.filter((b) => !b.papel.escuta);
		out.invadiu = esc.filter((b) => porComp(b.k) > 0).length;
		out.respondeu = resp.filter((b) => porComp(b.k) > 0).length;
		out.resumo = `invadiu ${out.invadiu}/${esc.length} · respondeu ${out.respondeu}/${resp.length}`;
		linhas = [['Invadiu o solista', `${out.invadiu} de ${esc.length}`, 'compassos em que você tocou enquanto ele falava'], ['Respondeu no respiro', `${out.respondeu} de ${resp.length}`, '']];
	} else if (c.conversa === 'fill') {
		const lev = bs.filter((b) => !b.papel.fill).map((b) => porComp(b.k)), fil = bs.filter((b) => b.papel.fill).map((b) => porComp(b.k));
		out.levada = med(lev);
		out.fill = med(fil);
		out.dpLevada = dp(lev);
		out.resumo = `levada ${f0(out.levada)} notas · fill ${f0(out.fill)}`;
		linhas = [['Notas na levada', `${f0(out.levada)} ±${f0(out.dpLevada)}`, 'constante é o ponto: o mesmo número todo compasso'], ['Notas no fill', `${f0(out.fill)}`, 'o fill mora só no 4º compasso']];
	} else {
		const a = bs.filter((b) => !b.papel.metade).map((b) => porComp(b.k)), bb = bs.filter((b) => b.papel.metade).map((b) => porComp(b.k));
		out.razao = med(a) ? Math.round((100 * (med(bb) ?? 0)) / med(a)) : null;
		out.resumo = `densidade ${out.razao ?? '–'}% (alvo 50%)`;
		linhas = [['Densidade na segunda metade', `${out.razao ?? '–'}%`, 'alvo 50% das notas, mantendo o mesmo bolso']];
	}
	if (bs.length >= 4) guardar(out);
	resultado(linhas, r.cancelado);
}

// ---------- Intenções e A/B cego ----------
async function jogarIntencoes(c) {
	const pg = sortearProgressao(c.forma || 'iiVI');
	const takes = [];
	for (let i = 0; i < 3; i++) {
		const [id, nome, txt] = INTENCOES[i];
		$('#bestado').innerHTML = `Take ${i + 1} de 3: <b>${nome}</b> · ${txt}`;
		$('#btira').innerHTML = '';
		$('#bir').disabled = false;
		if (i > 0) {
			$('#bir').textContent = `▶ Take ${i + 1}: ${nome}`;
			await new Promise((ok) => ($('#bir').onclick = ok));
		}
		const m = await motor({g: c.g, bpm: c.bpm, compassos: 8, papel: () => ({bateria: 'cheia', avalia: true}), progressao: pg.acordes, aoCompasso: (res) => pintarCompasso(res), aoTempo: tempos, aoInicio: (k) => ($('#acorde-agora').textContent = pg.acordes[k - 1] ?? '')}).catch(() => null);
		if (!m) return ($('#bestado').innerHTML = '<span class="erro">Microfone negado ou indisponível.</span>');
		botaoParar(m);
		const r = await m.pronto;
		if (r.cancelado) return;
		const notas = notasDoTake(r);
		const av = r.barras.slice(1).filter((b) => b?.res?.n);
		takes.push({id, nome, take: r.take, ini: (r.barras[1]?.t ?? 0) - r.take.inicioCtx + r.lat, barDur: r.barDur,
			media: med(av.map((b) => b.res.media)), notas: notas.length / 8, dur: med(notas.map((n) => ((n.fim - n.t) / r.sBeat) * 100))});
	}
	const out = {tipo: 'intencoes', rotulo: pg.nome, bpm: c.bpm, takes: takes.map((t) => ({id: t.id, media: t.media, notas: t.notas, dur: t.dur}))};
	$('#bres').innerHTML = `<h2>O que mudou</h2><table class="tabela-banda"><tr><th></th><th>bolso</th><th>notas/comp.</th><th>duração</th></tr>${takes.map((t) => `<tr><td>${t.nome}</td><td>${mais(t.media)} ms</td><td>${f0(t.notas)}</td><td>${f0(t.dur)}% do tempo</td></tr>`).join('')}</table>
	<p class="peq">Se as três linhas são quase iguais, a intenção não chegou ao som.</p>
	<h2>A/B cego</h2><p class="peq">Um trecho de 4 compassos de um dos takes, sorteado. Diga qual intenção era. 3 rodadas.</p>
	<div class="botoes"><button class="principal" id="ab-ouvir">▶ Ouvir o trecho</button></div><div class="botoes" id="ab-resp">${takes.map((t, i) => `<button data-ab="${i}" disabled>${t.nome}</button>`).join('')}</div><p id="ab-placar" class="peq"></p>`;
	let rodada = 0, acertos = 0, atual = null, fonte = null;
	$('#ab-ouvir').onclick = () => {
		if (rodada >= 3) return;
		atual ??= Math.floor(Math.random() * takes.length);
		const t = takes[atual];
		const sr = t.take.sr, i0 = Math.max(0, Math.round((t.ini + t.barDur * 2) * sr));
		fonte?.stop();
		fonte = A.tocarBuffer(t.take.dados.subarray(i0, i0 + Math.round(t.barDur * 4 * sr)), sr);
		$$('[data-ab]').forEach((b) => (b.disabled = false));
	};
	$$('[data-ab]').forEach((b) => (b.onclick = () => {
		fonte?.stop();
		const ok = Number(b.dataset.ab) === atual;
		acertos += ok ? 1 : 0;
		rodada++;
		$('#ab-placar').textContent = `${ok ? 'Acertou' : `Era ${takes[atual].nome}`}. ${acertos} de ${rodada}.${rodada >= 3 ? ' Fim.' : ''}`;
		atual = null;
		$$('[data-ab]').forEach((x) => (x.disabled = true));
		if (rodada >= 3) {
			out.ab = acertos;
			out.resumo = `A/B ${acertos}/3 · bolsos ${takes.map((t) => mais(t.media)).join(' / ')}`;
			guardar(out);
		}
	}));
	$('#bir').textContent = '▶ De novo';
	$('#bir').onclick = () => tela('intencoes');
}
