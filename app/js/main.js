// Telas do app. Hoje (treino guiado), Mapa (trilhas e provas), Drill (gravação e avaliação),
// Ferramentas (metrônomo, groove, afinador, jogo do braço, estudo de música, gravação livre,
// calibração) e Perfil (nível, radar, conquistas, recordes, ajustes).
import * as E from './estado.js';
import * as A from './audio.js';
import * as J from './jogo.js';
import {avaliar, medirLatencia, refinarLatencia, alturaAoVivo, detectarAtaques} from './analise.js';
import {renderTab} from './tab.js';
import {renderPartitura, notaSolta} from './partitura.js';
import * as Lt from './leitura.js';
import * as Hm from './harmonia.js';
import * as T from './treinador.js';
import * as G from './groove-ui.js';
import * as Pm from './progmus.js';
import * as R from './raiox.js';
import * as P from './professor.js';
import * as H from './habito.js';
import * as Tm from './telemetria.js';
import * as C from './curso.js';
import * as V from './video.js';
import * as Br from './braco.js';
import * as Ap from './aprender.js';
import * as Bd from './banda.js';
import * as Sm from './som.js';
import * as Pc from './palco.js';
import * as Ld from './laudo.js';
import {fraseDoDia} from './frases.js';
import {parseProgressao, parseLinha, conjuntoEscala, freqMidi, nomeMidi, nomePc, CORDAS, AFINACOES, gerarWalking, NOMES, ESCALAS} from './musica.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const tela = $('#tela');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const fmt = (v, d = 0) => (v == null || Number.isNaN(v) ? '–' : Number(v).toFixed(d));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let parar = [];
const limpar = () => {
	parar.forEach((f) => {
		try { f(); } catch {}
	});
	parar = [];
};

// ---------- peças visuais ----------
// o sismógrafo do logo: linha calma, o golpe grave que desenha a raiz (√), a vibração que fica
const SIMBOLO = `<svg viewBox="40 96 432 308" aria-hidden="true"><path d="M48 266 L 120 266 L 140 252 L 160 280 L 180 266 L 200 266 L 236 392 L 296 108 L 318 300 L 340 220 L 360 288 L 382 240 L 402 276 L 420 254 L 440 268 L 464 264" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function anel(frac, {tam = 44, esp = 4, cor = 'url(#gOuro)', fundo = true} = {}) {
	const r = (tam - esp) / 2;
	const c = 2 * Math.PI * r;
	return `<svg width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}"><defs>
		<linearGradient id="gOuro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5b84a"/><stop offset="1" stop-color="#ff7a3d"/></linearGradient>
		<linearGradient id="gRoxo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c3b8ff"/><stop offset="1" stop-color="#7c6cff"/></linearGradient>
		<linearGradient id="gVerde" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7af0bf"/><stop offset="1" stop-color="#22b979"/></linearGradient></defs>
		${fundo ? `<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" stroke-width="${esp}" class="trilho"/>` : ''}
		<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" stroke-width="${esp}" class="progresso-anel" stroke="${cor}" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-alvo="${c * (1 - Math.max(0, Math.min(1, frac)))}"/></svg>`;
}
// anima anéis e números depois de pintar
function animar(raiz = tela) {
	requestAnimationFrame(() => requestAnimationFrame(() => {
		$$('.progresso-anel', raiz).forEach((c) => c.setAttribute('stroke-dashoffset', c.dataset.alvo));
		$$('[data-conta]', raiz).forEach((el) => {
			const alvo = Number(el.dataset.conta);
			const t0 = performance.now();
			const passo = (t) => {
				const k = Math.min(1, (t - t0) / 900);
				el.textContent = Math.round(alvo * (1 - Math.pow(1 - k, 3)));
				if (k < 1) requestAnimationFrame(passo);
			};
			requestAnimationFrame(passo);
			setTimeout(() => (el.textContent = alvo), 1100); // sem animação (aba em segundo plano), o número final aparece igual
		});
	}));
}
function confete(n = 70) {
	const c = document.createElement('div');
	c.className = 'confete';
	const cores = ['#f5b84a', '#ff7a3d', '#3ddc97', '#9c8cff', '#f2efe8'];
	c.innerHTML = Array.from({length: n}, () => `<i style="left:${Math.random() * 100}%;background:${cores[Math.floor(Math.random() * 5)]};animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * 0.4}s;transform:rotate(${Math.random() * 360}deg)"></i>`).join('');
	document.body.appendChild(c);
	setTimeout(() => c.remove(), 3800);
}
let caixaToasts = null;
function toast(icone, titulo, texto) {
	caixaToasts ??= Object.assign(document.createElement('div'), {className: 'toasts'});
	if (!caixaToasts.isConnected) document.body.appendChild(caixaToasts);
	const t = document.createElement('div');
	t.className = 'toast';
	t.innerHTML = `<div class="medalha">${esc(icone)}</div><div><b>${esc(titulo)}</b><small>${esc(texto)}</small></div>`;
	caixaToasts.appendChild(t);
	setTimeout(() => t.remove(), 4300);
}
function modal(html, aoFechar) {
	const m = document.createElement('div');
	m.className = 'modal';
	m.innerHTML = `<div class="caixa">${html}<button class="principal grande" data-fechar>Continuar</button></div>`;
	m.querySelector('[data-fechar]').onclick = () => {
		m.remove();
		aoFechar?.();
	};
	document.body.appendChild(m);
}
// ---------- saída de áudio: como o aluno está ouvindo ----------
const DICA_SAIDA = {
	alto: 'O microfone ouve o baixo (amp ou baixo acústico) e o clique. A latência se acha sozinha no clique.',
	bluetooth: 'O som chega 150-300 ms atrasado e o app desconta a latência calibrada. O microfone do celular precisa ouvir o baixo: com o fone ligado no amp e o som do amp desligado, ele não ouve nada (use USB, se o seu amp tiver).',
	fone: 'Fone com fio no celular: o microfone ouve só o baixo, e o groove toca com bateria completa.',
	usb: 'Amp ou interface com áudio USB (por exemplo NUX Mighty Plug Pro ou Mighty Space): cabo USB-C no celular, o baixo entra direto e o fone fica no amp. A medição mais limpa.',
};
function textoSaida() {
	const s = E.saida(), l = E.latencia();
	const nome = E.SAIDAS[s].curto;
	if (l == null) return s === 'alto' ? `${nome}: sem calibração ainda (o app tenta achar o clique na gravação). <a href="#ferramentas/calibrar">Calibrar</a>` : `<b>${nome} sem calibração</b>: o app não sabe o atraso do som. <a href="#ferramentas/calibrar">Calibrar tocando junto (1 min)</a>`;
	return `${nome} · latência ${Math.round(l * 1000)} ms. 1 compasso de contagem.`;
}
function chipSaida() {
	const s = E.SAIDAS[E.saida()];
	return `<button class="chip-saida" data-chip-saida type="button">${s.ic} ${s.curto} ▾</button>`;
}
// abre a escolha; resolve com true quando a saída mudou
function escolherSaida({titulo = 'Como você está ouvindo?', confirmar = false} = {}) {
	return new Promise((ok) => {
		const m = document.createElement('div');
		m.className = 'modal';
		const atual = E.saida();
		m.innerHTML = `<div class="caixa folha-saida"><p class="peq">SAÍDA DE SOM</p><h3>${titulo}</h3>
			${Object.entries(E.SAIDAS).map(([k, v]) => {
				const l = E.estado.config.latencias?.[k] ?? (k === 'alto' ? E.estado.config.latencia : null);
				return `<button class="opcao-saida ${k === atual ? 'atual' : ''}" data-s="${k}"><b>${v.ic} ${v.nome}</b><small>${DICA_SAIDA[k]}</small><i>${l != null ? `calibrado: ${Math.round(l * 1000)} ms` : k === 'alto' ? 'acha a latência sozinho' : 'precisa calibrar'}</i></button>`;
			}).join('')}
			<label class="entrada-audio">Entrada <select id="s-entrada"><option value="">Microfone do celular (padrão)</option></select></label>
			<p class="peq">A interface USB aparece na lista depois que o microfone foi liberado uma vez.</p>
			${confirmar ? '' : '<button class="fantasma-btn" data-fechar>Fechar</button>'}</div>`;
		document.body.appendChild(m);
		A.entradasDeAudio().then((ls) => {
			const sel = m.querySelector('#s-entrada');
			ls.filter((d) => d.deviceId && d.deviceId !== 'default').forEach((d, i) => sel.insertAdjacentHTML('beforeend', `<option value="${esc(d.deviceId)}" ${E.estado.config.entrada === d.deviceId ? 'selected' : ''}>${esc(d.label || `Entrada ${i + 1}`)}</option>`));
		});
		const fechar = (mudou) => {
			const sel = m.querySelector('#s-entrada');
			const entradaMudou = (E.estado.config.entrada ?? '') !== sel.value;
			E.estado.config.entrada = sel.value;
			A.preferencias.entrada = sel.value;
			E.salvar();
			m.remove();
			ok(mudou || entradaMudou);
		};
		m.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => {
			const antes = E.saida();
			E.estado.config.saida = b.dataset.s;
			E.estado.config.saidaConfirmada = E.hoje();
			fechar(antes !== b.dataset.s);
		}));
		m.querySelector('[data-fechar]')?.addEventListener('click', () => fechar(false));
	});
}
// uma vez por dia, antes do primeiro take: confirma a saída (o aluno alterna Bluetooth e alto-falante)
async function confirmarSaida() {
	if (E.estado.config.saidaConfirmada === E.hoje()) return {mudou: false};
	const mudou = await escolherSaida({titulo: 'Antes de gravar: como você está ouvindo hoje?', confirmar: true});
	if (E.saida() !== 'alto' && E.latencia() == null) toast('📡', 'Calibre esta saída', 'Ferramentas › Calibrar › Tocando junto. Sem isso o app não mede pressa/atraso.');
	return {mudou};
}
function ligarChipSaida(aoMudar) {
	$$('[data-chip-saida]').forEach((b) => (b.onclick = async () => {
		await escolherSaida();
		aoMudar?.();
	}));
}

// Comemora o que o jogo devolveu: som de instrumento real, confete, toasts e modal de nível.
function comemorar(eventos, aprovado) {
	if (aprovado) {
		A.somUI('aprovado');
		navigator.vibrate?.(30);
	}
	let atraso = 900;
	for (const e of eventos) {
		if (e.tipo === 'conquista') {
			setTimeout(() => {
				A.somUI('conquista');
				toast(e.conquista.icone, `Conquista: ${e.conquista.nome}`, `${e.conquista.desc} · +${e.conquista.xp} XP`);
			}, atraso);
			atraso += 900;
		} else if (e.tipo === 'dominado') setTimeout(() => toast('★', 'Drill dominado', e.drill.titulo), (atraso += 700));
		else if (e.tipo === 'escudo') setTimeout(() => toast('🛡', 'Escudo ganho', 'Protege um dia perdido da sequência'), (atraso += 700));
		else if (e.tipo === 'meta') setTimeout(() => {
			A.somUI('nivel');
			toast('📆', 'Meta da semana batida', `${e.meta} XP. Próxima semana a meta recomeça.`);
			confete(120);
		}, (atraso += 900));
		else if (e.tipo === 'desafio') setTimeout(() => toast('☀', 'Desafio do dia feito', `Sequência de desafios: ${e.seq} ${e.seq === 1 ? 'dia' : 'dias'}`), (atraso += 700));
		else if (e.tipo === 'nivelJogo') setTimeout(() => toast('⬆', `Nível ${e.nivel} no ouvido harmônico`, 'Perguntas mais difíceis a partir da próxima rodada'), (atraso += 700));
		else if (e.tipo === 'proxMusica') setTimeout(() => toast('🎧', e.nivelNovo ? `Nível ${e.musica.nivel} aberto` : 'Próxima música liberada', `Música da vez: ${e.musica.titulo}`), (atraso += 900));
		else if (e.tipo === 'dia') setTimeout(() => toast('◆', 'Treino do dia completo', `Semana: ${H.semana(H.segunda(E.hoje())).dias}/${H.META_SEMANA} dias · +100 XP`), (atraso += 700));
	}
	const nv = eventos.find((e) => e.tipo === 'nivel');
	const pv = eventos.find((e) => e.tipo === 'prova');
	const xv = eventos.find((e) => e.tipo === 'exame');
	if (aprovado || nv || pv || xv) confete(nv || pv || xv ? 160 : 60);
	if (xv) setTimeout(() => {
		A.somUI('nivel');
		const prox = C.nivelAtual();
		modal(`<p class="peq">EXAME APROVADO</p><div class="grande-num">${xv.nivel.id}</div><h3 style="margin-top:10px">${esc(xv.nivel.nome)}</h3><p class="sub">+1000 XP. ${prox ? `Agora: ${prox.id} · ${esc(prox.nome)}.` : 'Curso fechado.'}</p>`);
	}, atraso + 900);
	if (nv) setTimeout(() => {
		A.somUI('nivel');
		modal(`<p class="peq">NOVO NÍVEL</p><div class="grande-num">${nv.nivel}</div><h3 style="margin-top:10px">${esc(nv.titulo)}</h3><p class="sub">${nv.novoTitulo ? 'Novo título desbloqueado.' : `Faltam ${J.nivel().falta} XP para o próximo.`}</p>`);
	}, atraso + 300);
	if (pv) setTimeout(() => {
		A.somUI('nivel');
		modal(`<p class="peq">PROVA FINAL</p><div class="grande-num">🎓</div><h3 style="margin-top:10px">${esc(pv.modulo.titulo)}</h3><p class="sub">Módulo concluído. +500 XP. O próximo módulo da trilha está aberto.</p>`);
	}, atraso + 600);
}

// ---------- roteador ----------
const rotas = {hoje: telaHoje, comeco: telaComeco, mapa: telaMapa, modulo: telaModulo, drill: telaDrill, prova: telaProva, exame: telaExame, portfolio: telaPortfolio, desafio: telaDesafio, fim: telaFim, ouvido: telaOuvido, musica: telaMusica, harmonia: telaHarmonia, relatorio: telaRelatorio, ferramentas: telaFerramentas, perfil: telaPerfil, groove: (a, q) => G.telaGroove(a, q), gjogo: (a, q) => G.telaJogoGroove(a, q), progmus: (a) => Pm.tela(a), braco: telaBraco, rodizio: telaRodizio, banda: (a) => Bd.tela(a), som: () => Sm.tela(), palco: () => Pc.tela(), laudo: () => Ld.tela()};
let jaPintou = false;
function ir() {
	// volta sem culpa: o dia de volta que virou presença ganha o bônus; semana de 3 dias consertada
	// (antes de pintar, para a tela já mostrar o XP e a semana certos)
	const b = H.bonusDeRetorno();
	const ev = b ? J.bonus(b, 'Voltou') : null;
	const consertou = H.verificarConserto();
	// View Transition só depois da primeira tela, e com rede de segurança: se o navegador não
	// desenhar quadro (aba em segundo plano, app voltando do fundo), a tela pinta mesmo assim
	let pintou = false;
	const pintar = () => {
		if (pintou) return;
		pintou = true;
		irAgora();
	};
	const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (jaPintou && document.startViewTransition && !calmo && document.visibilityState === 'visible') {
		try {
			const vt = document.startViewTransition(pintar);
			// troca rápida de tela pula a transição anterior: não é erro
			for (const k of ['ready', 'finished', 'updateCallbackDone']) vt[k]?.catch(() => {});
		} catch {}
		setTimeout(pintar, 150);
	} else pintar();
	jaPintou = true;
	if (ev) setTimeout(() => {
		toast('↺', 'Voltou', `+${b} XP. O que conta é voltar.`);
		comemorar(ev, false);
	}, 600);
	if (consertou) setTimeout(() => toast('◆', 'Semana consertada', 'A semana passada fechou firme com este treino.'), 900);
}
function irAgora() {
	limpar();
	const [caminho, q = ''] = (location.hash.slice(1) || 'hoje').split('?');
	const [nome, arg] = caminho.split('/');
	const params = new URLSearchParams(q);
	(rotas[nome] ?? telaHoje)(arg, params);
	const aba = {comeco: 'hoje', drill: 'mapa', modulo: 'mapa', prova: 'mapa', exame: 'mapa', portfolio: 'perfil', desafio: 'hoje', fim: 'hoje', relatorio: 'hoje', musica: 'ouvido', harmonia: 'ouvido', gjogo: 'groove', progmus: 'ouvido', braco: 'mapa', rodizio: 'hoje', banda: 'ferramentas', som: 'ferramentas', palco: 'hoje', laudo: 'ferramentas'}[nome] ?? nome;
	$$('nav a').forEach((a) => a.classList.toggle('ativo', a.getAttribute('href') === `#${aba}`));
	window.scrollTo(0, 0);
}
window.addEventListener('hashchange', ir);

// tempo de prática: conta enquanto o app está aberto num drill ou ferramenta; pausa para as mãos a cada 30 min
let ultimaPausa = 0;
setInterval(() => {
	const r = location.hash.slice(1).split(/[/?]/)[0];
	if (document.visibilityState !== 'visible' || !['drill', 'ferramentas', 'prova', 'desafio', 'gjogo', 'harmonia', 'musica', 'progmus'].includes(r)) return;
	E.adicionarMinutos(0.5);
	const m = E.estado.sessoes[E.hoje()] ?? 0;
	if (Math.floor(m / 30) > ultimaPausa && m >= 30) {
		ultimaPausa = Math.floor(m / 30);
		toast('✋', 'Pausa de 2 minutos', 'Solte punhos e ombros, alongue os dedos. Tendinite custa meses.');
	}
}, 30000);

// ---------- treino guiado ----------
const chave = E.chaveItem;
// plano mínimo: só a etapa principal (o drill de onde parou); feita, o dia já conta
function planoMinimoItem(p) {
	return p.itens.find((i) => i.papel?.startsWith('Principal')) ?? p.itens.find((i) => i.tipo === 'drill') ?? p.itens[0];
}
function proximoItem() {
	const p = E.planoDoDia();
	if (p.modo === 'minimo') {
		const i = planoMinimoItem(p);
		return i && !p.feitos[chave(i)] ? i : undefined;
	}
	return p.itens.find((i) => i.tipo !== 'escudo' && !p.feitos[chave(i)]);
}
function linkItem(i, sessao = true) {
	const s = sessao ? 's' : '';
	if (i.tipo === 'drill') return `#drill/${i.id}?${[s, i.revisao ? 'meta' : '', i.frio ? `frio=${i.frio}` : ''].filter(Boolean).join('&')}`;
	if (i.tipo === 'prova') return `#prova/${i.modulo}?${s}`;
	if (i.tipo === 'exame') return `#exame/${i.nivel}?${s}`;
	if (i.tipo === 'harmonia') return `#harmonia/${i.jogo}?${s}`;
	if (i.tipo === 'musica') return `#musica/${i.musica}?${s}`;
	if (i.tipo === 'groove') return `#groove/dia?${s}`;
	return `#desafio?${s}`;
}
function seguirTreino() {
	const i = proximoItem();
	location.hash = i ? linkItem(i) : '#fim';
}
function xpPrevisto(i) {
	if (i.tipo === 'prova') return 500;
	if (i.tipo === 'exame') return 1000;
	if (i.tipo === 'desafio') return 30;
	if (i.tipo === 'harmonia') return 40;
	if (i.tipo === 'groove') return 70;
	if (i.tipo === 'musica') return 60 * (E.repertorio.musicas.find((m) => m.id === i.musica)?.nivel ?? 1);
	const d = E.drillPorId(i.id);
	return d ? Math.round(40 * (1 + E.fracao(d))) : 40;
}

// ---------- Hoje: o cockpit ----------
// O pulso dos 7 dias desenhado como o sismógrafo do logo, o número real da semana (ms de desvio),
// três medidores, a volta sem culpa, a energia do dia e o plano mínimo de 5 minutos.
const ESTILO_EIXO = {
	tempo: {rot: 'TEMPO', un: 'ms', meta: 12, ok: (v) => v <= 12, frac: (v) => 1 - (Math.min(30, Math.max(4, v)) - 4) / 26},
	notas: {rot: 'NOTAS', un: '%', meta: 95, ok: (v) => v >= 95, frac: (v) => Math.max(0, (v - 50) / 50)},
	dinamica: {rot: 'DINÂMICA', un: 'dB', meta: 4, ok: (v) => v <= 4, frac: (v) => 1 - Math.min(10, v) / 10},
};
function svgPulso(dias) {
	const W = 336, Hh = 64, base = 38, w = W / 7;
	const pts = (i, a) => {
		const x = i * w;
		return `M${x + w * 0.3},${base} L${x + w * 0.42},${base + a * 0.32} L${x + w * 0.56},${base - a} L${x + w * 0.66},${base + a * 0.28} L${x + w * 0.76},${base - a * 0.14} L${x + w * 0.86},${base + a * 0.06} L${x + w * 0.94},${base}`;
	};
	const picos = dias.map((d, i) => (d.presente ? `<path class="pico ${d.hoje ? 'hoje' : ''}" pathLength="1" style="animation-delay:${0.1 + i * 0.07}s" d="${pts(i, 8 + Math.min(60, Math.max(5, d.min)) / 60 * 22)}"/>` : '')).join('');
	const rot = dias.map((d, i) => `<text x="${i * w + w * 0.6}" y="${Hh - 2}" class="${d.hoje ? 'hoje' : ''}">${'DSTQQSS'[new Date(`${d.k}T12:00`).getDay()]}</text>`).join('');
	return `<svg class="pulso" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><path class="base" d="M0,${base} H${W}"/>${picos}${rot}</svg>`;
}
function svgCurva(v) {
	const W = 120, Hh = 34;
	const ok = v.filter((x) => x != null);
	if (ok.length < 2) return `<svg class="curva" viewBox="0 0 ${W} ${Hh}"><path class="base" d="M0,${Hh - 4} H${W}"/></svg>`;
	const lo = Math.min(...ok, 6), hi = Math.max(...ok, 20);
	const y = (x) => 4 + (x - lo) / (hi - lo) * (Hh - 8); // menos ms = mais alto (y pequeno)
	let d = '', pen = false;
	v.forEach((x, i) => {
		if (x == null) return (pen = false);
		d += `${pen ? 'L' : 'M'}${Math.round(i * (W / (v.length - 1)))},${Math.round(y(x))}`;
		pen = true;
	});
	const meta = Math.round(y(12));
	return `<svg class="curva" viewBox="0 0 ${W} ${Hh}"><path class="meta" d="M0,${meta} H${W}"/><path class="linha" pathLength="1" d="${d}"/></svg>`;
}
function medidor(k, v) {
	const e = ESTILO_EIXO[k];
	const tem = v != null;
	return `<div class="eixo ${tem ? (e.ok(v) ? 'ok' : 'fora') : 'vazio'}"><span class="tl">${e.rot}</span><b class="num">${tem ? fmt(v, k === 'notas' ? 0 : 1) : '–'}<small>${e.un}</small></b>
		<i><em style="width:${tem ? Math.round(Math.max(0.03, e.frac(v)) * 100) : 0}%"></em><u style="left:${Math.round(e.frac(e.meta) * 100)}%"></u></i></div>`;
}
function telaHoje() {
	const h = H.habito();
	if (!h.onboarding && !Object.keys(E.estado.drills).length) return (location.hash = '#comeco');
	const retorno = H.anotarRetorno();
	const plano = E.planoDoDia();
	const f = E.feitoNoPlano(plano);
	const nv = J.nivel();
	const min = Math.round(E.estado.sessoes[E.hoje()] ?? 0);
	const prox = proximoItem();
	const firmes = H.semanasFirmes();
	const semAtual = H.semana(H.segunda(E.hoje()));
	const ex = H.eixosSemana();
	const curva = H.curvaTempo();
	const ant = curva.at(-2);
	const delta = ex.tempo != null && ant != null ? ex.tempo - ant : null;
	const proj = H.progressoProjeto();
	const en = H.energia();
	const presente = H.presenteHoje();
	const minimo = plano.modo === 'minimo';
	const diaN = H.diaDoCurso();
	const frase = fraseDoDia(E.hoje(), {seq: E.sequencia(), parado: H.diasVazios() ?? 0});
	const rt = retorno && H.TEXTO_RETORNO[retorno];
	const tp = C.temporada();
	const grade = H.grade();
	tela.innerHTML = `
	<div class="topo">
		<div><div class="marca-topo">${SIMBOLO}<span>RADIX</span></div><div class="saudacao tl">${new Date().toLocaleDateString('pt-BR', {weekday: 'long', day: 'numeric', month: 'short'})}${diaN != null && diaN < 14 ? ` · dia ${diaN} de 14` : ''}</div></div>
		<div class="status">
			<div class="pilula firme ${firmes ? '' : 'apagado'}" title="semanas firmes seguidas"><span class="ic">◆</span><b class="num">${firmes}</b><small>sem</small></div>
			<a class="anel-nivel" href="#perfil" title="Nível ${nv.n}">${anel(nv.frac)}<b>${nv.n}</b></a>
		</div>
	</div>
	<section class="cockpit entra">
		<div class="cab"><span class="tl">PULSO · 7 DIAS</span><span class="tl ${semAtual.firme ? 'ouro' : ''}">SEMANA ${semAtual.dias}/${H.META_SEMANA}${semAtual.firme ? ' · FIRME' : ''}</span></div>
		${svgPulso(H.pulso())}
		<div class="leitura">
			<div>
				<span class="tl">DESVIO · 7 DIAS</span>
				<div class="numero-heroi num">${ex.tempo != null ? `<span>${fmt(ex.tempo, 1)}</span><small>ms</small>` : '<span class="apagado">—</span><small>ms</small>'}</div>
				<span class="tl ${delta == null ? '' : delta <= 0 ? 'bom' : 'ruim'}">${delta == null ? (ex.takes ? `${ex.takes} takes · meta ≤ 12 ms` : 'sem takes medidos nesta semana') : `${delta <= 0 ? '▼' : '▲'} ${fmt(Math.abs(delta), 1)} ms vs semana passada`}</span>
			</div>
			<div class="lado-curva">${svgCurva(curva)}<span class="tl">8 SEMANAS</span></div>
		</div>
		<div class="eixos">${medidor('tempo', ex.tempo)}${medidor('notas', ex.notas)}${medidor('dinamica', ex.dinamica)}</div>
	</section>
	${tp ? `<a class="temporada mini entra" href="#mapa"><div class="cab"><span class="tl">TEMPORADA ${tp.n} · SEMANA ${tp.semana}/12${tp.nivel ? ` · ${tp.nivel}` : ''}</span><span class="tl">MAPA ›</span></div>
		<div class="trilho-12">${[...Array(12)].map((_, i) => `<i class="${i + 1 < tp.semana ? 'f' : i + 1 === tp.semana ? 'a' : ''} ${i === 5 || i === 11 ? 'marco' : ''}"></i>`).join('')}</div><b>${esc(tp.info.tema)}</b></a>` : ''}
	${rt ? `<div class="retorno entra ${retorno}"><b>${rt.t}</b><span>${rt.s}</span></div>` : ''}
	${h.intencao ? `<p class="intencao entra"><span class="tl">SE… ENTÃO</span>${esc(E.frasePlano())}</p>` : ''}
	${proj ? `<a class="projeto entra" href="#comeco?projeto">
		<div class="cab"><span class="tl">PROJETO</span><span class="tl ${proj.ritmo === 'atrás' ? 'ruim' : 'ouro'}">${proj.ritmo === 'feito' ? 'CONCLUÍDO' : `${proj.restam >= 0 ? `${proj.restam} DIAS` : 'PRAZO VENCIDO'} · ${proj.ritmo.toUpperCase()}`}</span></div>
		<h3>${esc(proj.nome)}</h3>
		<div class="trilho-proj"><em style="width:${Math.round(proj.frac * 100)}%"></em><u style="left:${Math.round(Math.min(1, proj.esperado) * 100)}%"></u></div>
		<span class="tl">${Math.round(proj.frac * 100)}% · a marca é onde você deveria estar hoje</span></a>` : `<a class="projeto vazio entra" href="#comeco?projeto"><span class="tl">PROJETO</span><h3>Defina um projeto com data</h3><span class="sub">Uma música inteira ou um módulo até uma data. É o que dá direção aos drills.</span></a>`}
	${cartaoEscolha()}
	${Pc.cartaoHoje()}
	${E.corpoAlerta() ? `<div class="retorno entra pesado"><b>Dia leve: ${E.corpoAlerta() === 'dor' ? 'você marcou dor' : 'dois dias pesados seguidos'}.</b><span>Plano de 15 min, sem exame e sem forçar velocidade. Alongue antes.</span></div>` : ''}
	${H.perguntarSubir() ? `<div class="pergunta entra"><b>7 dias, ${H.META_SEMANA}+ com presença.</b><span>Subir o plano de 20 para 30 minutos?</span><div class="botoes"><button class="botao" data-subir="0">Ficar em 20</button><button class="botao principal" data-subir="1">Subir para 30</button></div></div>` : ''}
	<section class="armar entra">
		${f.pct >= 1 || presente ? '' : `<div class="energia"><span class="tl">ENERGIA HOJE</span>${[['baixa', 'Baixa'], ['ok', 'Ok'], ['alta', 'Alta']].map(([k, t]) => `<button class="${en === k ? 'sel' : ''}" data-energia="${k}">${t}</button>`).join('')}</div>`}
		<button class="principal grande" id="comecar">${f.pct >= 1 ? 'Ver resumo do dia' : minimo ? (f.feitos ? 'Plano mínimo feito · ver resumo' : 'Armar plano mínimo · 5 min') : f.feitos ? 'Continuar treino' : `Armar treino · ${E.minutosDoDia()} min`}</button>
		${f.pct >= 1 || minimo ? '' : `<button class="minimo" id="minimo">Plano mínimo · 5 min <small>conta como dia</small></button>`}
		<div class="tl status-dia">${f.feitos}/${f.total} ETAPAS · ${min} MIN HOJE${presente ? ' · PRESENÇA ✓' : ''}${plano.nivelamento ? ' · NIVELAMENTO' : ''}</div>
	</section>
	<p class="frase-dia entra">“${esc(frase)}”</p>
	${cartaoTreinador()}
	<h2>Semanas firmes · 12 semanas</h2>
	<div class="grade-semanas">${grade.map((s) => `<div class="${s.firme ? 'firme' : ''} ${s.atual ? 'atual' : ''} ${s.conserto ? 'consertada' : ''}" title="semana de ${s.seg}: ${s.dias} dias"><i style="--n:${Math.min(7, s.dias)}"></i><span>${s.dias || ''}</span></div>`).join('')}</div>
	<p class="peq">Semana firme = ${H.META_SEMANA} dias com presença (5 min já contam). Fechou com 3? Um treino na segunda ou terça conserta.</p>
	${E.latencia() == null ? `<a class="aviso" href="#ferramentas/calibrar"><b>Calibre ${E.saida() === 'alto' ? 'antes do primeiro take (30 s)' : `o ${E.SAIDAS[E.saida()].curto} (1 min, tocando junto)`}.</b> Sem isso o app mede a regularidade, mas não sabe se você está adiantado ou atrasado.</a>` : ''}
	${precisaBackup() ? `<button class="aviso aviso-backup" id="bk-hoje"><b>💾 Seu progresso só existe neste celular.</b> ${E.estado.config.ultimoBackup ? `Último backup em ${E.estado.config.ultimoBackup}.` : 'Ainda sem backup.'} Toque para salvar no Google Drive, e-mail ou WhatsApp (1 toque).</button>` : ''}
	<h2>${minimo ? 'Plano mínimo' : 'Etapas'}</h2>
	<div class="missoes">${(minimo ? plano.itens.filter((i) => i === (planoMinimoItem(plano))) : plano.itens).map((i) => cartaoMissao(i, plano, prox)).join('')}</div>
	<div class="botoes">${minimo ? '<button class="fantasma-btn" id="completo">Voltar ao plano completo</button>' : '<button class="fantasma-btn" id="refazer">Sortear outro plano</button>'}<button class="fantasma-btn" id="nivelar">Nivelamento (10 min)</button><a class="fantasma-btn" href="#rodizio">Rodízio (15 min)</a></div>`;
	$$('[data-escolha]').forEach((b) => (b.onclick = () => (Ap.escolher(b.dataset.escolha), telaHoje())));
	$('#comecar').onclick = () => {
		if (f.pct >= 1 || (minimo && f.feitos)) return (location.hash = '#fim');
		if (!f.feitos) P.dizer(P.inicioTreino(plano, firmes), 'info');
		seguirTreino();
	};
	$$('#minimo').forEach((b) => (b.onclick = () => {
		plano.modo = 'minimo';
		E.salvar();
		seguirTreino();
	}));
	$$('#completo').forEach((b) => (b.onclick = () => {
		delete plano.modo;
		E.salvar();
		telaHoje();
	}));
	$$('[data-energia]').forEach((b) => (b.onclick = () => {
		const v = b.dataset.energia;
		H.escolherEnergia(v);
		const p = f.feitos ? plano : E.refazerPlano();
		if (v === 'baixa') p.modo = 'minimo';
		else delete p.modo;
		E.salvar();
		navigator.vibrate?.(8);
		telaHoje();
	}));
	$$('[data-subir]').forEach((b) => (b.onclick = () => {
		H.responderSubir(b.dataset.subir === '1');
		if (!f.feitos) E.refazerPlano();
		telaHoje();
	}));
	$$('#bk-hoje').forEach((b) => (b.onclick = async () => {
		await fazerBackup();
		telaHoje();
	}));
	$$('#refazer').forEach((b) => (b.onclick = () => {
		E.refazerPlano();
		telaHoje();
	}));
	$('#nivelar').onclick = () => {
		if (f.feitos && !confirm('Trocar o plano de hoje pelo nivelamento? O que já foi feito continua contando.')) return;
		E.planoNivelamento();
		telaHoje();
	};
	animar();
}
// ---------- Começo (dia 0) e projeto ----------
// Frase "se... então" (gatilho, lugar e plano para o dia ruim), horário, projeto com data e o
// nivelamento. Com ?projeto, só o projeto.
function telaComeco(_, q) {
	const h = H.habito();
	const soProjeto = q?.has('projeto');
	const i = h.intencao ?? {depois: '', onde: '', obstaculo: 'estiver exausto'};
	const p = h.projeto ?? {};
	const c = E.estado.config;
	const daqui = (n) => H.somaDias(E.hoje(), n);
	const modA = E.moduloAtivo('A'), modB = E.moduloAtivo('B');
	const mv = E.musicaDaVez();
	const opcoes = [
		...E.programa.modulos.map((m) => ({v: `modulo:${m.id}`, t: `Módulo ${m.id.toUpperCase()} · ${m.titulo}${m === modA || m === modB ? ' (ativo)' : ''}`})),
		...(E.repertorio?.musicas ?? []).filter((m) => E.musicaAberta(m) || E.musicaTirada(m.id)).map((m) => ({v: `musica:${m.id}`, t: `Tirar de ouvido · ${m.titulo} (${m.artista})`})),
	];
	const alvoAtual = p.alvo ? `${p.alvo.tipo}:${p.alvo.id}` : modA ? `modulo:${modA.id}` : mv ? `musica:${mv.id}` : opcoes[0]?.v;
	tela.innerHTML = `
	<div class="topo"><div><div class="marca-topo">${SIMBOLO}<span>RADIX</span></div><h1>${soProjeto ? 'Projeto' : 'Dia 0'}</h1></div></div>
	${soProjeto ? '' : `<p class="sub entra">Quatro decisões, 2 minutos. Elas valem mais que qualquer força de vontade: quem escreve quando, onde e o que fazer no dia ruim tem bem mais chance de cumprir.</p>
	<section class="passo entra"><span class="tl">1 · SE… ENTÃO</span>
		<label>Depois de <input id="c-depois" placeholder="jantar" value="${esc(i.depois)}"></label>
		<label>onde <input id="c-onde" placeholder="no quarto, com o baixo já no suporte" value="${esc(i.onde)}"></label>
		<p class="sub">…ligo o baixo e abro o Radix.</p>
		<label>Se eu <input id="c-obst" value="${esc(i.obstaculo)}"></label>
		<p class="sub">…faço o plano mínimo de 5 minutos. Ele conta como dia.</p>
	</section>
	<section class="passo entra"><span class="tl">2 · HORA E DIAS</span>
		<div class="linha-campos"><label>Lembrete <input type="time" id="c-hora" value="${esc(c.lembrete)}"></label>
		<label>Plano <select id="c-min">${[20, 30, 45, 60].map((m) => `<option value="${m}" ${m === (h.onboarding ? c.minutos : 20) ? 'selected' : ''}>${m} min</option>`).join('')}</select></label></div>
		<div class="dias-sel">${'DSTQQSS'.split('').map((l, k) => `<button type="button" class="${c.dias.includes(k) ? 'sel' : ''}" data-dia="${k}">${l}</button>`).join('')}</div>
		<p class="sub">Comece com 20. No dia 8, se você tiver 4 dias de presença, o app pergunta se sobe para 30.</p>
	</section>`}
	<section class="passo entra"><span class="tl">${soProjeto ? '' : '3 · '}PROJETO COM DATA</span>
		<label>Alvo <select id="c-alvo">${opcoes.map((o) => `<option value="${o.v}" ${o.v === alvoAtual ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select></label>
		<label>Nome (opcional) <input id="c-ptit" placeholder="ex.: fechar o relógio interno" value="${esc(p.titulo ?? '')}"></label>
		<label>Data <input type="date" id="c-pdata" value="${esc(p.data ?? daqui(56))}" min="${daqui(14)}"></label>
		<p class="sub">De 6 a 10 semanas. A barra já começa com o que você domina, e a marca mostra onde você deveria estar no dia.</p>
	</section>
	${soProjeto ? '' : `<section class="passo entra"><span class="tl">4 · NIVELAMENTO</span>
		<p class="sub">10 minutos, uma etapa de cada eixo (tempo, notas, groove, ouvido). Os primeiros takes viram o seu "antes" para sempre.</p>
	</section>`}
	<div class="botoes">${soProjeto ? `<a class="botao" href="#hoje">Cancelar</a>${h.projeto ? '<button class="botao" id="c-limpar">Sem projeto</button>' : ''}` : ''}<button class="principal grande" id="c-ok">${soProjeto ? 'Salvar projeto' : 'Começar o nivelamento'}</button></div>
	${soProjeto ? '' : '<button class="fantasma-btn" id="c-ics" style="width:100%">Baixar o lembrete para o calendário</button>'}`;
	$$('[data-dia]').forEach((b) => (b.onclick = () => b.classList.toggle('sel')));
	const ler = () => {
		if (!soProjeto) {
			const depois = $('#c-depois').value.trim();
			if (depois) h.intencao = {depois, onde: $('#c-onde').value.trim(), obstaculo: $('#c-obst').value.trim() || 'estiver exausto'};
			c.lembrete = $('#c-hora').value || c.lembrete;
			c.minutos = Number($('#c-min').value);
			const dias = $$('[data-dia].sel').map((b) => Number(b.dataset.dia));
			if (dias.length) c.dias = dias;
		}
		const [tipo, id] = $('#c-alvo').value.split(':');
		const data = $('#c-pdata').value;
		if (data && data > E.hoje()) h.projeto = {titulo: $('#c-ptit').value.trim(), alvo: {tipo, id}, data, criado: h.projeto?.alvo?.id === id ? h.projeto.criado : E.hoje()};
		E.salvar();
	};
	$$('#c-ics').forEach((b) => (b.onclick = () => {
		ler();
		baixar('radix-lembrete.ics', E.arquivoLembrete(), 'text/calendar');
	}));
	$$('#c-limpar').forEach((b) => (b.onclick = () => {
		delete h.projeto;
		E.salvar();
		location.hash = '#hoje';
	}));
	$('#c-ok').onclick = () => {
		if (!soProjeto && !$('#c-depois').value.trim()) return toast('✎', 'Falta o gatilho', 'Escreva depois de quê você vai tocar. É o item que mais pesa.');
		ler();
		if (!soProjeto) {
			h.onboarding = true;
			h.inicio ??= E.hoje();
			E.salvar();
			E.planoNivelamento();
		}
		location.hash = '#hoje';
	};
}

// Escolha da semana: 3 propostas do treinador, você escolhe 1 (autonomia).
function cartaoEscolha() {
	if (Ap.escolhaDaSemana()) return '';
	const ps = Ap.propostas();
	if (ps.length < 2) return '';
	return `<section class="escolha entra"><span class="tl">FOCO DA SEMANA · VOCÊ ESCOLHE</span><p class="peq">O escolhido vem primeiro no plano até domingo.</p>
		${ps.map((x) => `<button class="opcao" data-escolha="${x.d.id}"><b>${esc(x.d.titulo)}</b><small>${esc(x.d.modulo.titulo)} · ${esc(x.porque)}</small></button>`).join('')}</section>`;
}

// Rodízio: 4 drills, 12 takes, troca a cada take, andamento e tom mudando a cada volta.
function telaRodizio(arg, q) {
	if (q?.has('fim')) {
		const r = Ap.fimRodizio();
		tela.innerHTML = `<a class="voltar" href="#hoje">‹ Hoje</a><h1>Rodízio</h1>${r ? `<div class="medidas"><div><span>Takes</span><b>${r.takes}</b></div>${r.voltas.map((v, i) => `<div><span>Volta ${i + 1}</span><b>${v != null ? Math.round(v) : '–'}</b></div>`).join('')}</div>
			<p class="sub">${r.custo != null ? `Custo da troca: ${r.custo > 0 ? `${Math.round(r.custo)} pontos abaixo` : `${Math.round(-r.custo)} pontos acima`} da sua média em bloco nos mesmos drills.` : ''} Nota mais baixa que no bloco é o esperado: é a dificuldade que faz o treino ficar. O que importa é o teste frio, dias depois.</p>` : '<p class="sub">Nenhum rodízio em andamento.</p>'}
			<div class="botoes"><a class="botao principal" href="#hoje">Voltar ao plano</a></div>`;
		return;
	}
	const plano = E.planoDoDia();
	const ids = [...new Set(plano.itens.filter((i) => i.tipo === 'drill' && !i.papel.startsWith('Aquec')).map((i) => i.id))];
	for (const d of E.todosDrills().filter(E.dominado)) if (ids.length < 4 && !ids.includes(d.id)) ids.push(d.id);
	const usar = ids.slice(0, 4).map(E.drillPorId).filter(Boolean);
	tela.innerHTML = `<a class="voltar" href="#hoje">‹ Hoje</a><h1>Rodízio</h1>
		<p class="sub">15 minutos, ${usar.length * 3} takes. Um take de cada drill e troca; a cada volta, o andamento e o tom mudam (normal; 8% mais lento e +2 semitons; 6% mais rápido e −2). Repetir 20 vezes o mesmo parece produtivo e some em 2 dias. Trocar custa nota agora e fica.</p>
		<div class="missoes">${usar.map((d, k) => `<div class="missao entra"><div class="icone">${k + 1}</div><div><h3>${esc(d.titulo)}</h3><div class="meta-linha">${esc(d.modulo.titulo)} · ${E.progresso(d).bpm} BPM</div></div></div>`).join('')}</div>
		<div class="botoes"><button class="principal grande" id="rod-ir" ${usar.length < 2 ? 'disabled' : ''}>▶ Começar o rodízio</button></div>`;
	$('#rod-ir').onclick = () => {
		const r = Ap.montarRodizio(usar.map((d) => d.id));
		location.hash = `#drill/${r.lista[0].id}?rod=0`;
	};
}

function cartaoMissao(i, plano, prox) {
	const feito = plano.feitos[chave(i)];
	if (i.tipo === 'escudo') return `<div class="missao feito entra"><div class="icone">🛡</div><div><div class="papel">Escudo usado</div><h3>Sequência protegida</h3></div><div></div></div>`;
	if (i.tipo === 'desafio') {
		return `<a class="missao entra ${feito ? 'feito' : ''}" href="#desafio"><div class="icone">⚑</div><div><div class="papel">${esc(i.papel)} · ${i.minutos} min</div><h3>${esc(i.texto.slice(0, 70))}${i.texto.length > 70 ? '…' : ''}</h3></div><div class="lado"><span class="xp-tag">+30</span></div></a>`;
	}
	if (i.tipo === 'harmonia') {
		const g = Hm.JOGOS[i.jogo] ?? Hm.MODOS[i.jogo];
		return `<a class="missao trilhaB entra ${feito ? 'feito' : ''}" href="${linkItem(i, false)}"><div class="icone num" style="font-size:13px">${g.icone}</div><div><div class="papel">${esc(i.papel)} · ${i.minutos} min</div><h3>${g.nome}</h3><div class="meta-linha">${Hm.MODOS[i.jogo] ? `sequência de ${J.sequenciaDesafio()} dias` : `rating ${E.progressoHarmonia(i.jogo).rating}`} · ${g.perguntas} perguntas</div></div><div class="lado"><span class="xp-tag">+${xpPrevisto(i)}</span></div></a>`;
	}
	if (i.tipo === 'groove') {
		const dia = E.grooveGeral().dias[E.hoje()];
		return `<a class="missao trilhaG entra ${feito ? 'feito' : ''}" href="${linkItem(i, false)}"><div class="icone">🥁</div><div><div class="papel">${esc(i.papel)} · ${i.minutos} min</div><h3>Groove do dia</h3><div class="meta-linha">${dia?.feitos?.length ?? 0}/3 jogos · sequência ${J.sequenciaGroove()}</div></div><div class="lado"><span class="xp-tag">+${xpPrevisto(i)}</span></div></a>`;
	}
	if (i.tipo === 'musica') {
		const mu = E.repertorio.musicas.find((x) => x.id === i.musica);
		return `<a class="missao trilhaA entra ${feito ? 'feito' : ''}" href="${linkItem(i, false)}"><div class="icone">🎧</div><div><div class="papel">${esc(i.papel)} · ${i.minutos} min</div><h3>${esc(mu?.titulo)}</h3><div class="meta-linha">${esc(mu?.artista)} · nível ${mu?.nivel}</div></div><div class="lado"><span class="xp-tag">+${xpPrevisto(i)}</span></div></a>`;
	}
	if (i.tipo === 'exame') {
		const n = C.nivel(i.nivel);
		return `<a class="missao prova entra ${feito ? 'feito' : ''}" href="${linkItem(i, false)}"><div class="icone">◇</div><div><div class="papel">${esc(i.papel)} · ${i.minutos} min</div><h3>${esc(n?.id)} · ${esc(n?.nome)}</h3><div class="meta-linha">3 peças no BPM meta, nota ≥ ${C.notaExame(n)}</div></div><div class="lado"><span class="xp-tag">+1000</span></div></a>`;
	}
	if (i.tipo === 'prova') {
		const m = E.programa.modulos.find((x) => x.id === i.modulo);
		return `<a class="missao prova entra ${feito ? 'feito' : ''}" href="${linkItem(i, false)}"><div class="icone">🎓</div><div><div class="papel">${esc(i.papel)}</div><h3>${esc(m?.titulo)}</h3><div class="meta-linha">3 drills seguidos acima da meta</div></div><div class="lado"><span class="xp-tag">+500</span></div></a>`;
	}
	const d = E.drillPorId(i.id);
	if (!d) return '';
	const p = E.progresso(d);
	const bpm = i.revisao ? d.bpm.meta : p.bpm;
	const ic = i.papel.startsWith('Aquec') ? '♨' : i.revisao ? '↻' : /Leitura/.test(i.papel) ? '𝄞' : /Ouvido/.test(i.papel) ? '👂' : d.modulo.trilha === 'A' ? '♩' : '♯';
	return `<a class="missao entra trilha${d.modulo.trilha} ${feito ? 'feito' : ''} ${prox === i ? 'proxima' : ''}" href="${linkItem(i, false)}">
		<div class="icone">${ic}</div>
		<div><div class="papel">${esc(i.papel)} · ${i.minutos} min</div><h3>${esc(d.titulo)}</h3>
		<div class="meta-linha"><b class="num">${bpm}</b> BPM · meta ${d.bpm.meta}${p.ultimo ? ` · última nota ${p.ultimo.nota}` : ''}</div>
		<div class="barrinha"><div style="width:${E.fracao(d) * 100}%"></div></div></div>
		<div class="lado"><span class="xp-tag">+${xpPrevisto(i)}</span></div></a>`;
}

// ---------- Mapa ----------
function telaModulo(id) {
	const m = E.programa.modulos.find((x) => x.id === id);
	if (!m) return (location.hash = '#mapa');
	const liberada = J.provaLiberada(m);
	const passou = J.moduloConcluido(m);
	const dom = m.drills.filter(E.dominado).length;
	tela.innerHTML = `<a class="voltar" href="#mapa">‹ Mapa</a>
	<span class="etiqueta ${m.trilha}">Trilha ${m.trilha}</span><h1>${esc(m.titulo)}</h1><p class="objetivo">${esc(m.meta)}</p>
	<div class="cartao" style="margin-top:14px">
		<div class="peq">${dom} de ${m.drills.length} dominados</div><div class="barrinha ${m.trilha === 'B' ? 'b' : ''}"><div style="width:${E.progressoModulo(m) * 100}%"></div></div>
		${m.drills.map((d) => {
			const p = E.estado.drills[d.id];
			const domi = E.dominado(d);
			return `<a class="drill-linha" href="#drill/${d.id}"><span class="est ${domi ? 'dom' : p?.tentativas ? 'and' : ''}">${domi ? '★' : p?.tentativas ? '◐' : '○'}</span><span>${esc(d.titulo)}</span><span class="peq num">${p?.tentativas ? p.bpm : d.bpm.inicio}→${d.bpm.meta}</span></a>`;
		}).join('')}
	</div>
	<div class="cartao-prova ${passou ? 'passou' : liberada ? 'liberada' : ''}">
		<div class="peq">PROVA FINAL</div><h3>${passou ? `Aprovado em ${J.estadoJogo().provas[m.id].passou}` : liberada ? 'Liberada' : 'Bloqueada'}</h3>
		<p class="sub">${passou ? 'Módulo concluído.' : liberada ? '3 drills sorteados, acima da meta, aprovados em sequência. Errou um, recomeça.' : `Domine os ${m.drills.length} drills para liberar (${dom}/${m.drills.length}).`}</p>
		${liberada && !passou ? `<a class="botao principal grande" href="#prova/${m.id}">Fazer a prova · +500 XP</a>` : ''}
	</div>
	${m.desafios?.length ? `<h2>Desafios</h2>${m.desafios.map((t) => `<div class="info">⚑ ${esc(t)}</div>`).join('')}` : ''}`;
}

// ---------- Exame do nível (Radix 2, fase 3) ----------
function telaExame(id, q) {
	const n = C.nivel(id);
	if (!n) return (location.hash = '#mapa');
	const atual = C.nivelAtual();
	const x = C.exame(n);
	const s = q.has('s') ? '&s' : '';
	const pronto = C.exameSugerido(n);
	const bloqueado = !C.passou(n) && atual && atual.id !== n.id;
	tela.innerHTML = `<a class="voltar" href="#mapa">‹ Mapa</a>
	<span class="etiqueta prova">Exame · ${n.id}</span><h1>${esc(n.nome)}</h1>
	<p class="objetivo">${esc(n.meta)}</p>
	<p class="sub">${n.exame?.pecas ?? 3} peças sorteadas do nível, no BPM meta, aprovadas em sequência e com nota ≥ ${C.notaExame(n)}. Errou uma, volta para a primeira. ${pronto ? '' : '<b>Nivelamento:</b> os módulos ainda não estão concluídos, mas quem passa pula o nível inteiro.'} ${x.tentativas ? `Tentativas hoje: ${x.tentativas}.` : ''}</p>
	${bloqueado ? `<div class="cartao-prova"><h3>Faça antes o exame do ${atual.id}</h3><a class="botao principal grande" href="#exame/${atual.id}">Exame do ${atual.id}</a></div>` : `
	<div class="missoes">${x.drills.map((did, k) => {
		const d = E.drillPorId(did);
		const est = x.passou || k < x.etapa ? 'feito' : '';
		return `<div class="missao ${est} entra"><div class="icone">${k + 1}</div><div><h3>${esc(d.titulo)}</h3><div class="meta-linha">${C.bpmExame(d)} BPM · ${esc(d.modulo.titulo)}${x.notas?.[k] != null ? ` · nota ${x.notas[k]}` : ''}</div></div><div class="lado">${k === x.etapa && !x.passou ? '<span class="xp-tag">agora</span>' : ''}</div></div>`;
	}).join('')}</div>
	${x.passou ? `<div class="cartao-prova passou"><h3>Aprovado em ${x.passou}${x.media ? ` · média ${x.media}` : ''}</h3><p class="sub">O ${n.id} conta como concluído.</p></div>` : `<a class="botao principal grande" href="#drill/${x.drills[x.etapa]}?exame=${n.id}${s}">${x.etapa ? `Continuar na peça ${x.etapa + 1}` : 'Começar o exame'} · +1000 XP</a>`}`}`;
}

// ---------- Portfólio: a prova de cada semana ----------
function wav(pcm, sr) {
	const b = new ArrayBuffer(44 + pcm.length * 2);
	const v = new DataView(b);
	const w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
	w(0, 'RIFF');
	v.setUint32(4, 36 + pcm.length * 2, true);
	w(8, 'WAVE');
	w(12, 'fmt ');
	v.setUint32(16, 16, true);
	v.setUint16(20, 1, true);
	v.setUint16(22, 1, true);
	v.setUint32(24, sr, true);
	v.setUint32(28, sr * 2, true);
	v.setUint16(32, 2, true);
	v.setUint16(34, 16, true);
	w(36, 'data');
	v.setUint32(40, pcm.length * 2, true);
	new Int16Array(b, 44).set(pcm);
	return new Blob([b], {type: 'audio/wav'});
}
async function telaPortfolio() {
	tela.innerHTML = `<a class="voltar" href="#perfil">‹ Perfil</a><span class="tl">PORTFÓLIO</span><h1>Provas da semana</h1>
	<p class="sub">O melhor take de cada semana fica guardado aqui, para sempre, com os números que o app mede. O que ele não mede (som, groove, escolhas) é você quem dá a nota, ou um professor ouvindo o áudio.</p><div id="pf"><p class="peq">Carregando…</p></div>`;
	const lista = await E.provasSemana();
	if (!$('#pf')) return;
	if (!lista.length) return ($('#pf').innerHTML = '<p class="peq">Nenhum take ainda. O primeiro take gravado da semana já entra aqui.</p>');
	const dc = (x) => x.split('-').reverse().slice(0, 2).join('/');
	$('#pf').innerHTML = lista.map((p, k) => {
		const r = C.rubrica(p.semana);
		return `<section class="prova-semana entra">
			<div class="cab"><span class="tl">SEMANA DE ${dc(p.semana)}${p.semana === H.segunda(E.hoje()) ? ' · EM CURSO' : ''}</span><span class="tl ${p.aprovado ? 'bom' : 'ruim'}">${p.aprovado ? 'APROVADO' : 'REPROVADO'} · ${p.nota}</span></div>
			<h3>${esc(p.titulo ?? p.drill)}</h3><span class="peq">${p.bpm} BPM · ${dc(p.data)}</span>
			<div class="tres"><div><b>±${fmt(p.dv, 1)}</b><span class="tl">MS TEMPO</span></div><div><b>${p.ac == null ? '—' : `${fmt(p.ac)}%`}</b><span class="tl">NOTAS</span></div><div><b>${p.dn == null ? '—' : fmt(p.dn, 1)}</b><span class="tl">DB DINÂMICA</span></div></div>
			<div class="rubrica">${C.RUBRICA.map(([c, t]) => `<div><span class="tl">${t.toUpperCase()}</span><span class="estrelas">${[1, 2, 3, 4, 5].map((v) => `<button data-sem="${p.semana}" data-c="${c}" data-v="${v}" class="${(r[c] ?? 0) >= v ? 'sel' : ''}" aria-label="${t} ${v}">●</button>`).join('')}</span></div>`).join('')}</div>
			<div class="botoes"><button data-ouvir="${k}">▶ Ouvir</button><button data-enviar="${k}">↗ Enviar para um professor</button></div>
		</section>`;
	}).join('');
	$$('[data-sem]').forEach((b) => (b.onclick = () => {
		C.darNota(b.dataset.sem, b.dataset.c, Number(b.dataset.v));
		$$(`[data-sem="${b.dataset.sem}"][data-c="${b.dataset.c}"]`).forEach((x) => x.classList.toggle('sel', Number(x.dataset.v) <= Number(b.dataset.v)));
		navigator.vibrate?.(6);
	}));
	let fonte = null, ctxP = null;
	$$('[data-ouvir]').forEach((b) => (b.onclick = async () => {
		const p = lista[Number(b.dataset.ouvir)];
		try {
			fonte?.stop();
		} catch {}
		ctxP ??= new AudioContext();
		await ctxP.resume();
		const buf = ctxP.createBuffer(1, p.pcm.length, p.sr);
		buf.getChannelData(0).set(Float32Array.from(p.pcm, (v) => v / 32767));
		fonte = ctxP.createBufferSource();
		fonte.buffer = buf;
		fonte.connect(ctxP.destination);
		fonte.start();
	}));
	parar.push(() => {
		try {
			fonte?.stop();
			ctxP?.close();
		} catch {}
	});
	$$('[data-enviar]').forEach((b) => (b.onclick = async () => {
		const p = lista[Number(b.dataset.enviar)];
		const r = C.rubrica(p.semana);
		const nome = `radix-semana-${p.semana}-${p.drill}.wav`;
		const texto = `Radix · prova da semana de ${dc(p.semana)}: ${p.titulo} a ${p.bpm} BPM. Medido: tempo ±${fmt(p.dv, 1)} ms, notas ${p.ac == null ? '—' : `${fmt(p.ac)}%`}, dinâmica ${p.dn == null ? '—' : `${fmt(p.dn, 1)} dB`}, nota ${p.nota}.${Object.keys(r).length ? ` Minha nota: ${C.RUBRICA.map(([c, t]) => `${t.toLowerCase()} ${r[c] ?? '–'}/5`).join(', ')}.` : ''} O que você ouve no som, no groove e nas escolhas?`;
		const arq = new File([wav(p.pcm, p.sr)], nome, {type: 'audio/wav'});
		if (navigator.canShare?.({files: [arq]})) {
			try {
				await navigator.share({files: [arq], text: texto, title: 'Prova da semana'});
			} catch {}
			return;
		}
		const url = URL.createObjectURL(arq);
		const a = document.createElement('a');
		a.href = url;
		a.download = nome;
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 5000);
		try {
			await navigator.clipboard?.writeText(texto);
		} catch {}
		toast('↓', 'Áudio salvo', 'O texto com os números foi copiado: cole junto com o arquivo.');
	}));
}

// ---------- Mapa em constelação (níveis R4-R9) ----------
function constelacao(n, est) {
	const mods = C.modulosDe(n);
	const W = 340, Hh = 200;
	const cx = (k) => (mods.length === 2 ? [W * 0.28, W * 0.72][k] : [W * 0.2, W * 0.5, W * 0.8][k]);
	const cy = (k) => (mods.length === 3 && k === 1 ? 128 : 118);
	const gx = W / 2, gy = 26;
	const passou = C.passou(n);
	let svg = `<svg viewBox="0 0 ${W} ${Hh}" class="const-svg" role="img" aria-label="Constelação do ${n.id}">`;
	// portão (exame) ligado aos módulos
	mods.forEach((m, k) => {
		const ok = E.moduloConcluido(m);
		svg += `<line x1="${gx}" y1="${gy}" x2="${cx(k)}" y2="${cy(k)}" class="fio ${ok || passou ? 'aceso' : ''}"/>`;
	});
	mods.forEach((m, k) => {
		const ds = m.drills;
		const r = ds.length > 5 ? 46 : 40;
		const pts = ds.map((d, i) => {
			const a = -Math.PI / 2 + (i / ds.length) * Math.PI * 2;
			return [cx(k) + Math.cos(a) * r, cy(k) + Math.sin(a) * r * 0.72, d];
		});
		const cor = m.trilha === 'A' ? 'a' : 'b';
		svg += `<a href="#modulo/${m.id}" class="mod-${cor}">`;
		svg += `<polygon points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}" class="contorno"/>`;
		for (const [x, y, d] of pts) {
			const dom = E.dominado(d);
			const and = !dom && E.estado.drills[d.id]?.tentativas;
			svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${dom ? 4.6 : and ? 3.4 : 2.4}" class="estrela ${dom ? 'dom' : and ? 'and' : ''}"><title>${esc(d.titulo)}</title></circle>`;
		}
		const pct = Math.round(E.progressoModulo(m) * 100);
		svg += `<circle cx="${cx(k)}" cy="${cy(k)}" r="13" class="nucleo ${E.moduloConcluido(m) ? 'ok' : ''}"/><text x="${cx(k)}" y="${cy(k) + 4}" class="pct">${pct}</text>`;
		svg += `<text x="${cx(k)}" y="${cy(k) + 66}" class="rot">${esc(m.titulo.length > 26 ? `${m.titulo.slice(0, 25)}…` : m.titulo)}</text></a>`;
	});
	svg += `<a href="#exame/${n.id}"><rect x="${gx - 11}" y="${gy - 11}" width="22" height="22" transform="rotate(45 ${gx} ${gy})" class="portao ${passou ? 'ok' : est === 'atual' ? 'aberto' : ''}"/><text x="${gx}" y="${gy + 4}" class="pct">${passou ? '✓' : 'EX'}</text></a>`;
	return `${svg}</svg>`;
}
function telaMapa() {
	const total = E.todosDrills().length;
	const dom = E.todosDrills().filter(E.dominado).length;
	const atual = C.nivelAtual();
	const t = C.temporada();
	const ns = C.niveis();
	tela.innerHTML = `<div class="topo"><div><div class="saudacao">${dom} de ${total} drills dominados</div><h1>Mapa</h1></div></div>
	${t ? `<section class="temporada entra"><div class="cab"><span class="tl">TEMPORADA ${t.n} · SEMANA ${t.semana} DE 12</span><span class="tl ouro">${t.nivel ?? ''}</span></div>
		<div class="trilho-12">${[...Array(12)].map((_, i) => `<i class="${i + 1 < t.semana ? 'f' : i + 1 === t.semana ? 'a' : ''} ${i === 5 || i === 11 ? 'marco' : ''}"></i>`).join('')}</div>
		<b>${esc(t.info.tema)}</b><span class="peq">${t.info.tipo === 'normal' ? 'Foco da semana: estes drills vêm primeiro no plano.' : t.info.tipo === 'meio' ? 'Semana 6: o exame entra no plano como ensaio. Passou, pula o nível.' : t.info.tipo === 'final' ? 'Semana 12: exame do nível e o take final da temporada.' : ''}</span></section>` : ''}
	<a class="cartao link-relampago link-braco" href="#braco"><span>▦</span><div><b>Braço pessoal</b><small>O braço em perspectiva com o mapa de calor dos seus erros, da leitura e de onde você não vai. Toque numa região e ela vira drill.</small></div><span>›</span></a>
	<div class="niveis">${ns.map((n) => {
		const est = C.passou(n) ? 'feito' : n === atual ? 'atual' : 'adiante';
		const pct = Math.round(C.progressoNivel(n) * 100);
		return `<section class="nivel-c ${est} entra">
			<div class="cab"><div><span class="tl">${n.id} · ${est === 'feito' ? `APROVADO EM ${C.exame(n).passou ?? ''}` : est === 'atual' ? 'NÍVEL ATUAL' : 'ADIANTE'}</span><h3>${esc(n.nome)}</h3></div><span class="num grande-pct">${pct}<small>%</small></span></div>
			<p class="peq">${esc(n.meta)}</p>
			${constelacao(n, est)}
			${est === 'atual' ? `<a class="botao ${C.exameSugerido(n) ? 'principal' : ''}" href="#exame/${n.id}">${C.exameSugerido(n) ? `Fazer o exame do ${n.id}` : `Exame direto (nivelamento) · pula o ${n.id}`}</a>` : ''}
		</section>`;
	}).join('')}</div>`;
	animar();
}

// ---------- Braço pessoal (fase 5) ----------
// O braço em pé (casa 0 em cima), inclinado em perspectiva, com o mapa de calor da camada escolhida.
// Tocar numa casa seleciona a região de 5 casas em volta; dali sai o drill dela.
function svgBraco(camada, sel) {
	const {afin, celulas} = Br.celulas(camada);
	const S = afin.length, W = 320, mx = 26, larg = (W - mx * 2) / S, hNut = 34, hCasa = 40;
	const y = (casa) => (casa === 0 ? 0 : hNut + (casa - 1) * hCasa);
	const h = (casa) => (casa === 0 ? hNut : hCasa);
	const H = hNut + Br.CASAS * hCasa;
	const o = [`<svg class="braco-svg" viewBox="0 0 ${W} ${H + 8}" width="100%">`,
		`<defs><linearGradient id="madeira" x1="0" x2="1"><stop offset="0" stop-color="#15110d"/><stop offset=".5" stop-color="#1f1913"/><stop offset="1" stop-color="#15110d"/></linearGradient></defs>`,
		`<rect x="${mx - 6}" y="${hNut}" width="${W - mx * 2 + 12}" height="${H - hNut}" rx="4" fill="url(#madeira)" class="br-madeira"/>`];
	for (const c of [3, 5, 7, 9, 15]) o.push(`<circle cx="${W / 2}" cy="${y(c) + hCasa / 2}" r="4" class="br-marca"/>`);
	o.push(`<circle cx="${W / 2 - larg}" cy="${y(12) + hCasa / 2}" r="4" class="br-marca"/><circle cx="${W / 2 + larg}" cy="${y(12) + hCasa / 2}" r="4" class="br-marca"/>`);
	for (const c of celulas) {
		const x = mx + afin.indexOf(c.corda) * larg;
		let fill = 'transparent', op = 0;
		if (c.nivel != null) {
			if (camada === 'cobertura') (fill = '#f5b84a'), (op = 0.06 + (1 - c.nivel) * 0.7);
			else (fill = `hsl(${42 - 30 * c.nivel} 95% ${58 - 6 * c.nivel}%)`), (op = 0.22 + 0.62 * c.nivel);
		}
		o.push(`<rect x="${x + 2}" y="${y(c.casa) + 2}" width="${larg - 4}" height="${h(c.casa) - 4}" rx="6" fill="${fill}" fill-opacity="${op.toFixed(2)}" class="br-cel" data-casa="${c.casa}" data-corda="${c.corda}"><title>${c.corda}${c.casa}: ${esc(c.rotulo)}</title></rect>`);
		o.push(`<text x="${x + larg - 7}" y="${y(c.casa) + h(c.casa) - 7}" class="br-nome" text-anchor="end">${nomePc(c.midi)}</text>`);
	}
	o.push(`<line x1="${mx - 6}" x2="${W - mx + 6}" y1="${hNut}" y2="${hNut}" class="br-pestana"/>`);
	for (let c = 1; c <= Br.CASAS; c++) o.push(`<line x1="${mx - 6}" x2="${W - mx + 6}" y1="${y(c) + hCasa}" y2="${y(c) + hCasa}" class="br-traste"/>`);
	for (const c of [1, 3, 5, 7, 9, 12, 15]) o.push(`<text x="${mx - 12}" y="${y(c) + hCasa / 2 + 4}" class="br-num" text-anchor="end">${c}</text>`);
	afin.forEach((cd, i) => {
		const x = mx + i * larg + larg / 2;
		o.push(`<line x1="${x}" x2="${x}" y1="4" y2="${H}" class="br-corda" stroke-width="${(2.6 - i * 0.45).toFixed(2)}"/><text x="${x}" y="${hNut / 2 + 5}" class="br-solta" text-anchor="middle">${cd}</text>`);
	});
	if (sel != null) o.push(`<rect x="${mx - 9}" y="${y(Math.max(1, sel))}" width="${W - mx * 2 + 18}" height="${y(sel + Br.JANELA) - y(Math.max(1, sel))}" rx="8" class="br-sel"/>`);
	o.push('</svg>');
	return o.join('');
}
function telaBraco(arg, q) {
	let camada = q?.get?.('c');
	if (!camada) {
		try {
			camada = localStorage.getItem('radix-camada-braco');
		} catch {}
	}
	if (!Br.CAMADAS[camada]) camada = 'precisao';
	let sel = null, plano = false;
	const desenhar = () => {
		const pior = Br.piorRegiao(camada);
		const reg = sel != null ? Br.regiao(sel, camada) : null;
		const gerados = Object.values(Br.estadoBraco().drills);
		const faixa = (ini) => `casas ${ini || 1} a ${ini + Br.JANELA - 1}`;
		tela.innerHTML = `<a class="voltar" href="#mapa">‹ Mapa</a><div class="topo"><div><div class="saudacao">Seu braço, medido</div><h1>Braço pessoal</h1></div></div>
		<div class="camadas-braco">${Object.entries(Br.CAMADAS).map(([k, c]) => `<button data-c="${k}" class="${k === camada ? 'ativo' : ''}">${c.nome}</button>`).join('')}</div>
		<p class="peq">${esc(Br.CAMADAS[camada].desc)}</p>
		<div class="cartao leitura-braco">${pior ? `<span class="tl">REGIÃO MAIS FRACA</span><b>${faixa(pior.casaIni)}</b><span class="peq">${pior.fracas.slice(0, 3).map((c) => `${c.corda}${c.casa} ${esc(c.rotulo)}`).join(' · ') || 'nenhuma casa fraca: só a menos firme das regiões'}</span>` : `<span class="tl">SEM DADO AINDA</span><span class="peq">${camada === 'precisao' || camada === 'cobertura' ? 'Grave takes de drills com tablatura: cada nota entra na sua corda e casa.' : camada === 'leitura' ? 'Jogue a Leitura relâmpago ou a corrida.' : 'Jogue o Jogo do braço escolhendo uma corda.'}</span>`}</div>
		<div class="braco-3d ${plano ? 'plano' : ''}"><div class="braco-incl">${svgBraco(camada, sel)}</div></div>
		<label class="mini-chave"><input type="checkbox" id="plano" ${plano ? 'checked' : ''}> ver plano (sem perspectiva)</label>
		<p class="peq legenda-braco">${camada === 'cobertura' ? '<span class="br-firme">■</span> muito tocada · escuro: nunca tocada em take' : '<span class="br-firme">■</span> firme <span class="br-meio">■</span> no meio <span class="br-fraca">■</span> fraca · sem cor: sem dado'}</p>
		<div id="regiao-braco">${reg ? `<section class="cartao regiao-braco entra"><span class="tl">REGIÃO · ${faixa(reg.casaIni).toUpperCase()}</span>
			<p class="peq">${reg.medidas ? `${reg.medidas} casas medidas nesta camada. ${reg.fracas.length ? `Fracas: ${reg.fracas.slice(0, 4).map((c) => `${c.corda}${c.casa} (${esc(c.rotulo)})`).join(' · ')}.` : 'Nenhuma fraca.'}` : 'Sem dado desta camada aqui: o drill usa as outras camadas e, sem nada, a posição cromática.'}</p>
			<button class="principal" id="gerar">Gerar o drill desta região</button></section>` : '<p class="peq">Toque numa casa para escolher a região.</p>'}</div>
		${gerados.length ? `<h2>Drills do seu braço</h2>${gerados.map((g) => `<a class="cartao link-relampago" href="#drill/${g.id}"><span>▦</span><div><b>${esc(g.titulo)}</b><small>${esc(g.objetivo)} Gerado em ${g.gerado}.</small></div><span>›</span></a>`).join('')}` : ''}`;
		$$('.camadas-braco button').forEach((b) => (b.onclick = () => {
			camada = b.dataset.c;
			try {
				localStorage.setItem('radix-camada-braco', camada);
			} catch {}
			desenhar();
		}));
		$('#plano').onchange = (e) => ((plano = e.target.checked), desenhar());
		$$('.br-cel').forEach((r) => (r.onclick = () => {
			sel = Br.inicioRegiao(Number(r.dataset.casa));
			desenhar();
			$('#regiao-braco').scrollIntoView({behavior: 'smooth', block: 'nearest'});
		}));
		const g = $('#gerar');
		if (g) g.onclick = () => (location.hash = `#drill/${Br.gerarDrill(sel).id}`);
	};
	desenhar();
}

// ---------- Drill ----------
let ultimoResultado = null;
// prova final de módulo ou exame de nível: a mesma mecânica de etapas em sequência
function provaDaTela(q) {
	const pid = q.get('prova'), xid = q.get('exame');
	if (pid) {
		const m = E.programa.modulos.find((x) => x.id === pid);
		return m ? {param: `prova=${m.id}`, voltar: `#prova/${m.id}`, titulo: 'Prova final', estado: () => J.prova(m), bpm: J.bpmProva, resultado: (res) => J.resultadoProva(m, res.aprovado), feito: `prova:${m.id}`, nota: null} : null;
	}
	if (xid) {
		const n = C.nivel(xid);
		return n ? {param: `exame=${n.id}`, voltar: `#exame/${n.id}`, titulo: `Exame do ${n.id}`, estado: () => C.exame(n), bpm: C.bpmExame, nota: C.notaExame(n), feito: `exame:${n.id}`,
			resultado: (res) => {
				const r = C.resultadoExame(n, res);
				return r.passouAgora ? [...J.bonus(1000, `Exame do ${n.id}`), {tipo: 'exame', nivel: n}] : [];
			}} : null;
	}
	return null;
}
function telaDrill(id, q) {
	const d = E.drillPorId(id);
	if (!d) return (location.hash = '#mapa');
	const sessao = q.has('s');
	const modProva = provaDaTela(q);
	const p = E.progresso(d);
	let bpm = modProva ? modProva.bpm(d) : q.has('meta') ? d.bpm.meta : p.bpm;
	let {eventos, info, tempos, tom: tomGerado, escala: escalaGerada} = E.montar(d);
	// Radix 3: teste frio e rodízio mudam andamento e tom
	const frio = !modProva && ['d2', 'd7'].includes(q.get('frio')) && E.estado.aprender?.frio?.[d.id] ? q.get('frio') : null;
	const rodI = !modProva && q.has('rod') ? Number(q.get('rod')) : null;
	const rod = rodI != null ? Ap.rodizio()?.lista?.[rodI] : null;
	let transp = 0;
	if (frio) ({bpm, transp} = Ap.variacaoFrio(d, frio));
	if (rod) ((bpm = rod.bpm), (transp = rod.tr));
	if (transp) {
		const t = Ap.transpor(eventos, transp);
		eventos = t.eventos;
		transp = t.n;
		if (transp) (tomGerado = null), (info = `${info ? `${info} · ` : ''}transposto ${transp > 0 ? '+' : ''}${transp} semitons`);
	}
	let oculto = !!d.oculto;
	const ehLeitura = d.gerar?.tipo === 'leitura';
	let vista = Lt.vista(ehLeitura);
	let olho = Lt.olhoFrente();
	const crit = {...d.criterios};
	const chips = [
		`tempo ±${crit.tempoDesvio ?? 14} ms`,
		d.modo === 'conjunto' ? `≥${crit.notas ?? 95}% no modo` : d.modo === 'alvos' || d.modo === 'aproximacao' ? `alvos ≥${crit.notas ?? 95}%` : `notas ≥${crit.notas ?? 95}%`,
		d.dinamica?.tipo === 'uniforme' ? `volume ±${d.dinamica.max} dB` : null,
		d.dinamica?.tipo === 'acentos' ? `acentos +${d.dinamica.min} dB` : null,
		d.dinamica?.fantasma ? `ghosts −${d.dinamica.fantasma} dB` : null,
		d.dinamica?.tipo === 'crescendo' ? `crescendo +${d.dinamica.min} dB` : null,
		crit.silencio ? `pausas −${crit.silencio} dB` : null,
		crit.staccato ? `staccato ≤${crit.staccato}%` : null,
		crit.legato ? `legato ≥${crit.legato}%` : null,
	].filter(Boolean);
	const plano = E.planoDoDia();
	const etapas = plano.itens.filter((i) => i.tipo !== 'escudo');
	const prova = modProva ? modProva.estado() : null;
	const fracBpm = d.bpm.inicio === d.bpm.meta ? 1 : (bpm - d.bpm.inicio) / (d.bpm.meta - d.bpm.inicio);
	tela.innerHTML = `
	${sessao ? `<div class="barra-sessao"><span>Treino</span><div class="pontos">${etapas.map((i) => `<i class="${plano.feitos[chave(i)] ? 'f' : i.id === d.id ? 'a' : ''}"></i>`).join('')}</div><a href="#hoje">Sair</a></div>` : `<a class="voltar" href="${modProva ? modProva.voltar : d.modulo.virtual ? '#braco' : `#modulo/${d.modulo.id}`}">‹ ${esc(modProva ? modProva.titulo : d.modulo.titulo)}</a>`}
	<span class="etiqueta ${modProva ? 'prova' : d.modulo.trilha}">${modProva ? `${esc(modProva.titulo)} · etapa ${prova.etapa + 1} de ${prova.drills.length}${modProva.nota ? ` · nota ≥ ${modProva.nota}` : ''}` : d.modulo.virtual ? `Braço pessoal · gerado em ${d.gerado ?? ''}` : `Trilha ${d.modulo.trilha} · módulo ${E.programa.modulos.filter((m) => m.trilha === d.modulo.trilha).indexOf(d.modulo) + 1}`}</span>
	${frio ? `<div class="faixa-r3 frio"><span class="tl">TESTE FRIO · ${frio === 'd2' ? '2 DIAS' : '7 DIAS'}</span><b>Sem aquecer, sem tocar antes. Um take só.</b><small>${bpm} BPM${transp ? `, ${transp > 0 ? '+' : ''}${transp} semitons` : ''}. Passou: fica consolidado.</small></div>` : ''}
	${rod ? `<div class="faixa-r3 rod"><span class="tl">RODÍZIO · TAKE ${rodI + 1} DE ${Ap.rodizio().lista.length} · VOLTA ${rod.volta}</span><b>Um take e troca.</b><small>${bpm} BPM${transp ? `, ${transp > 0 ? '+' : ''}${transp} semitons` : ''}</small></div>` : ''}
	<h1>${esc(d.titulo)}</h1>
	<p class="objetivo">${esc(d.objetivo)}</p>
	${d.instrucao ? `<p class="sub">${esc(d.instrucao)}</p>` : ''}
	${info ? `<div class="info">${esc(info)}</div>` : ''}
	${d.progressao ? `<div class="info">Acordes: ${esc(d.progressao)}</div>` : ''}
	${ehLeitura ? `<a class="cartao link-relampago" href="#ferramentas/leitura"><span>𝄢</span><div><b>Leitura relâmpago</b><small>Nota a nota, com o tempo de leitura medido. Aquecimento ideal antes deste drill.</small></div><span>›</span></a>` : ''}
	<div class="chips">${chips.map((c) => `<span>${esc(c)}</span>`).join('')}</div>
	<div class="painel-bpm">
		<button class="redondo" id="menos" ${modProva ? 'disabled' : ''}>−</button>
		<div class="bpm"><b id="bpm">${bpm}</b><span>BPM · meta ${d.bpm.meta}${E.dominado(d) ? ' · ★' : ''}</span><div class="meta-bpm"><div style="width:${Math.max(4, Math.min(100, fracBpm * 100))}%"></div></div></div>
		<button class="redondo" id="mais" ${modProva ? 'disabled' : ''}>+</button>
	</div>
	<div class="vista-notacao"><div class="segmento mini" id="vista">${[['partitura', 'Partitura'], ['ambas', 'Ambas'], ['tab', 'Tab']].map(([k, n]) => `<button data-v="${k}" class="${vista === k ? 'ativo' : ''}">${n}</button>`).join('')}</div>
		<label class="mini-chave" id="olho-rot" ${vista === 'tab' ? 'hidden' : ''}><input type="checkbox" id="olho" ${olho ? 'checked' : ''}> olho à frente</label></div>
	<div id="tab" class="tab-caixa"></div>
	<div class="carregando" id="carga" hidden><div></div></div>
	<div class="linha-saida">${chipSaida()}<span class="peq" id="txt-saida">${textoSaida()}</span></div>
	<div class="estudio">
		<button id="modelo">▶ Modelo</button>
		<button class="gravar" id="gravar"><span id="rotulo-gravar">GRAVAR</span></button>
		<button id="lento">▶ 70%</button>
	</div>
	<div id="rx-vivo-caixa"></div>
	<div class="botoes linha-treino"><button id="treinar">🔁 Treinar sem gravar</button><label class="mini-chave"><input type="checkbox" id="tr-modelo"> baixo do modelo junto</label><label class="mini-chave"><input type="checkbox" id="tele" ${usaTelemetria(d) ? 'checked' : ''}> gravar em telemetria (tela cheia)</label>${V.suportado() ? `<label class="mini-chave"><input type="checkbox" id="cam" ${E.estado.config.video ? 'checked' : ''}> vídeo junto (câmera frontal)</label>` : ''}</div>
	<div class="nivel-mic"><div id="nivel"></div></div>
	<p class="status-take" id="status">Treinar: o clique em loop, no BPM escolhido, sem avaliar. Gravar: contagem, take e nota.</p>
	<div id="resultado"></div>
	<div id="antes-depois"></div>
	<div id="historico"></div>`;
	const desenhar = () => {
		if (oculto) {
			$('#tab').innerHTML = `<div class="oculta"><div>Ditado: ouça o modelo e toque sem ver.<br><br><button id="revelar">Mostrar a tablatura</button></div></div>`;
			$('#revelar').onclick = () => {
				oculto = false;
				layout = desenhar();
			};
			return renderTab(eventos, {afin: E.estado.config.afinacao, tempos, largura: Math.min(700, tela.clientWidth - 12)}).layout;
		}
		const largura = Math.min(700, tela.clientWidth - 12);
		const tab = () => renderTab(eventos, {afin: E.estado.config.afinacao, tempos, largura});
		// armadura: o tom do gerador (leitura) ou o tom/escala declarados no drill; linha escrita sem tom = Dó
		const pt = () => renderPartitura(eventos, {tempos, largura, compasso: d.compasso, tom: tomGerado ?? d.gerar?.tom, escala: escalaGerada ?? d.gerar?.escala ?? 'maior'});
		if (vista === 'tab') {
			const r = tab();
			$('#tab').innerHTML = r.svg;
			return r.layout;
		}
		const r = pt();
		// ambas: a partitura comanda o cursor; a tab vem embaixo, sem cursor próprio
		$('#tab').innerHTML = vista === 'ambas' ? `${r.svg}<div class="sep-notacao"></div>${tab().svg.replace(/<line id="cursor"[^>]*\/>/, '')}` : r.svg;
		return r.layout;
	};
	let layout = desenhar();
	$$('#vista button').forEach((b) => (b.onclick = () => {
		vista = Lt.vista(ehLeitura, b.dataset.v);
		$$('#vista button').forEach((x) => x.classList.toggle('ativo', x === b));
		$('#olho-rot').hidden = vista === 'tab';
		layout = desenhar();
	}));
	$('#olho').onchange = (e) => (olho = Lt.olhoFrente(e.target.checked));
	const mudarBpm = (dv) => {
		bpm = Math.max(30, Math.min(300, bpm + dv));
		$('#bpm').textContent = bpm;
	};
	$('#menos').onclick = () => mudarBpm(-(Math.abs(d.bpm.passo) || 2));
	$('#mais').onclick = () => mudarBpm(Math.abs(d.bpm.passo) || 2);
	const cursor = (inicio, b, voltas) => {
		const s = 60 / b;
		const total = eventos.at(-1).t + eventos.at(-1).d;
		let raf;
		const passo = () => {
			const el = $('#cursor');
			const t = (A.agora() - inicio) / s;
			if (!el) return;
			if (t > total * voltas) {
				el.setAttribute('x1', -10);
				el.setAttribute('x2', -10);
				if (olho) Lt.esconderCompassos(-1);
				return;
			}
			// olho à frente: o compasso some 1 tempo antes de o cursor chegar; quem não leu antes, para
			if (olho && vista !== 'tab' && t > -1) Lt.esconderCompassos(Math.floor(((t + 1) % total) / tempos), Math.floor(total / tempos - 1e-6));
			if (t >= 0) {
				const pos = layout.pos(t % total);
				el.setAttribute('x1', pos.x);
				el.setAttribute('x2', pos.x);
				el.setAttribute('y1', pos.y0 + 8);
				el.setAttribute('y2', pos.y0 + layout.linhaH - 6);
			}
			raf = requestAnimationFrame(passo);
		};
		raf = requestAnimationFrame(passo);
		parar.push(() => (cancelAnimationFrame(raf), Lt.esconderCompassos(-1)));
	};
	// sons reais do modelo: carrega com barra na primeira vez
	const carregar = async () => {
		const c = $('#carga');
		if (!c) return;
		c.hidden = false;
		await A.preparar(A.GRUPOS.modelo, (f, t) => c.firstElementChild && (c.firstElementChild.style.width = `${(100 * f) / t}%`));
		c.hidden = true;
	};
	const pronto = carregar();
	const tocarModelo = async (fator) => {
		await pronto;
		limpar();
		const b = Math.round(bpm * fator);
		const r = A.tocarEventos(eventos, {bpm: b, tempos, clickModo: d.click === 'gap' ? 'normal' : d.click, voltas: 1});
		cursor(r.inicio, b, 1);
	};
	$('#tele').onchange = (e) => {
		E.estado.config.telemetria = e.target.checked;
		E.salvar();
	};
	$$('#cam').forEach((c) => (c.onchange = (e) => {
		E.estado.config.video = e.target.checked;
		E.salvar();
	}));
	$('#modelo').onclick = () => tocarModelo(1);
	$('#lento').onclick = () => tocarModelo(0.7);
	$('#gravar').onclick = async () => {
		pararTreino();
		await confirmarSaida();
		$('#txt-saida').innerHTML = textoSaida();
		await pronto;
		gravarTake(d, eventos, tempos, bpm, cursor, {sessao, modProva, frio, rodI});
	};
	const reSaida = () => {
		$('.linha-saida').innerHTML = `${chipSaida()}<span class="peq" id="txt-saida">${textoSaida()}</span>`;
		ligarChipSaida(reSaida);
	};
	ligarChipSaida(reSaida);
	// treino sem gravar: o exercício em loop com o clique do drill (e o baixo do modelo, se marcado);
	// cada volta começa exatamente no fim da anterior; o BPM novo vale na volta seguinte
	let treino = null;
	function pararTreino() {
		if (!treino) return;
		treino.ativo = false;
		treino.timers.forEach(clearTimeout);
		treino = null;
		const b = $('#treinar');
		if (b) {
			b.textContent = '🔁 Treinar sem gravar';
			b.classList.remove('ativo-treino');
		}
	}
	$('#treinar').onclick = async () => {
		if (treino) return pararTreino();
		await pronto;
		treino = {ativo: true, timers: []};
		const t = treino;
		$('#treinar').textContent = '■ Parar o treino';
		$('#treinar').classList.add('ativo-treino');
		const volta = (inicioEm) => {
			if (!t.ativo) return;
			const r = A.tocarEventos(eventos, {bpm, tempos, clickModo: d.click === 'gap' ? 'normal' : d.click, comBaixo: $('#tr-modelo')?.checked, contagem: inicioEm == null ? 1 : 0, voltas: 1, inicioEm});
			if (inicioEm == null) mostrarContagem(Array.from({length: Math.ceil(tempos)}, (_, k) => ({t: r.inicio - (Math.ceil(tempos) - k) * (60 / bpm), n: k + 1})));
			cursor(r.inicio, bpm, 1);
			t.timers.push(setTimeout(() => volta(r.fim), Math.max(0, (r.fim - A.agora() - 0.4) * 1000)));
		};
		volta(null);
	};
	parar.push(pararTreino);
	historicoDrill(d);
	antesDepois(d);
	if (!modProva && !d.modulo.virtual) blocoVeto(d);
	if (ultimoResultado?.id === d.id && ultimoResultado.agora) {
		mostrarResultado(ultimoResultado, d, {sessao, modProva});
		ultimoResultado.agora = false;
	}
}

function historicoDrill(d) {
	const h = E.estado.drills[d.id]?.historico ?? [];
	if (!h.length) return;
	const ult = h.slice(-30);
	const w = 340, hgt = 100;
	const bpms = ult.map((x) => x.bpm);
	const bmin = Math.min(...bpms, d.bpm.inicio, d.bpm.meta), bmax = Math.max(...bpms, d.bpm.inicio, d.bpm.meta);
	const y = (b) => hgt - 14 - ((b - bmin) / Math.max(1, bmax - bmin)) * (hgt - 28);
	const x = (i) => 12 + (i / Math.max(1, ult.length - 1)) * (w - 24);
	const rec = J.estadoJogo().recordes[d.id];
	$('#historico').innerHTML = `<h2>Sua evolução</h2>
	<svg viewBox="0 0 ${w} ${hgt}" class="grafico" width="100%">
		<line x1="0" x2="${w}" y1="${y(d.bpm.meta)}" y2="${y(d.bpm.meta)}" class="linha-meta"/>
		<text x="${w - 6}" y="${y(d.bpm.meta) - 4}" class="rot" text-anchor="end">meta ${d.bpm.meta}</text>
		<polyline points="${ult.map((v, i) => `${x(i)},${y(v.bpm)}`).join(' ')}" class="trilha"/>
		${ult.map((v, i) => `<circle cx="${x(i)}" cy="${y(v.bpm)}" r="4" class="${v.aprovado ? 'aprov' : 'reprov'}"/>`).join('')}
	</svg>
	<div class="medidas"><div><span>Takes</span><b>${h.length}</b></div><div><span>Aprovados</span><b>${Math.round((100 * h.filter((v) => v.aprovado).length) / h.length)}%</b></div><div><span>Recorde</span><b>${rec?.bpm || '–'}</b></div></div>`;
}

function agendarCliques(d, bpm, tempos, totalTempos) {
	const ctx = A.audio();
	const s = 60 / bpm;
	const den = typeof d.compasso === 'string' ? Number(d.compasso.split('/')[1]) : 4;
	const unidade = den === 8 ? 0.5 : 1;
	const porCompasso = Math.round(tempos / unidade);
	const acentos = d.grupos ? d.grupos.reduce((a, g) => [...a, (a.at(-1) ?? 0) + g], [0]).slice(0, -1) : [0];
	const inicio = ctx.currentTime + 0.4 + tempos * s;
	const cliques = [];
	const contagem = [];
	for (let k = -porCompasso; k < Math.round(totalTempos / unidade); k++) {
		const t = inicio + k * unidade * s;
		const naBarra = ((k % porCompasso) + porCompasso) % porCompasso;
		const compasso = Math.floor(k / porCompasso);
		let toca = true;
		if (k >= 0) {
			if (d.click === '2e4') toca = naBarra % 2 === 1;
			else if (d.click === '1') toca = naBarra === 0;
			else if (d.click === 'gap') toca = compasso % (d.gap[0] + d.gap[1]) < d.gap[0];
		} else contagem.push({t, n: porCompasso + k + 1});
		if (!toca) continue;
		A.click(t, naBarra === 0 ? 1 : acentos.includes(naBarra) ? 0.75 : 0.6);
		cliques.push(t);
	}
	return {inicio, cliques, contagem, fim: inicio + totalTempos * s};
}

// Contagem grande na tela, sincronizada com os cliques
function mostrarContagem(contagem) {
	const el = document.createElement('div');
	el.className = 'contagem';
	document.body.appendChild(el);
	for (const c of contagem) setTimeout(() => (el.innerHTML = `<b>${c.n}</b>`), Math.max(0, (c.t - A.agora()) * 1000));
	setTimeout(() => el.remove(), Math.max(0, (contagem.at(-1).t - A.agora()) * 1000 + 450));
	parar.push(() => el.remove());
}
// Medidor de nível do microfone durante o take
function medidorMic(stream) {
	const ctx = A.audio();
	const src = ctx.createMediaStreamSource(stream);
	const an = ctx.createAnalyser();
	an.fftSize = 1024;
	src.connect(an);
	const buf = new Float32Array(an.fftSize);
	let raf;
	const passo = () => {
		an.getFloatTimeDomainData(buf);
		let p = 0;
		for (const v of buf) p = Math.max(p, Math.abs(v));
		const el = $('#nivel');
		if (el) el.style.width = `${Math.min(100, Math.max(0, (20 * Math.log10(p + 1e-6) + 50) * 2))}%`;
		raf = requestAnimationFrame(passo);
	};
	raf = requestAnimationFrame(passo);
	return () => {
		cancelAnimationFrame(raf);
		src.disconnect();
		const el = $('#nivel');
		if (el) el.style.width = '0';
	};
}

async function gravarTake(d, eventos, tempos, bpm, cursor, ctxTela) {
	limpar();
	const st = $('#status');
	const bt = $('#gravar');
	let stream;
	try {
		stream = await A.abrirMicrofone();
	} catch (e) {
		st.innerHTML = `<span class="erro">Microfone negado ou indisponível (${esc(e.message)}). Permita o microfone para este site.</span>`;
		return;
	}
	parar.push(() => A.fecharMicrofone(stream));
	P.microfone(true); // o professor não fala com o microfone aberto
	parar.push(() => P.microfone(false));
	const pararMedidor = medidorMic(stream);
	parar.push(pararMedidor);
	const voltas = d.voltas ?? 1;
	const total = eventos.at(-1).t + eventos.at(-1).d;
	// vídeo junto: câmera aberta antes do áudio começar, gravada no mesmo relógio
	let cam = null, vrec = null, previa = null;
	if (E.estado.config.video && V.suportado()) {
		try {
			cam = await V.abrirCamera();
			parar.push(() => V.fecharCamera(cam));
			previa = document.createElement('video');
			Object.assign(previa, {muted: true, playsInline: true, autoplay: true, srcObject: cam, className: 'cam-previa'});
			document.body.appendChild(previa);
			parar.push(() => previa?.remove());
		} catch (e) {
			cam = null;
			toast('📷', 'Câmera indisponível', 'O take segue só com áudio.');
		}
	}
	const rec = A.gravar(stream);
	if (cam) vrec = V.gravarVideo(cam, A.agora);
	await espera(150);
	const ag = agendarCliques(d, bpm, tempos, total * voltas);
	mostrarContagem(ag.contagem);
	cursor(ag.inicio, bpm, voltas);
	const pararVivo = constelacaoAoVivo(d, eventos, tempos, bpm, rec, ag, stream);
	parar.push(pararVivo);
	bt.disabled = true;
	bt.classList.add('ao-vivo');
	bt.insertAdjacentHTML('beforeend', anel(0, {tam: 120, esp: 4, cor: '#fff', fundo: false}));
	const arco = bt.querySelector('.progresso-anel');
	const comp = Number(arco.getAttribute('stroke-dasharray'));
	let cancelado = false;
	parar.push(() => (cancelado = true));
	const tick = setInterval(() => {
		const falta = ag.fim - A.agora();
		const k = Math.max(0, Math.min(1, (A.agora() - ag.inicio) / (ag.fim - ag.inicio)));
		arco.setAttribute('stroke-dashoffset', comp * (1 - k));
		$('#rotulo-gravar').textContent = A.agora() < ag.inicio ? '…' : `${Math.max(0, Math.ceil(falta))}s`;
		st.textContent = A.agora() < ag.inicio ? 'Contagem…' : 'Gravando';
	}, 80);
	await espera((ag.fim - A.agora() + 0.5) * 1000);
	clearInterval(tick);
	pararVivo();
	const take = await rec.parar();
	const vid = vrec ? await vrec.parar() : null;
	V.fecharCamera(cam);
	previa?.remove();
	A.fecharMicrofone(stream);
	pararMedidor();
	if (cancelado || !take) return;
	P.microfone(false);
	bt.classList.remove('ao-vivo');
	$('#rotulo-gravar').textContent = '···';
	st.textContent = 'Analisando tempo, notas, dinâmica e som…';
	await espera(30);
	const ctx = A.audio();
	const palpite = E.latencia() ?? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + 0.02;
	const refinada = refinarLatencia(take.dados, take.sr, take.inicioCtx, ag.cliques, palpite);
	const lat = refinada ?? palpite;
	const confiavel = refinada != null || E.latencia() != null;
	const args = argsTake(d, eventos, tempos, bpm, take, ag, lat, confiavel);
	const res = avaliar(take.dados, take.sr, args.esperado, args.opcoes);
	// braço pessoal: só take que de fato foi tocado (metade das notas casadas ou mais)
	if (res.contagem.casadas >= res.contagem.esperadas * 0.5) Br.registrarTake(args.esperado, res.notasTake);
	const takeId = `${Date.now()}`;
	const pacote = {formato: 'radix-take', versao: 1, drill: d.id, titulo: d.titulo, bpm, tempos, data: E.hoje(), hora: new Date().toTimeString().slice(0, 5), sr: take.sr, lat, latRefinada: refinada != null, confiavel, esperado: args.esperado, opcoes: args.opcoes,
		resumo: {nota: res.nota, aprovado: res.aprovado, dv: res.tempo.desvio, md: res.tempo.media, ac: res.notas?.acerto ?? null, dn: res.dinamica?.desvio ?? null}, met: E.metricas(res)};
	E.guardarTake({id: takeId, drill: d.id, bpm, sr: take.sr, dados: take.dados, data: E.hoje(), pacote});
	if (vid) {
		pacote.video = {mime: vid.mime, offset: vid.inicioCtx != null ? vid.inicioCtx - take.inicioCtx : 0};
		await E.guardarVideo({id: takeId, blob: vid.blob, ...pacote.video});
	}
	const bpmAntes = E.progresso(d).bpm;
	const msg = E.registrarTake(d, bpm, res);
	const marcos = await E.marcarTake(d, take, {data: E.hoje(), bpm, nota: res.nota, aprovado: res.aprovado, dv: res.tempo.desvio, md: res.tempo.media, ac: res.notas?.acerto ?? null, inicio: res.inicio, conf: confiavel, tempos, lim: res.itens.find((i) => i.nome === 'Regularidade do tempo')?.limite ?? 14, notas: R.compactar(res.notasTake)});
	const semanaNova = await E.marcarSemana(d, take, {data: E.hoje(), bpm, nota: res.nota, aprovado: res.aprovado, dv: res.tempo.desvio, ac: res.notas?.acerto ?? null, dn: res.dinamica?.desvio ?? null});
	let ev = J.aposTake(d, bpm, res);
	let msgProva = null;
	const mp = ctxTela.modProva;
	if (mp) {
		ev = ev.concat(mp.resultado(res));
		const pv = mp.estado();
		const okEtapa = res.aprovado && (!mp.nota || res.nota >= mp.nota);
		msgProva = pv.passou && okEtapa ? `${mp.titulo}: concluído.` : okEtapa ? `Etapa ${pv.etapa} de ${pv.drills.length} aprovada.` : res.aprovado ? `Aprovado, mas o exame pede nota ${mp.nota}: recomeça da etapa 1.` : 'Reprovou: recomeça da etapa 1.';
		if (pv.passou || !okEtapa) E.marcarFeito(mp.feito);
	}
	const fala = P.aposTake(d, res, {bpm, eventos: ev});
	if (msgProva) fala.txt = `${msgProva} ${fala.txt}`;
	const fr = ctxTela.frio ? Ap.resultadoFrio(d, ctxTela.frio, res) : null;
	if (ctxTela.rodI != null) Ap.notaRodizio(ctxTela.rodI, res.nota);
	const msgFrio = fr ? (fr.consolidado ? 'Teste frio aprovado: drill consolidado.' : fr.aprovado ? 'Teste frio aprovado. Falta o de 7 dias.' : 'Teste frio reprovado: volta em 2 dias.') : null;
	ultimoResultado = {id: d.id, res, msg: msgFrio ?? msgProva ?? msg, takeId, eventos: ev, agora: true, lat, refinada, confiavel, bpmAntes, fala, bpm, tempos, marcos, semanaNova, video: !!vid,
		frio: fr ? ctxTela.frio : null, consolidado: fr?.consolidado, rodI: ctxTela.rodI, cego: Ap.cegoAgora(d, !!mp), met: E.metricas(res)};
	ir();
	comemorar(ev, res.aprovado);
}

function esperadoDoDrill(d, eventos, bpm) {
	const s = 60 / bpm;
	const voltas = d.voltas ?? 1;
	const total = eventos.at(-1).t + eventos.at(-1).d;
	const esperado = [];
	for (let v = 0; v < voltas; v++) {
		for (const e of eventos) {
			let t = (v * total + e.t) * s;
			// semicolcheias do contratempo atrasam pelo swing (mesma conta do groove)
			if (d.swing && Math.abs((e.t * 4) % 1) < 1e-6 && Math.round(e.t * 4) % 2 === 1) t += d.swing * (s / 4);
			esperado.push({...e, t, d: e.d * s});
		}
	}
	return esperado;
}

// Constelação ao vivo: a cada 300 ms acha os ataques novos na gravação e põe cada um no raio da
// nota esperada mais próxima. Latência ainda não refinada: posição aproximada (o Raio-X final é o exato).
// Telemetria ligada (padrão fora dos drills de leitura): a tela cheia do take ao vivo (telemetria.js).
const usaTelemetria = (d) => E.estado.config.telemetria ?? !(d.gerar?.tipo === 'leitura');
function constelacaoAoVivo(d, eventos, tempos, bpm, rec, ag, stream) {
	const esperado = esperadoDoDrill(d, eventos, bpm).filter((e) => !e.pausa);
	if (!esperado.length || d.modo === 'conjunto' || d.gradeLivre) return () => {};
	const ctx = A.audio();
	const lat = E.latencia() ?? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + 0.02;
	const lim = d.criterios?.tempoDesvio ?? 14;
	const duracao = ag.fim - ag.inicio;
	const nb = Math.max(1, Math.ceil(duracao / ((tempos * 60) / bpm) - 1e-6));
	const centrada = E.latencia() == null;
	const tm = usaTelemetria(d) ? Tm.abrir({bpm, tempos, esperado, lim, inicio: ag.inicio, fim: ag.fim, lat, centrada, agora: A.agora, stream, ctxAudio: ctx, nomeNota: (e) => (e.midi != null ? nomeMidi(e.midi).replace(/-?\d+$/, '') : ''), aoParar: () => ir()}) : null;
	if (!tm) $('#rx-vivo-caixa').innerHTML = `<div class="raiox-caixa vivo">${R.svgConstelacao([], {bpm, tempos, lim, nb, id: 'rx-vivo', vivo: true, tam: 260})}<p class="peq">Ao vivo, posição aproximada${centrada ? ', centrada na sua média (sem latência calibrada)' : ''}.</p></div>`;
	const usados = new Set();
	const erros = [];
	let ate = ag.inicio - 0.3;
	const timer = setInterval(() => {
		const agora = A.agora();
		if (agora < ag.inicio + lat + 0.2) return;
		const tr = rec.trecho(Math.max(0, ate - 2.5));
		if (!tr) return;
		const fimTr = tr.inicioCtx + tr.dados.length / tr.sr - 0.08;
		const {ataques} = detectarAtaques(tr.dados, tr.sr, {desde: ate - tr.inicioCtx});
		for (const a of ataques) {
			const tc = a.t + tr.inicioCtx;
			if (tc <= ate || tc > fimTr) continue;
			const rel = tc - ag.inicio - lat;
			let best = -1;
			for (let i = 0; i < esperado.length; i++) {
				if (usados.has(i)) continue;
				const viz = Math.min(0.12, ((esperado[i + 1]?.t ?? esperado[i].t + 0.5) - esperado[i].t) / 2, i ? (esperado[i].t - esperado[i - 1].t) / 2 : 0.12);
				const dd = Math.abs(rel - esperado[i].t);
				if (dd <= viz && (best < 0 || dd < Math.abs(rel - esperado[best].t))) best = i;
			}
			if (best < 0) continue;
			usados.add(best);
			const erro = (rel - esperado[best].t) * 1000;
			erros.push(erro);
			if (tm) tm.ponto(esperado[best].t, erro, {fantasma: !!esperado[best].fantasma});
			else R.acrescentar($('#rx-vivo'), {t: esperado[best].t, erro, fantasma: !!esperado[best].fantasma}, erros, {centrada});
		}
		ate = Math.max(ate, fimTr);
	}, 300);
	return () => {
		clearInterval(timer);
		tm?.fechar();
		const c = $('#rx-vivo-caixa');
		if (c) c.innerHTML = '';
	};
}

function analisarTake(d, eventos, tempos, bpm, take, ag, lat, confiavel) {
	const a = argsTake(d, eventos, tempos, bpm, take, ag, lat, confiavel);
	return avaliar(take.dados, take.sr, a.esperado, a.opcoes);
}
// esperado e opções da avaliação de um take: os mesmos que vão no pacote para o estúdio no PC
function argsTake(d, eventos, tempos, bpm, take, ag, lat, confiavel) {
	const s = 60 / bpm;
	const voltas = d.voltas ?? 1;
	const total = eventos.at(-1).t + eventos.at(-1).d;
	const esperado = esperadoDoDrill(d, eventos, bpm);
	const prog = d.progressao ? parseProgressao(d.progressao, tempos) : null;
	const totalProg = prog ? prog.at(-1).inicio + prog.at(-1).dur : 0;
	const midis = eventos.filter((e) => !e.pausa).map((e) => e.midi);
	const minMidi = Math.min(...midis, 40);
	const modo = d.modo ?? 'sequencia';
	return {esperado, opcoes: {
		inicio: ag.inicio - take.inicioCtx + lat,
		duracao: total * voltas * s,
		modo: d.gradeLivre ? 'alvos' : modo,
		gradeLivre: d.gradeLivre,
		grade: (d.grade ?? 0.5) * s,
		conjunto: d.conjunto ? conjuntoEscala(d.conjunto.tom, d.conjunto.escala) : null,
		prog, totalProg, passoAlvo: d.gerar?.feel === 2 ? 2 : 1,
		bpm, tempos,
		criterios: d.criterios,
		dinamica: d.dinamica,
		latenciaConfiavel: confiavel,
		fmin: Math.max(28, freqMidi(minMidi - 3)),
	}};
}

// Take cego: antes da nota, você diz como acha que foi. A nota vem depois, com a diferença.
function mostrarResultado(r, d, ctx) {
	if (!r.cego || r.auto) return mostrarResultadoAgora(r, d, ctx);
	const el = $('#resultado');
	el.innerHTML = `<section class="cego entra"><span class="tl">TAKE CEGO</span><h3>Como foi?</h3><p class="peq">Antes do número: ouça o que ficou na cabeça. Tempo, notas, som.</p>
		<div class="notas-auto">${[1, 2, 3, 4, 5].map((n) => `<button data-a="${n}"><b>${n}</b><small>${['travou', 'fraco', 'ok', 'bom', 'limpo'][n - 1]}</small></button>`).join('')}</div>
		<button class="fantasma-btn" id="sem-cego">ver a nota direto</button></section>`;
	$$('.notas-auto button').forEach((b) => (b.onclick = () => {
		r.auto = Number(b.dataset.a);
		Ap.registrarAuto(d, r.auto, r.res.nota);
		mostrarResultadoAgora(r, d, ctx);
	}));
	$('#sem-cego').onclick = () => ((r.auto = -1), mostrarResultadoAgora(r, d, ctx));
	setTimeout(() => el.scrollIntoView({behavior: 'smooth', block: 'start'}), 150);
}
// o que o take diz além da nota: a sua faixa pessoal, a sua percepção, o frio, o rodízio, o corpo
function blocoAprender(r, d) {
	const o = [];
	if (r.auto > 0) {
		const esp = Ap.NOTA_DE_AUTO[r.auto], dif = r.res.nota - esp;
		const c = Ap.calibracao();
		o.push(`<div class="calib"><span class="tl">SUA PERCEPÇÃO</span><b>Você disse ${r.auto} (≈${esp}); deu ${r.res.nota}.</b><small>${Math.abs(dif) <= 6 ? 'Ouvido calibrado.' : dif > 0 ? 'Foi melhor do que você ouviu.' : 'Foi pior do que você ouviu: escute o take.'}${c ? ` Nos últimos ${c.n}: erro médio de ${Math.round(c.erro)} pontos${Math.abs(c.vies) >= 5 ? `, você tende a se ${c.vies > 0 ? 'superestimar' : 'subestimar'}` : ''}.` : ''}</small></div>`);
	}
	const fx = r.met ? Ap.faixa(d, r.met) : null;
	if (fx) o.push(`<div class="faixa-pessoal"><span class="tl">CONTRA O SEU NORMAL NESTE DRILL</span>${fx.map((m) => `<div class="${m.dentro ? '' : m.melhor ? 'melhor' : 'pior'}"><span>${m.nome}</span><b>${fmt(m.v, 1)} ${m.un}</b><small>${m.dentro ? 'na sua faixa' : m.melhor ? 'acima do seu normal' : 'abaixo do seu normal'} (${fmt(m.media, 1)} ± ${fmt(m.dp * 1.5, 1)})</small></div>`).join('')}</div>`);
	if (r.frio) {
		const q = Ap.quedaFrio(d);
		o.push(`<div class="faixa-r3 frio"><span class="tl">TESTE FRIO</span><b>${r.consolidado ? 'Consolidado: ficou.' : r.res.aprovado ? 'Passou frio.' : 'Não ficou ainda.'}</b><small>${q != null ? `Do seu melhor no treino para o frio: ${q > 0 ? `−${q}` : `+${-q}`} pontos. ` : ''}${r.res.aprovado ? '' : 'É a ilusão de fluência medida: o drill volta em 2 dias.'}</small></div>`);
	}
	if (r.rodI != null) {
		const rz = Ap.rodizio();
		const prox = rz?.lista?.[r.rodI + 1];
		o.push(`<div class="botoes">${prox ? `<a class="botao principal" href="#drill/${prox.id}?rod=${r.rodI + 1}">Rodízio: próximo (${r.rodI + 2}/${rz.lista.length}) ›</a>` : '<a class="botao principal" href="#rodizio?fim">Fim do rodízio ›</a>'}</div>`);
	}
	const takesHoje = Object.values(E.estado.drills).reduce((n, p) => n + (p.historico ?? []).filter((h) => h.data === E.hoje()).length, 0);
	if (takesHoje >= 3 && !Ap.corpoHoje()) o.push(`<div class="corpo" id="corpo"><span class="tl">CORPO · 10 S</span><b>Mão, antebraço e ombro?</b><div class="botoes">${Object.entries(Ap.CORPO).map(([k, v]) => `<button data-corpo="${k}">${v}</button>`).join('')}</div><small>Dois dias "pesado" seguidos ou "dor" deixam o plano de amanhã leve (15 min, sem exame). Não é diagnóstico: dor que fica pede médico ou fisioterapeuta.</small></div>`);
	return o.join('');
}
function ligarAprender() {
	$$('[data-corpo]').forEach((b) => (b.onclick = () => {
		Ap.marcarCorpo(b.dataset.corpo);
		$('#corpo').innerHTML = `<span class="tl">CORPO</span><b>${b.dataset.corpo === 'ok' ? 'Anotado.' : b.dataset.corpo === 'dor' ? 'Anotado. Pare por hoje se a dor for aguda; amanhã o plano vem leve.' : 'Anotado. Se repetir amanhã, o plano seguinte vem leve.'}</b>`;
	}));
}
function blocoVeto(d) {
	const v = Ap.veto(d.id);
	const el = document.createElement('div');
	el.className = 'veto';
	const pintar = () => {
		const vv = Ap.veto(d.id);
		el.innerHTML = vv ? `<span class="peq">Vetado em ${vv.data} (${esc(vv.motivo)}): fora do plano do dia.</span> <button class="fantasma-btn" data-veto="">desfazer</button>` : `<details><summary class="peq">Vetar este drill do plano</summary><div class="botoes">${Ap.MOTIVOS.map((m) => `<button data-veto="${m}">${m}</button>`).join('')}</div><p class="peq">O motivo vai para a revisão do treinador. Ninguém te impede; o padrão de vetos aparece no /revisar.</p></details>`;
		el.querySelectorAll('[data-veto]').forEach((b) => (b.onclick = () => (Ap.vetar(d.id, b.dataset.veto || null), pintar())));
	};
	pintar();
	$('#historico').after(el);
	return v;
}

function mostrarResultadoAgora(r, d, {sessao, modProva}) {
	const {res, msg, takeId, eventos = []} = r;
	const el = $('#resultado');
	const crit = res.itens.find((i) => i.nome === 'Regularidade do tempo')?.limite ?? 14;
	const xp = eventos.filter((e) => e.tipo === 'xp').reduce((s, e) => s + e.xp, 0);
	const combo = eventos.find((e) => e.tipo === 'combo');
	const recorde = eventos.find((e) => e.tipo === 'recorde');
	const prova = modProva ? modProva.estado() : null;
	const proxEtapa = prova && !prova.passou && res.aprovado ? E.drillPorId(prova.drills[prova.etapa]) : null;
	el.innerHTML = `
	<div class="resultado">
	<div class="placar-take ${res.aprovado ? 'aprovado' : 'reprovado'}">
		<div class="anel">${anel(res.nota / 100, {tam: 120, esp: 10, cor: res.aprovado ? 'url(#gVerde)' : '#ff6b6b'})}<b data-conta="${res.nota}">0</b></div>
		<div><span class="carimbo">${res.aprovado ? 'APROVADO' : 'REPROVADO'}</span><p style="margin-top:10px">${esc(msg)}</p>
		<div class="ganhos">${xp ? `<span>+${xp} XP</span>` : ''}${combo ? `<span class="combo">🔥 combo ×${combo.combo}</span>` : ''}${recorde ? `<span class="recorde">${esc(recorde.texto)}</span>` : ''}</div></div>
	</div>
	${r.semanaNova ? `<a class="semana-nova" href="#portfolio"><span class="tl">PROVA DA SEMANA</span> Melhor take desta semana até agora: guardado no portfólio ›</a>` : ''}
	<div class="botoes">
		${sessao && !modProva ? `<button class="principal" id="seguir">Próxima etapa ›</button>` : ''}
		${proxEtapa ? `<a class="botao principal" href="#drill/${proxEtapa.id}?${modProva.param}${sessao ? '&s' : ''}">Etapa ${prova.etapa + 1}: ${esc(proxEtapa.titulo)} ›</a>` : ''}
		${prova?.passou && sessao ? `<button class="principal" id="seguir">Próxima etapa ›</button>` : ''}
		<button id="denovo">● Gravar de novo</button>
	</div>
	${r.fala && P.escrito() ? `<div class="prof-inline"><b>Professor</b> ${esc(r.fala.txt)}</div>` : ''}
	${blocoAprender(r, d)}
	${blocoLaudo(r, d, crit)}
	<div class="metricas">${res.itens.map((i) => {
		const inv = ['Notas certas', 'Acentos', 'Notas fantasma', 'Crescendo', 'Pausas limpas', 'Legato'].includes(i.nome);
		const escala = Math.max(i.limite * 2, Math.abs(i.valor) * 1.1, 1);
		const larg = Math.min(100, (Math.abs(i.valor) / escala) * 100);
		const cls = i.info ? 'neutra' : i.ok ? 'ok' : 'nok';
		return `<div class="metrica ${cls}"><div class="topo-m"><span>${i.info ? '·' : i.ok ? '✓' : '✗'} ${esc(i.nome)}</span><b>${fmt(i.valor, i.unidade === '%' ? 0 : 1)} ${i.unidade}</b></div>
		<small>${inv ? 'mínimo' : 'máximo'} ${i.limite} · ${esc(i.texto)}</small><div class="regua"><div class="val" style="width:${larg}%"></div><div class="lim" style="left:${(i.limite / escala) * 100}%"></div></div></div>`;
	}).join('')}</div>
	${res.dicas.length ? `<ul class="dicas">${res.dicas.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
	${blocoRaioX(r, d, crit)}
	<h2>Tempo, nota a nota</h2>${graficoTempo(res, crit)}
	<p class="peq">Acima da linha: atrasado. Abaixo: adiantado. Faixa verde: ±${crit} ms. ${fmt(res.tempo.dentro10)}% dentro de ±10 ms.</p>
	<h2>Dinâmica, nota a nota</h2>${graficoDinamica(res)}
	<div class="medidas">
		<div><span>Detectadas</span><b>${res.contagem.tocadas}</b></div>
		<div><span>Esperadas</span><b>${res.contagem.esperadas || '–'}</b></div>
		<div><span>Articulação</span><b>${fmt(res.som.articulacao)}%</b></div>
		<div><span>Pausas</span><b>${res.som.silencio != null ? `−${fmt(res.som.silencio)}` : '–'}</b></div>
		<div><span>Afinação</span><b>${res.notas?.afinacao != null ? `${res.notas.afinacao > 0 ? '+' : ''}${fmt(res.notas.afinacao)}¢` : '–'}</b></div>
		<div><span>Clareza</span><b>${fmt(res.som.clareza)}%</b></div>
	</div>
	<p class="peq">${r.refinada != null ? `Clique achado na gravação (latência ${(r.lat * 1000).toFixed(0)} ms).` : r.confiavel ? `Latência calibrada: ${(r.lat * 1000).toFixed(0)} ms.` : 'Sem calibração: pressa/atraso não avaliados.'}</p>
	<div class="botoes"><button id="ouvir">▶ Ouvir meu take</button><button id="pacote">↗ Pacote do take</button></div>
	<section id="rev-video"></section>
	</div>`;
	$('#pacote').onclick = () => enviarPacote(takeId);
	ligarAprender();
	if (r.video) revisaoVideo(r, d, crit);
	const ouvir = async () => {
		const t = await E.lerTake(takeId);
		if (!t) return;
		const src = A.tocarBuffer(t.dados, t.sr);
		const ctx = A.audio();
		const fimR = R.replay($('#rx-take'), {agora: A.agora, inicioAudio: A.agora() + (ctx.outputLatency || 0), inicioTake: res.inicio, duracao: Math.max(0, ...res.notasTake.map((n) => n.t)) + 0.5});
		parar.push(() => (src.stop(), fimR()));
	};
	$('#ouvir').onclick = ouvir;
	$$('#rx-ouvir').forEach((b) => (b.onclick = () => ($('#rx-take').scrollIntoView({behavior: 'smooth', block: 'center'}), ouvir())));
	ligarTesteDedo(r, d);
	$('#denovo').onclick = () => $('#gravar').click();
	$$('#seguir').forEach((b) => (b.onclick = seguirTreino));
	if (r.fala && r.agora && !P.escrito()) setTimeout(() => P.dizer(r.fala.txt, r.fala.tom), 700);
	animar(el);
	setTimeout(() => el.scrollIntoView({behavior: 'smooth', block: 'start'}), 150);
}

// ---------- Vídeo do take e pacote (Radix 2, fase 4) ----------
// Os piores momentos do take, com compasso e tempo, para pular direto a eles no vídeo.
function pioresMomentos(r, lim, n = 8) {
	const s = 60 / r.bpm;
	const tempos = r.tempos ?? 4;
	const lista = r.res.notasTake.map((x, i) => {
		const peso = x.erro == null ? 3 : x.certa === false ? 2.5 : Math.abs(x.erro) / lim;
		return {...x, i, peso};
	}).filter((x) => (x.erro == null && !x.fantasma) || x.certa === false || Math.abs(x.erro ?? 0) > lim);
	// os mais graves primeiro, mas espalhados pelo take (no mínimo 1 tempo entre dois marcados)
	const escolhidos = [];
	for (const x of lista.sort((a, b) => b.peso - a.peso || a.t - b.t)) {
		if (escolhidos.length >= n) break;
		if (escolhidos.every((y) => Math.abs(y.t - x.t) >= s * 0.99)) escolhidos.push(x);
	}
	return escolhidos.sort((a, b) => a.t - b.t).map((x) => {
		const bt = x.t / s;
		const c = Math.floor(bt / tempos + 1e-6) + 1;
		const tp = bt - (c - 1) * tempos;
		const sub = ['', 'e', '&', 'a'][Math.round((tp % 1) * 4) % 4];
		return {...x, c, rot: `c.${c} t.${Math.floor(tp + 1e-6) + 1}${sub ? ` ${sub}` : ''}`, o: x.erro == null ? 'faltou' : x.certa === false ? 'nota errada' : `${x.erro > 0 ? '+' : ''}${Math.round(x.erro)} ms`};
	});
}
async function revisaoVideo(r, d, lim) {
	const v = await E.lerVideo(r.takeId);
	const caixa = $('#rev-video');
	if (!v || !caixa) return;
	const url = URL.createObjectURL(v.blob);
	parar.push(() => URL.revokeObjectURL(url));
	const pm = pioresMomentos(r, lim);
	const dur = Math.max(...r.res.notasTake.map((x) => x.t)) + 0.6;
	caixa.innerHTML = `<span class="tl">VÍDEO DO TAKE · ERROS MARCADOS</span>
		<video id="vt" src="${url}" playsinline controls preload="metadata"></video>
		<div class="linha-erros" id="le">${pm.map((x, k) => `<button style="left:${((x.t / dur) * 100).toFixed(1)}%" class="${x.erro == null || x.certa === false ? 'grave' : x.erro > 0 ? 'atras' : 'frente'}" data-k="${k}" title="${x.rot}"></button>`).join('')}<i id="le-cursor"></i></div>
		<div class="chips-erro">${pm.map((x, k) => `<button data-k="${k}"><b>${x.rot}</b> ${x.o}</button>`).join('') || '<span class="peq">Nenhum momento fora do limite.</span>'}</div>
		<p class="peq">Toque num erro para ver 1 s antes dele. O vídeo e o áudio são alinhados pelo relógio do app (erro típico de 10 a 40 ms): serve para ver mão e postura, não para medir milissegundos.</p>`;
	const vt = $('#vt');
	// vídeo do MediaRecorder vem sem duração no cabeçalho: um salto ao fim faz o navegador medi-la
	vt.onloadedmetadata = () => {
		if (vt.duration !== Infinity) return;
		vt.currentTime = 1e7;
		vt.addEventListener('durationchange', () => (vt.currentTime = 0), {once: true});
	};
	const tVideo = (tTake) => Math.max(0, r.res.inicio + tTake - (v.offset ?? 0));
	$$('[data-k]', caixa).forEach((b) => (b.onclick = () => {
		vt.currentTime = tVideo(pm[Number(b.dataset.k)].t - 1);
		vt.play();
	}));
	vt.ontimeupdate = () => {
		const k = (vt.currentTime + (v.offset ?? 0) - r.res.inicio) / dur;
		$('#le-cursor').style.left = `${Math.max(0, Math.min(1, k)) * 100}%`;
	};
}
function wavFloat(dados, sr) {
	const pcm = Int16Array.from(dados, (x) => Math.max(-1, Math.min(1, x)) * 32767);
	return wav(pcm, sr);
}
async function enviarPacote(takeId) {
	const t = await E.lerTake(takeId);
	if (!t?.pacote) return toast('↗', 'Pacote indisponível', 'Este take é de antes do pacote existir.');
	const v = await E.lerVideo(takeId);
	const base = `radix-${t.pacote.data}-${(t.pacote.hora ?? '').replace(':', '')}-${t.drill}`;
	const arqs = [new File([wavFloat(t.dados, t.sr)], `${base}.wav`, {type: 'audio/wav'}), new File([JSON.stringify(t.pacote)], `${base}.json`, {type: 'application/json'})];
	if (v) arqs.push(new File([v.blob], `${base}.${V.extensao(v.mime)}`, {type: v.blob.type}));
	const texto = `Pacote do take: ${t.pacote.titulo} a ${t.bpm} BPM. No PC, solte os arquivos em entrada/ e rode /estudio.`;
	if (navigator.canShare?.({files: arqs})) {
		try {
			await navigator.share({files: arqs, title: 'Pacote do take', text: texto});
		} catch {}
		return;
	}
	for (const a of arqs) {
		const u = URL.createObjectURL(a);
		const el = document.createElement('a');
		el.href = u;
		el.download = a.name;
		el.click();
		setTimeout(() => URL.revokeObjectURL(u), 5000);
	}
	toast('↓', 'Pacote salvo', `${arqs.length} arquivos: solte em entrada/ no PC e rode /estudio.`);
}

// ---------- Laudo do take (Radix 2, fase 2) ----------
// Três anéis (tempo, notas, dinâmica), o bolso por semicolcheia (média e espalhamento de 1, e, &, a),
// o empurra/segura por tempo do compasso, swing, duração, ataque, e este take contra o de 2 semanas atrás.
// A camada de groove é informativa até ser validada com baixo real.
function blocoLaudo(r, d, lim) {
	const {res} = r;
	const g = res.groove;
	if (!g || !res.notasTake?.length) return '';
	const item = (nomes) => res.itens.find((i) => nomes.includes(i.nome));
	const iT = item(['Regularidade do tempo']), iN = item(['Notas certas']), iD = item(['Dinâmica uniforme', 'Acentos', 'Notas fantasma', 'Crescendo']);
	const anelL = (i, rot, txt) => `<div><div class="anel-l">${anel(i ? i.nota / 100 : 0, {tam: 76, esp: 6, cor: !i ? '#333' : i.ok ? 'url(#gOuro)' : '#ff7a3d'})}<b>${i ? Math.round(i.nota) : '–'}</b></div><span class="tl">${rot}</span><small class="peq">${txt}</small></div>`;
	// bolso: relativo à média do take quando a latência não é confiável
	const ref = r.confiavel ? 0 : res.tempo.media;
	const E40 = 40, Hc = 86;
	const yb = (ms) => Hc / 2 + (Math.max(-E40, Math.min(E40, ms)) / E40) * (Hc / 2);
	const colunas = g.semis.map((x) => {
		if (!x.n) return `<div><div class="coluna"></div><b class="apagado">—</b><span class="tl">${x.nome}</span></div>`;
		const m = x.media - ref, sd = x.dp ?? 0;
		const cls = Math.abs(m) <= lim ? '' : m < 0 ? 'violeta' : 'fogo';
		return `<div><div class="coluna"><div class="faixa-b" style="top:${yb(-lim)}px;height:${yb(lim) - yb(-lim)}px"></div><div class="disp" style="top:${yb(m - sd)}px;height:${Math.max(2, yb(m + sd) - yb(m - sd))}px"></div><div class="med ${cls}" style="top:${yb(m)}px"></div></div>
			<b class="num">${m > 0 ? '+' : ''}${fmt(m)}</b><span class="tl">${x.nome} · ±${fmt(sd)}</span></div>`;
	}).join('');
	const temposTxt = g.tempos?.length ? g.tempos.map((x) => `${x.tempo}: ${x.media - ref > 0 ? '+' : ''}${fmt(x.media - ref)}`).join(' · ') : null;
	const linhas = [];
	if (g.swing) {
		const sw = g.swing.media;
		const alvo = d.swing ? 50 + d.swing * 25 : 50;
		linhas.push(`<div><span class="tl">SWING (${g.swing.nivel})</span><b>${fmt(sw)}%</b><small>${sw < 54 ? 'reto' : sw < 62 ? 'leve' : sw < 70 ? 'tercinado' : 'pontuado'} · pedido ${fmt(alvo)}% · oscila ±${fmt(g.swing.dp, 1)}</small></div>`);
	}
	if (g.duracao) linhas.push(`<div><span class="tl">DURAÇÃO</span><b>${fmt(g.duracao.razao)}%</b><small>do escrito · cortou cedo ${fmt(g.duracao.cedo)}% · soou na pausa ${fmt(g.duracao.demais)}%</small></div>`);
	if (g.ataque) linhas.push(`<div><span class="tl">ATAQUE</span><b>±${fmt(g.ataque.brilhoVar, 1)}%</b><small>variação do brilho entre notas iguais · subida ${fmt(g.ataque.subida)}±${fmt(g.ataque.subidaDp)} ms</small></div>`);
	if (g.fantasmasSemQuerer != null) linhas.push(`<div><span class="tl">FANTASMAS SEM QUERER</span><b>${g.fantasmasSemQuerer}</b><small>notas cheias que saíram 15 dB abaixo</small></div>`);
	// este take contra o de ~2 semanas atrás (ou o primeiro do drill)
	const hist = (E.estado.drills[d.id]?.historico ?? []).filter((h) => h.met?.dv != null);
	const limite = H.somaDias(E.hoje(), -12);
	const antigo = [...hist].reverse().find((h) => h.data <= limite) ?? (hist.length > 1 ? hist[0] : null);
	const dc = (x) => x.split('-').reverse().slice(0, 2).join('/');
	const comp = antigo && antigo.data !== E.hoje() ? `<p class="comparado"><span class="tl">CONTRA ${dc(antigo.data)}</span><br>±${fmt(antigo.met.dv, 1)} ms a ${antigo.bpm} BPM → <b>±${fmt(res.tempo.desvio, 1)} ms</b> a ${r.bpm} BPM ${res.tempo.desvio < antigo.met.dv ? '<span class="tl bom">▼ mais apertado</span>' : '<span class="tl ruim">▲ mais solto</span>'}</p>` : '';
	return `<section class="laudo">
		<div class="cab" style="display:flex;justify-content:space-between"><span class="tl">LAUDO DO TAKE</span><span class="tl">${r.bpm} BPM</span></div>
		<div class="aneis">${anelL(iT, 'TEMPO', iT ? `±${fmt(iT.valor, 1)} ms` : '')}${anelL(iN, 'NOTAS', iN ? `${fmt(iN.valor)}%` : 'sem altura')}${anelL(iD, 'DINÂMICA', iD ? `${fmt(iD.valor, 1)} dB` : '')}</div>
		<span class="tl">BOLSO POR SEMICOLCHEIA · ms${r.confiavel ? '' : ' · centrado na média (sem latência)'}</span>
		<div class="bolso">${colunas}</div>
		<p class="peq">Traço = média; barra cinza = espalhamento; faixa dourada = ±${lim} ms. ${r.confiavel ? 'Abaixo do centro = atrasado.' : ''}${temposTxt ? ` Por tempo do compasso: ${temposTxt} ms.` : ''}</p>
		${linhas.length ? `<div class="linhas-l">${linhas.join('')}</div>` : ''}
		${comp}
		<p class="peq">Bolso, swing, duração e ataque são informativos: ainda não entram na nota até serem validados com o seu baixo.</p>
	</section>`;
}

// ---------- Raio-X ----------
function blocoRaioX(r, d, lim) {
	const {res} = r;
	if (!res.notasTake?.length || !r.bpm) return '';
	const tocadas = res.notasTake.filter((n) => n.erro != null);
	if (tocadas.length < 4) return '';
	const notas = r.confiavel ? res.notasTake : R.centrar(res.notasTake);
	const md = R.maoDireita(notas);
	const marcos = r.marcos ?? [];
	return `<div class="raiox-caixa">
	<h2>Raio-X do take</h2>
	<p class="peq">Cada raio é uma semicolcheia; cada anel, um compasso (de dentro para fora). Ponto em cima do raio = no tempo; girado no sentido do relógio = atrasado. Lente: ±${R.LENTE} ms = meio caminho até o raio vizinho. Tamanho = volume. O traço por fora é a média de cada raio: a assinatura do seu groove.</p>
	${R.svgConstelacao(notas, {bpm: r.bpm, tempos: r.tempos, lim, id: 'rx-take'})}
	${r.confiavel ? '' : '<p class="peq" style="text-align:center">Sem latência confiável: centrada na sua média (mostra a regularidade, não a pressa).</p>'}
	<div class="rx-legenda"><span><i class="rx-ok"></i>±10 ms</span><span><i class="rx-quase"></i>até ±${lim}</span><span><i class="rx-fora"></i>fora</span><span><i class="rx-errada"></i>nota errada</span><span><i class="rx-falta"></i>faltou</span></div>
	<div class="botoes"><button id="rx-ouvir">▶ Replay com o áudio</button></div>
	${marcos.length ? `<p class="rx-marco">${marcos.includes('primeiro') ? 'Primeiro take deste drill guardado para sempre: é o seu "antes".' : '★ Novo melhor take deste drill: entrou no antes e depois.'}</p>` : ''}
	${md ? `<div class="rx-mao">
		<h3>Mão direita</h3>
		<div class="medidas"><div><span>Ímpares</span><b>${R.sinal(md.a.erro)} ms</b><small>${R.sinal(md.a.nivel)} dB · ±${R.fmt(md.a.dp, 0)}</small></div><div><span>Pares</span><b>${R.sinal(md.b.erro)} ms</b><small>${R.sinal(md.b.nivel)} dB · ±${R.fmt(md.b.dp, 0)}</small></div><div><span>Galope</span><b>${R.fmt(Math.abs(md.dt))} ms</b><small>${R.sinal(md.ddb)} dB</small></div></div>
		<ul class="dicas">${R.textoMao(md).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
		<p class="peq"><b>Teste do dedo.</b> Em colcheia e semicolcheia o mesmo dedo cai sempre na mesma posição do tempo, então um take só não diz se o desvio é do dedo ou da sua sensação de tempo. Grave um take começando com o indicador e outro começando com o médio: o app separa os dois. Este take começou com:</p>
		<div class="segmento" id="rx-dedo"><button data-dedo="i">Indicador</button><button data-dedo="m">Médio</button></div>
		<div id="rx-decomp"></div>
	</div>` : ''}
	</div>`;
}

function ligarTesteDedo(r, d) {
	const caixa = $('#rx-dedo');
	if (!caixa) return;
	const md = R.maoDireita(r.res.notasTake);
	const hoje = E.hoje();
	const dataCurta = (x) => x.split('-').reverse().slice(0, 2).join('/');
	const mostrar = (dedo) => {
		$$('#rx-dedo button').forEach((b) => b.classList.toggle('ativo', b.dataset.dedo === dedo));
		const t = R.guardarDedo(d.id, dedo, md, hoje);
		const out = $('#rx-decomp');
		if (t.i && t.m) {
			const dec = R.decompor(t.i, t.m);
			out.innerHTML = `<div class="rx-veredito"><b>Dedo × tempo</b><ul class="dicas">${R.textoDecomposicao(dec).map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="peq">Takes de ${dataCurta(t.i.data)} (indicador) e ${dataCurta(t.m.data)} (médio). Vale com alternância estrita, sem rake.</p></div>`;
		} else out.innerHTML = `<p class="peq">Agora grave um take começando com o ${dedo === 'i' ? 'médio' : 'indicador'}.</p>`;
	};
	caixa.querySelectorAll('button').forEach((b) => (b.onclick = () => mostrar(b.dataset.dedo)));
	// sugere o dedo que falta testar; só guarda quando o aluno toca no botão
	const ant = R.dedosDoDrill(d.id);
	const sug = ant.i && !ant.m ? 'm' : 'i';
	$$('#rx-dedo button').forEach((b) => b.classList.toggle('sugerido', b.dataset.dedo === sug));
}

// Antes e depois: o primeiro take do drill contra o melhor, lado a lado, com o som dos dois.
async function antesDepois(d) {
	const el = $('#antes-depois');
	if (!el) return;
	const [p, m] = await Promise.all([E.lerMarco(d.id, 'primeiro'), E.lerMarco(d.id, 'melhor')]);
	if (!el.isConnected || !p) return;
	const mesmo = !m || (m.data === p.data && m.bpm === p.bpm && m.nota === p.nota);
	const lado = (x, rot, id) => `<div class="ad-lado"><span class="ad-rot">${rot}</span>${R.svgConstelacao(x.conf === false ? R.centrar(R.expandir(x.notas)) : R.expandir(x.notas), {bpm: x.bpm, tempos: x.tempos, lim: x.lim, id, tam: 220})}
		<div class="ad-num"><b>${x.bpm}</b> BPM · <b>±${R.fmt(x.dv, 0)}</b> ms${x.ac != null ? ` · <b>${R.fmt(x.ac, 0)}%</b>` : ''}</div><small>${x.data.split('-').reverse().join('/')} · nota ${x.nota}${x.aprovado ? ' · aprovado' : ''}</small></div>`;
	if (mesmo) {
		el.innerHTML = `<div class="cartao ad"><h2>Antes e depois</h2><p class="sub">Seu primeiro take deste drill está guardado (${p.bpm} BPM, ±${R.fmt(p.dv, 0)} ms). Quando você superar esse take, os dois aparecem aqui lado a lado, com o som de cada um.</p></div>`;
		return;
	}
	const dias = Math.max(0, Math.round((new Date(m.data) - new Date(p.data)) / 864e5));
	const ganhoBpm = m.bpm - p.bpm, ganhoDv = p.dv - m.dv;
	el.innerHTML = `<div class="cartao ad"><h2>Antes e depois</h2>
	<p class="sub">${dias ? `${dias} dia${dias > 1 ? 's' : ''}` : 'Mesmo dia'}: ${ganhoBpm ? `${ganhoBpm > 0 ? '+' : '−'}${Math.abs(ganhoBpm)} BPM${d.bpm.meta < d.bpm.inicio ? ' (drill lento: descer é a meta)' : ''}` : 'mesmo BPM'}, regularidade ${ganhoDv >= 0 ? `${R.fmt(ganhoDv, 0)} ms mais apertada` : `${R.fmt(-ganhoDv, 0)} ms mais solta`}.</p>
	<div class="ad-par">${lado(p, 'ANTES', 'ad-antes')}${lado(m, 'DEPOIS', 'ad-depois')}</div>
	<div class="botoes"><button id="ad-a">▶ Antes</button><button class="principal" id="ad-ab">▶ Antes → depois</button><button id="ad-b">▶ Depois</button></div></div>`;
	let pararAtual = null;
	const tocar = (x, svgId) => new Promise((ok) => {
		const src = A.tocarBuffer(x.dados, x.sr);
		const ctx = A.audio();
		const fimR = R.replay($(`#${svgId}`), {agora: A.agora, inicioAudio: A.agora() + (ctx.outputLatency || 0), inicioTake: x.inicio, duracao: Math.max(0, ...x.notas.map((n) => n[0])) + 0.5});
		pararAtual = () => {
			src.onended = null;
			src.stop();
			fimR();
			ok(false);
		};
		src.onended = () => (fimR(), ok(true));
	});
	const parado = () => pararAtual?.();
	parar.push(parado);
	$('#ad-a').onclick = () => (parado(), tocar(p, 'ad-antes'));
	$('#ad-b').onclick = () => (parado(), tocar(m, 'ad-depois'));
	$('#ad-ab').onclick = async () => {
		parado();
		if (await tocar(p, 'ad-antes')) {
			await espera(600);
			tocar(m, 'ad-depois');
		}
	};
}

function graficoTempo(res, lim) {
	const pts = res.tempo.pontos;
	if (!pts.length) return '<p class="sub">Nenhuma nota casada com o esperado.</p>';
	const w = 340, h = 120, m = 60;
	const tmax = Math.max(...pts.map((p) => p.t), 1);
	const x = (t) => 10 + (t / tmax) * (w - 20);
	const y = (e) => h / 2 - (Math.max(-m, Math.min(m, e)) / m) * (h / 2 - 8);
	return `<svg viewBox="0 0 ${w} ${h}" class="grafico" width="100%">
		<rect x="0" y="${y(lim)}" width="${w}" height="${y(-lim) - y(lim)}" class="faixa"/>
		<line x1="0" x2="${w}" y1="${h / 2}" y2="${h / 2}" class="zero"/>
		<text x="6" y="13" class="rot">+${m} ms</text><text x="6" y="${h - 5}" class="rot">−${m} ms</text>
		${pts.map((p) => `<circle cx="${x(p.t)}" cy="${y(p.erro)}" r="3" class="${Math.abs(p.erro) <= lim ? 'aprov' : 'reprov'}"/>`).join('')}
	</svg>`;
}
function graficoDinamica(res) {
	const n = res.dinamica.niveis;
	if (!n.length) return '';
	const w = 340, h = 90;
	const max = Math.max(...n.map((v) => v.nivel)), min = Math.min(...n.map((v) => v.nivel), max - 30);
	const bw = Math.max(1.5, (w - 16) / n.length - 1);
	return `<svg viewBox="0 0 ${w} ${h}" class="grafico" width="100%">
		${n.map((v, i) => {
			const hh = ((v.nivel - min) / Math.max(1, max - min)) * (h - 14) + 2;
			return `<rect x="${8 + i * (bw + 1)}" y="${h - hh}" width="${bw}" height="${hh}" rx="1.5" class="barra-${v.tipo}"/>`;
		}).join('')}
	</svg><p class="peq">Barra alta = mais forte. <span class="cor-acento">■</span> acento <span class="cor-normal">■</span> normal <span class="cor-fantasma">■</span> fantasma · variação ±${fmt(res.dinamica.desvio, 1)} dB</p>`;
}

// ---------- Prova ----------
function telaProva(id, q) {
	const m = E.programa.modulos.find((x) => x.id === id);
	if (!m) return (location.hash = '#mapa');
	if (!J.provaLiberada(m)) return (location.hash = `#modulo/${id}`);
	const p = J.prova(m);
	const s = q.has('s') ? '&s' : '';
	tela.innerHTML = `<a class="voltar" href="#modulo/${m.id}">‹ ${esc(m.titulo)}</a>
	<span class="etiqueta prova">Prova final</span><h1>${esc(m.titulo)}</h1>
	<p class="objetivo">Três drills sorteados, acima do BPM meta, aprovados em sequência. Errou um, volta para a etapa 1. ${p.tentativas ? `Tentativas hoje: ${p.tentativas}.` : ''}</p>
	<div class="missoes">${p.drills.map((did, k) => {
		const d = E.drillPorId(did);
		const est = p.passou || k < p.etapa ? 'feito' : '';
		return `<div class="missao ${est} entra"><div class="icone">${k + 1}</div><div><h3>${esc(d.titulo)}</h3><div class="meta-linha">${J.bpmProva(d)} BPM</div></div><div class="lado">${k === p.etapa && !p.passou ? '<span class="xp-tag">agora</span>' : ''}</div></div>`;
	}).join('')}</div>
	${p.passou ? `<div class="cartao-prova passou"><h3>Aprovado em ${p.passou}</h3></div>` : `<a class="botao principal grande" href="#drill/${p.drills[p.etapa]}?prova=${m.id}${s}">${p.etapa ? `Continuar na etapa ${p.etapa + 1}` : 'Começar a prova'}</a>`}`;
}

// ---------- Desafio ----------
function telaDesafio(_, q) {
	const plano = E.planoDoDia();
	const i = plano.itens.find((x) => x.tipo === 'desafio');
	if (!i) return (location.hash = '#hoje');
	const feito = plano.feitos[chave(i)];
	tela.innerHTML = `${q.has('s') ? `<div class="barra-sessao"><span>Treino</span><a href="#hoje">Sair</a></div>` : '<a class="voltar" href="#hoje">‹ Hoje</a>'}
	<span class="etiqueta">Desafio do dia</span><h1>Desafio</h1>
	<div class="heroi"><h3 style="font-size:19px">${esc(i.texto)}</h3><p class="sub">Grave em Gravar livre para ver tempo e dinâmica. Marque quando tiver feito de verdade.</p></div>
	<div class="botoes"><a class="botao" href="#ferramentas/livre">Gravar livre</a><button class="principal" id="feito">${feito ? '✓ Feito' : 'Fiz · +30 XP'}</button></div>`;
	$('#feito').onclick = () => {
		if (!feito) {
			E.marcarFeito(chave(i), true);
			comemorar(J.bonus(30, 'Desafio do dia'), true);
		}
		q.has('s') ? setTimeout(seguirTreino, 900) : telaDesafio(_, q);
	};
}

// ---------- Fim do treino ----------
function telaFim() {
	const plano = E.planoDoDia();
	const f = E.feitoNoPlano(plano);
	const hist = Object.entries(E.estado.drills).flatMap(([, p]) => (p.historico ?? []).filter((h) => h.data === E.hoje()));
	const aprov = hist.filter((h) => h.aprovado).length;
	const nv = J.nivel();
	const conq = Object.entries(J.estadoJogo().conquistas).filter(([, d]) => d === E.hoje()).map(([id]) => J.CONQUISTAS.find((c) => c.id === id)).filter(Boolean);
	tela.innerHTML = `<div class="heroi entra" style="text-align:center">
		<p class="peq">${f.pct >= 1 ? 'TREINO CONCLUÍDO' : plano.modo === 'minimo' && f.feitos ? 'PLANO MÍNIMO FEITO · O DIA CONTA' : 'RESUMO DE HOJE'}</p>
		<div class="grande-num num" style="font-family:var(--titulo);font-size:76px;font-weight:700;line-height:1;margin:6px 0">+<span data-conta="${J.xpHoje()}">0</span></div>
		<p class="sub">XP hoje · nível ${nv.n}, ${esc(nv.titulo)} · faltam ${nv.falta} XP</p>
	</div>
	<div class="medidas"><div><span>Takes</span><b>${hist.length}</b></div><div><span>Aprovados</span><b>${aprov}</b></div><div><span>Semanas firmes</span><b>${H.semanasFirmes()} ◆</b></div></div>
	<div class="medidas"><div><span>Minutos</span><b>${Math.round(E.estado.sessoes[E.hoje()] ?? 0)}</b></div><div><span>Etapas</span><b>${f.feitos}/${f.total}</b></div><div><span>Combo máx.</span><b>${J.estadoJogo().comboMax}</b></div></div>
	${conq.length ? `<h2>Conquistas de hoje</h2><div class="medalhas">${conq.map((c) => `<div class="medalha-g tem"><i>${c.icone}</i>${esc(c.nome)}</div>`).join('')}</div>` : ''}
	${plano.modo === 'minimo' && f.pct < 1 ? '<button class="principal grande" id="fim-mais" style="margin-top:14px">Tenho mais tempo · seguir o plano completo</button>' : ''}
	<div class="botoes"><a class="botao" href="#ferramentas/braco">Jogo do braço</a><a class="botao principal" href="#mapa">Ver o mapa</a></div>`;
	$$('#fim-mais').forEach((b) => (b.onclick = () => {
		delete plano.modo;
		E.salvar();
		seguirTreino();
	}));
	if (f.pct >= 1) setTimeout(() => confete(90), 300);
	animar();
}

// ---------- Treinador: cartão do dia e relatório da semana ----------
function cartaoTreinador() {
	const linhas = T.mensagemDoDia();
	const m = T.metaSemanal();
	return `<div class="treinador entra">
		<div class="topo-t"><span class="peq">TREINADOR</span><a class="peq" href="#relatorio">relatório da semana ›</a></div>
		${linhas.map((l) => `<${l.link ? `a href="${l.link}"` : 'div'} class="linha-t ${l.alerta ? 'alerta' : ''}"><span class="ic-t">${l.ic}</span><span>${esc(l.txt)}${l.link ? ' <b class="seta-t">›</b>' : ''}</span></${l.link ? 'a' : 'div'}>`).join('')}
		<div class="meta-t"><span class="peq">Meta da semana</span><div class="barrinha"><div style="width:${m.frac * 100}%"></div></div><span class="peq num">${m.feito}/${m.meta} XP</span></div>
	</div>`;
}
function telaRelatorio() {
	const r = T.relatorio();
	const a = r.analise;
	const f1 = T.fmt1;
	const comp = (agora, antes, menorMelhor, un = '') => (agora == null ? '–' : `${f1(agora)}${un}${antes != null ? ` <span class="${(menorMelhor ? agora < antes : agora > antes) ? 'ok' : 'erro'}">(${agora === antes ? '=' : (menorMelhor ? agora < antes : agora > antes) ? '▲' : '▼'} ${f1(antes)}${un})</span>` : ''}`);
	const nomeJogo = (k) => Hm.JOGOS[k]?.nome ?? k;
	const ini = new Date(`${r.ini}T12:00`).toLocaleDateString('pt-BR', {day: 'numeric', month: 'short'});
	const foco = T.mensagemDoDia().filter((l) => !/Sequência|seguidos|Treino de hoje/.test(l.txt));
	tela.innerHTML = `<a class="voltar" href="#hoje">‹ Hoje</a>
	<span class="etiqueta">Semana desde ${ini}</span><h1>Relatório</h1>
	<div class="heroi entra">
		<div class="linha-heroi"><div class="anel-dia">${anel(r.meta.frac, {tam: 92, esp: 8})}<b>${Math.round(r.meta.frac * 100)}%</b><small>meta</small></div>
		<div><h3>${r.meta.feito} de ${r.meta.meta} XP</h3><p class="sub">${r.meta.falta ? `Faltam ${r.meta.falta} XP${r.meta.diasRestantes ? ` em ${r.meta.diasRestantes} ${r.meta.diasRestantes === 1 ? 'dia' : 'dias'}` : ''}.` : 'Meta batida.'}</p></div></div>
	</div>
	<div class="medidas"><div><span>Minutos</span><b>${r.minutos}</b></div><div><span>Dias</span><b>${r.dias}/7</b></div><div><span>Takes</span><b>${r.takes}</b></div></div>
	<h2>Números da semana (contra a anterior)</h2>
	<div class="cartao recordes">
		<div><span>Takes aprovados</span><b class="num">${comp(r.aprov, r.aprovAnt, false, '%')}</b></div>
		<div><span>Regularidade média</span><b class="num">${r.dv != null ? `±${comp(r.dv, r.dvAnt, true, ' ms')}` : '–'}</b></div>
		<div><span>Pressa/atraso médio</span><b class="num">${a.md1 != null ? `${a.md1 > 0 ? '+' : ''}${f1(a.md1)} ms` : 'sem calibração'}</b></div>
		<div><span>Variação de volume</span><b class="num">${a.dn1 != null ? `±${f1(a.dn1)} dB` : '–'}</b></div>
		${a.torta ? `<div><span>Semicolcheia torta</span><b class="num">${esc(a.torta.pos)} ${a.torta.ms > 0 ? '+' : ''}${f1(a.torta.ms)} ms</b></div>` : ''}
		${a.maisReprova ? `<div><span>O que mais reprova</span><b>${esc(a.maisReprova[0])}</b></div>` : ''}
	</div>
	${r.dominados.length || r.musicas || a.ganhoMaior ? `<h2>Conquistado</h2><div class="cartao recordes">
		${r.dominados.map((t) => `<div><span>★ Dominado</span><b>${esc(t)}</b></div>`).join('')}
		${r.musicas ? `<div><span>🎧 Músicas tiradas</span><b>${r.musicas}</b></div>` : ''}
		${a.ganhoMaior ? `<div><span>📈 Maior ganho</span><b>+${a.ganhoMaior.ganho} BPM · ${esc(a.ganhoMaior.titulo)}</b></div>` : ''}
	</div>` : ''}
	${r.ratings.length ? `<h2>Ouvido harmônico</h2><div class="cartao recordes">${r.ratings.map((x) => `<div><span>${esc(nomeJogo(x.jogo))}</span><b class="num">${x.rating} · ${esc(Hm.nomeFaixa(x.rating))}</b></div>`).join('')}</div>` : ''}
	<h2>Foco para os próximos dias</h2>
	<div class="treinador">${foco.length ? foco.map((l) => `<${l.link ? `a href="${l.link}"` : 'div'} class="linha-t"><span class="ic-t">${l.ic}</span><span>${esc(l.txt)}${l.link ? ' <b class="seta-t">›</b>' : ''}</span></${l.link ? 'a' : 'div'}>`).join('') : '<div class="linha-t"><span class="ic-t">📏</span><span>Grave mais takes para eu enxergar tendências.</span></div>'}</div>
	<p class="peq">Para uma análise completa com o Claude: Perfil › Exportar, salve em <code>entrada/</code> e peça <b>revisar</b>.</p>
	<div class="botoes"><button id="exp-rel">Exportar agora</button><a class="botao principal" href="#hoje">Treinar</a></div>`;
	$('#exp-rel').onclick = () => fazerBackup();
	animar();
}


function telaOuvido() {
	const rep = E.repertorio;
	const mv = E.musicaDaVez();
	const tiradas = rep.musicas.filter((m) => E.musicaTirada(m.id)).length;
	const niveis = rep.niveis.map((n) => {
		const ms = rep.musicas.filter((m) => m.nivel === n.n);
		const aberto = E.nivelAberto(n.n);
		const feitas = ms.filter((m) => E.musicaTirada(m.id)).length;
		return `<div class="cartao nivel-rep ${aberto ? '' : 'fechado'} entra">
			<div class="topo-m"><div><span class="etiqueta">Nível ${n.n}</span><h3>${esc(n.titulo)}</h3></div><b class="num">${feitas}/5</b></div>
			<p class="sub">${esc(n.meta)}</p>
			${aberto ? ms.map((m) => {
				const tirada = E.musicaTirada(m.id), aberta = E.musicaAberta(m);
				const est = tirada ? '✓' : m === mv ? '●' : '○';
				return tirada || aberta
					? `<a class="drill-linha" href="#musica/${m.id}"><span class="est ${tirada ? 'dom' : m === mv ? 'and' : ''}">${est}</span><span>${esc(m.titulo)} <span class="peq">· ${esc(m.artista)}</span></span><span class="peq">${tirada ? 'tirada' : m === mv ? 'agora' : 'bônus'}</span></a>`
					: `<div class="drill-linha bloq"><span class="est">🔒</span><span>${esc(m.titulo)} <span class="peq">· ${esc(m.artista)}</span></span><span class="peq">depois da anterior</span></div>`;
			}).join('') : `<div class="drill-linha bloq"><span class="est">🔒</span><span>5 músicas surpresa</span><span class="peq">abre com 3 do nível ${n.n - 1}</span></div>`}
		</div>`;
	}).join('');
	tela.innerHTML = `<div class="topo"><div><div class="saudacao">${tiradas} de ${rep.musicas.length} músicas tiradas</div><h1>Ouvido</h1></div></div>
	${mv ? `<div class="heroi entra">
		<p class="peq">MÚSICA DA VEZ · NÍVEL ${mv.nivel}</p>
		<h3 style="font-size:24px">${esc(mv.titulo)}</h3>
		<p class="sub">${esc(mv.artista)}${mv.baixista ? ` · baixo: ${esc(mv.baixista)}` : ''} · ${esc(mv.estilo)}</p>
		<p class="sub">Foco: <b>${esc(mv.foco)}</b></p>
		<a class="botao principal grande" href="#musica/${mv.id}">Tirar esta música · +${60 * mv.nivel} XP</a>
	</div>` : '<div class="heroi"><h3>Repertório completo.</h3></div>'}
	${Pm.cartaoOuvido()}
	<h2>Harmonia funcional</h2>
	${(() => {
		const G = E.harmoniaGeral();
		const feito = G.desafios[E.hoje()];
		const seqD = J.sequenciaDesafio();
		const piores = J.errosHarmonia().slice(0, 2);
		return `<a class="cartao desafio-dia ${feito != null ? 'feito' : ''} entra" href="#harmonia/desafio">
			<div><p class="peq">DESAFIO DO DIA${seqD ? ` · ${seqD} ${seqD === 1 ? 'DIA' : 'DIAS SEGUIDOS'}` : ''}</p><h3>${feito != null ? `Feito: ${feito}%` : '8 perguntas, as mesmas para hoje'}</h3></div><span class="xp-tag">${feito != null ? '✓' : '+40'}</span></a>
		<div class="ladrilhos">${Object.entries(Hm.JOGOS).map(([k, g]) => {
			const h = E.progressoHarmonia(k);
			return `<a class="ladrilho entra" href="#harmonia/${k}"><span class="ic num">${g.icone}</span><div><b>${g.nome}</b><small>${h.jogadas ? `${h.rating} · ${Hm.nomeFaixa(h.rating)}` : 'começar'}</small></div></a>`;
		}).join('')}</div>
		<div class="ladrilhos">${['rush', 'survive', 'erros'].map((k) => {
			const mo = Hm.MODOS[k];
			const sub = k === 'rush' ? `recorde ${G.rushRecorde ?? 0}` : k === 'survive' ? `recorde ${G.surviveRecorde ?? 0}` : piores.length ? piores.map((e) => nomeRotulo(e.rotulo)).join(', ') : 'aparece quando houver erros';
			return `<a class="ladrilho destaque entra" href="#harmonia/${k}"><span class="ic num">${mo.icone}</span><div><b>${mo.nome}</b><small>${esc(sub)}</small></div></a>`;
		}).join('')}</div>
		<details class="cartao ajustes-ouvido"><summary>⚙ Ajustes do ouvido</summary>
			<div class="form">
				<label>Timbre <select id="h-timbre">${[['auto', 'automático (varia com o nível)'], ['piano', 'piano'], ['rhodes', 'Rhodes'], ['banda', 'banda (bateria + Rhodes + baixo)'], ['groove', 'groove do estilo (pop, rock, gospel, samba, jazz…)']].map(([v, n]) => `<option value="${v}" ${G.timbre === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
				<label class="largo"><span><input type="checkbox" id="h-orientar" ${G.sempreOrientar ? 'checked' : ''}> Sempre tocar o orientador de tom (I IV V I)</span></label>
				<label class="largo"><span><input type="checkbox" id="h-baixo" ${G.responderNoBaixo ? 'checked' : ''}> Responder tocando no baixo (completar, graus, inversões)</span></label>
			</div></details>`;
	})()}	<h2>Repertório</h2>
	<p class="peq">${esc(rep.regras.split('. Vídeos')[0])}.</p>
	${niveis}`;
	const G = E.harmoniaGeral();
	$('#h-timbre').onchange = (e) => {
		G.timbre = e.target.value;
		E.salvar();
	};
	$('#h-orientar').onchange = (e) => {
		G.sempreOrientar = e.target.checked;
		E.salvar();
	};
	$('#h-baixo').onchange = (e) => {
		G.responderNoBaixo = e.target.checked;
		E.salvar();
	};
}

let ytPronto = null;
function carregarYT() {
	if (window.YT?.Player) return Promise.resolve(window.YT);
	if (ytPronto) return ytPronto;
	ytPronto = new Promise((ok, erro) => {
		window.onYouTubeIframeAPIReady = () => ok(window.YT);
		const s = document.createElement('script');
		s.src = 'https://www.youtube.com/iframe_api';
		s.onerror = () => {
			ytPronto = null;
			erro(new Error('sem internet'));
		};
		document.head.appendChild(s);
	});
	return ytPronto;
}
const TAREFAS = [
	{id: 'ouvir', t: 'Ouvi o trecho 3 vezes sem tocar'},
	{id: 'tom', t: 'Descobri o tom'},
	{id: 'bpm', t: 'Medi o andamento (bata junto)'},
	{id: 'tirar', t: 'Tirei o trecho em loop, devagar'},
	{id: 'junto', t: 'Toquei junto a 100%, três vezes seguidas, sem errar'},
];
function telaMusica(id, q) {
	const m = E.repertorio.musicas.find((x) => x.id === id);
	if (!m || !(E.musicaAberta(m) || E.musicaTirada(m.id))) return (location.hash = '#ouvido');
	const p = E.progressoMusica(m.id);
	const sessao = q.has('s');
	const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
	const todas = () => TAREFAS.every((t) => p.tarefas[t.id]);
	tela.innerHTML = `${sessao ? `<div class="barra-sessao"><span>Treino</span><a href="#hoje">Sair</a></div>` : '<a class="voltar" href="#ouvido">‹ Ouvido</a>'}
	<span class="etiqueta">Nível ${m.nivel} · ${esc(m.estilo)}</span>
	<h1>${esc(m.titulo)}</h1>
	<p class="sub">${esc(m.artista)}${m.baixista ? ` · baixo: <b>${esc(m.baixista)}</b>` : ''}</p>
	<div class="info"><b>Trecho:</b> ${esc(m.trecho)}. <b>Foco:</b> ${esc(m.foco)}.</div>
	<p class="objetivo">${esc(m.repare)}</p>
	<div class="video"><div id="yt"></div></div>
	<p class="peq" id="yt-status">Carregando o vídeo oficial (${esc(m.canal)})…</p>
	<div class="topo" style="margin:6px 0 0"><span class="num" id="t-atual">0:00</span><span class="peq" id="t-loop">sem loop</span><span class="num" id="t-vel">100%</span></div>
	<div class="botoes"><button id="tras">−5 s</button><button class="principal" id="play">▶</button><button id="frente">+5 s</button></div>
	<div class="botoes velocidades" id="vels"></div>
	<div class="botoes"><button id="ma">Marcar A</button><button id="mb">Marcar B</button><button id="limpa">Sem loop</button></div>
	<h2>Tarefas</h2>
	<div class="cartao tarefas">${TAREFAS.map((t) => `<label class="tarefa"><input type="checkbox" data-t="${t.id}" ${p.tarefas[t.id] ? 'checked' : ''}><span>${t.t}</span></label>
		${t.id === 'tom' ? `<input type="text" id="tom" class="extra" placeholder="ex.: Mi menor" value="${esc(p.tom)}">` : ''}
		${t.id === 'bpm' ? `<button id="tap" type="button" class="extra">Bata junto: <b id="bpm-m">${p.bpm ?? '–'}</b> BPM</button>` : ''}`).join('')}</div>
	<h2>Sua transcrição (opcional)</h2>
	<p class="peq">Escreva o trecho na notação do app (ex.: <code>E0:8 E0 G3 A5:4 r:8 A7:8</code>; <code>x</code> ghost, <code>s</code> slap, <code>h</code> hammer). Ouça a sua versão no baixo do app e compare com a gravação.</p>
	<textarea id="linha" rows="3" spellcheck="false" placeholder="E0:8 E0 G3 A5:4 r:8 A7:8 | ...">${esc(p.linha)}</textarea>
	<p class="peq erro" id="erro-linha"></p>
	<div id="tab-musica" class="tab-caixa" hidden></div>
	<div class="botoes"><button id="ouvir-linha">▶ Ouvir minha linha</button></div>
	<button class="principal grande" id="tirei" ${todas() && !p.feito ? '' : 'disabled'}>${p.feito ? `✓ Tirada em ${p.feito}` : `Tirei esta música · +${60 * m.nivel} XP`}</button>
	${sessao ? '<button class="grande" id="seguir" style="margin-top:10px">Próxima etapa ›</button>' : ''}`;
	let player = null, a = null, b = null;
	const mostraLoop = () => ($('#t-loop').textContent = a != null && b != null ? `loop ${mmss(a)}–${mmss(b)}` : a != null ? `A ${mmss(a)}` : 'sem loop');
	carregarYT().then((YT) => {
		if (!$('#yt')) return;
		player = new YT.Player('yt', {
			videoId: m.yt, width: '100%', height: '100%',
			playerVars: {playsinline: 1, rel: 0, modestbranding: 1},
			events: {
				onReady: () => {
					$('#yt-status').textContent = `Vídeo oficial · ${m.canal}. Use 50-75% para tirar, 100% para tocar junto.`;
					const vs = player.getAvailablePlaybackRates().filter((v) => v <= 1);
					$('#vels').innerHTML = vs.map((v) => `<button data-v="${v}" class="${v === 1 ? 'ativo-v' : ''}">${Math.round(v * 100)}%</button>`).join('');
					$$('#vels [data-v]').forEach((bt) => (bt.onclick = () => {
						player.setPlaybackRate(Number(bt.dataset.v));
						$$('#vels [data-v]').forEach((x) => x.classList.toggle('ativo-v', x === bt));
						$('#t-vel').textContent = bt.textContent;
					}));
				},
				onStateChange: (e) => $('#play') && ($('#play').textContent = e.data === 1 ? '❚❚' : '▶'),
				onError: () => ($('#yt-status').innerHTML = `O vídeo não abriu aqui. <a href="https://www.youtube.com/watch?v=${m.yt}" target="_blank" rel="noopener">Abrir no YouTube</a>.`),
			},
		});
	}).catch(() => ($('#yt-status').textContent = 'Sem internet: o vídeo precisa de conexão.'));
	const relogio = setInterval(() => {
		if (!player?.getCurrentTime) return;
		const t = player.getCurrentTime();
		if (a != null && b != null && t >= b) player.seekTo(a, true);
		const el = $('#t-atual');
		if (el) el.textContent = mmss(t);
	}, 80);
	parar.push(() => {
		clearInterval(relogio);
		try {
			player?.destroy();
		} catch {}
	});
	$('#play').onclick = () => player?.getPlayerState && (player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo());
	$('#tras').onclick = () => player?.seekTo && player.seekTo(Math.max(0, player.getCurrentTime() - 5), true);
	$('#frente').onclick = () => player?.seekTo && player.seekTo(player.getCurrentTime() + 5, true);
	$('#ma').onclick = () => {
		if (!player?.getCurrentTime) return;
		a = player.getCurrentTime();
		if (b != null && b <= a) b = null;
		mostraLoop();
	};
	$('#mb').onclick = () => {
		if (!player?.getCurrentTime) return;
		if (a == null) a = 0;
		b = player.getCurrentTime() > a ? player.getCurrentTime() : null;
		mostraLoop();
		if (b != null) player.seekTo(a, true);
	};
	$('#limpa').onclick = () => {
		a = b = null;
		mostraLoop();
	};
	$$('[data-t]').forEach((cb) => (cb.onchange = () => {
		const novo = cb.checked && !p.tarefas[cb.dataset.t];
		p.tarefas[cb.dataset.t] = cb.checked;
		E.salvar();
		if (novo) comemorar(J.aposMusica(m, false), false);
		if (!p.feito) $('#tirei').disabled = !todas();
	}));
	$('#tom').onchange = (e) => {
		p.tom = e.target.value.trim();
		E.salvar();
	};
	const taps = [];
	$('#tap').onclick = () => {
		taps.push(performance.now());
		while (taps.length > 8) taps.shift();
		if (taps.length >= 4) {
			const difs = taps.slice(1).map((v, i) => v - taps[i]);
			p.bpm = Math.round(60000 / (difs.reduce((x, y) => x + y) / difs.length));
			$('#bpm-m').textContent = p.bpm;
			E.salvar();
		}
	};
	let eventosLinha = null;
	const atualizarLinha = () => {
		p.linha = $('#linha').value;
		E.salvar();
		const caixa = $('#tab-musica');
		$('#erro-linha').textContent = '';
		eventosLinha = null;
		if (!p.linha.trim()) return (caixa.hidden = true);
		try {
			eventosLinha = parseLinha(p.linha).eventos;
			if (!eventosLinha.some((e) => !e.pausa)) throw new Error('nenhuma nota');
			caixa.hidden = false;
			caixa.innerHTML = renderTab(eventosLinha, {afin: E.estado.config.afinacao, tempos: 4, largura: Math.min(700, tela.clientWidth - 12)}).svg;
		} catch (e) {
			caixa.hidden = true;
			$('#erro-linha').textContent = e.message;
		}
	};
	$('#linha').oninput = atualizarLinha;
	atualizarLinha();
	$('#ouvir-linha').onclick = async () => {
		if (!eventosLinha) return;
		await A.preparar(A.GRUPOS.modelo);
		A.tocarEventos(eventosLinha, {bpm: p.bpm || 90, tempos: 4, comClick: true, voltas: 1});
	};
	$('#tirei').onclick = () => {
		if (p.feito || !todas()) return;
		p.feito = E.hoje();
		E.salvar();
		comemorar(J.aposMusica(m, true), true);
		telaMusica(id, q);
	};
	$$('#seguir').forEach((bt) => (bt.onclick = seguirTreino));
}

// Um motor para os seis jogos e os quatro modos (desafio do dia, Rush, Survive, seus erros).
const corF = (f) => (f ? `f-${f}` : '');
function jogoParaErro(rotulos) {
	const r = rotulos.length ? rotulos[Math.floor(Math.random() * Math.min(3, rotulos.length))] : '';
	if (r.startsWith('cad:')) return 'cadencia';
	if (r.startsWith('inv:')) return 'inversao';
	if (r.startsWith('funcao:')) return 'funcao';
	if (r.startsWith('qual:')) return 'qualidade';
	if (r.startsWith('int:')) return 'intervalo';
	if (r.startsWith('modo:')) return 'modo';
	return Math.random() < 0.6 ? 'completar' : 'graus';
}
function nomeRotulo(r) {
	if (r.startsWith('cad:')) return Hm.CADENCIAS[r.slice(4)]?.nome ?? r;
	if (r.startsWith('inv:')) return {f: 'baixo na fundamental', 3: 'terça no baixo', 5: 'quinta no baixo', 7: 'sétima no baixo', p: 'pedal'}[r.slice(4)] ?? r;
	if (r.startsWith('funcao:')) return `função do ${r.slice(7)}`;
	if (r.startsWith('qual:')) return `acorde ${{M: 'maior', m: 'menor', dim: 'diminuto', aug: 'aumentado', 7: 'dominante', maj7: 'maior com 7M', m7: 'menor com 7', m7b5: 'meio-diminuto', dim7: 'diminuto com 7', mmaj7: 'menor com 7M'}[r.slice(5)] ?? r.slice(5)}`;
	if (r.startsWith('int:')) return `intervalo de ${r.slice(4)} semitons`;
	if (r.startsWith('modo:')) return `modo ${r.slice(5)}`;
	return `grau ${r}`;
}
function telaHarmonia(id, q) {
	const ehModo = !!Hm.MODOS[id];
	const cfg = Hm.JOGOS[id] ?? Hm.MODOS[id];
	if (!cfg) return (location.hash = '#ouvido');
	const G = E.harmoniaGeral();
	const sessao = q.has('s');
	const hoje = E.hoje();
	const total = cfg.perguntas ?? null;
	const focoErros = id === 'erros' ? J.errosHarmonia().slice(0, 6).map((e) => e.rotulo) : null;
	let i = 0, acertos = 0, vidas = cfg.vidas ?? null, p = null, resp = [], fimEscuta = null, tomAtual = null, mesmoTom = 0, surdoAte = 0, fimRush = null, acabou = false;
	const jogosUsados = new Set();
	Hm.usarSemente(id === 'desafio' ? `desafio-${hoje}` : null);
	parar.push(() => Hm.usarSemente(null));
	if (id === 'desafio' && G.desafios[hoje] != null) {
		tela.innerHTML = `<a class="voltar" href="#ouvido">‹ Ouvido</a><span class="etiqueta B">Desafio do dia</span><h1>Feito hoje</h1>
		<div class="heroi"><h3>${G.desafios[hoje]}% de acerto</h3><p class="sub">Sequência de desafios: ${J.sequenciaDesafio()} dias. Volte amanhã para um desafio novo.</p></div>
		<div class="botoes"><a class="botao" href="#harmonia/rush">⚡ Rush</a><a class="botao principal" href="#ouvido">Outros jogos</a></div>
		${sessao ? '<button class="principal grande" id="seguir">Próxima etapa ›</button>' : ''}`;
		$$('#seguir').forEach((bt) => (bt.onclick = seguirTreino));
		return;
	}
	const hJogo = Hm.JOGOS[id] ? E.progressoHarmonia(id) : null;
	tela.innerHTML = `${sessao ? `<div class="barra-sessao"><span>Treino</span><a href="#hoje">Sair</a></div>` : '<a class="voltar" href="#ouvido">‹ Ouvido</a>'}
	<span class="etiqueta B">${ehModo ? 'Ouvido harmônico · modo' : `Rating ${hJogo.rating} · ${Hm.nomeFaixa(hJogo.rating)}`}</span><h1>${cfg.nome}</h1><p class="sub">${cfg.desc}</p>
	<div class="carregando" id="carga" hidden><div></div></div>
	<div class="placar-modo" id="placar"></div>
	<div id="perg"></div>`;
	const placar = () => {
		const el = $('#placar');
		if (!el) return;
		if (id === 'rush') el.innerHTML = `<span class="cronometro" id="relogio">3:00</span><span class="cronometro">${acertos} ✓</span>`;
		else if (id === 'survive') el.innerHTML = `<span class="vidas">${'♥'.repeat(vidas)}<i>${'♥'.repeat(cfg.vidas - vidas)}</i></span><span class="cronometro">${acertos} ✓</span>`;
		else el.innerHTML = `<div class="pontos-rodada">${Array.from({length: total}, (_, k) => `<i class="${k < i ? (resultados[k] ? 'f' : 'e') : ''}"></i>`).join('')}</div>`;
	};
	const resultados = [];
	// automático: piano no começo; a partir de 1300, às vezes o groove do estilo; acima de 1500, sorteia tudo
	const timbre = (rating) => (G.timbre !== 'auto' ? G.timbre : rating < 1300 ? 'piano' : rating < 1500 ? (Math.random() < 0.35 ? 'groove' : 'piano') : ['piano', 'rhodes', 'banda', 'groove', 'groove'][Math.floor(Math.random() * 5)]);
	let timbreAtual = 'piano';
	const tocar = (so) => {
		if (!p) return;
		surdoAte = Hm.tocar(p, {so, timbre: timbreAtual, orientar: so === 'orientar' ? true : p.orientar}) + 0.35;
	};
	const orientar = () => {
		if (!p) return;
		surdoAte = Hm.tocar({...p, alvo: []}, {timbre: timbreAtual, orientar: true}) + 0.35;
	};
	const desenhar = () => {
		resp = [];
		const jogo = Hm.JOGOS[id] ? id : id === 'rush' ? Hm.jogoMisto(true) : id === 'erros' ? jogoParaErro(focoErros) : Hm.jogoMisto(false);
		jogosUsados.add(jogo);
		const h = E.progressoHarmonia(jogo);
		const rating = id === 'survive' ? h.rating - 150 + acertos * 45 : id === 'rush' ? Math.min(h.rating, 1350) + acertos * 12 : h.rating;
		const manter = rating < 1200 ? 4 : rating < 1600 ? 2 : 1;
		if (mesmoTom >= manter) tomAtual = null;
		p = Hm.pergunta(jogo, {rating, tom: tomAtual, foco: focoErros});
		const trocou = p.tom !== tomAtual;
		tomAtual = p.tom;
		mesmoTom = trocou ? 1 : mesmoTom + 1;
		p.jogo = jogo;
		p.orientar = trocou || G.sempreOrientar || jogo === 'funcao';
		timbreAtual = p.semTom && timbre(rating) === 'groove' ? 'piano' : timbre(rating);
		if (timbreAtual === 'groove') p.grooveTocado = Hm.grooveDoEstilo(p.estilo);
		const noBaixo = Hm.JOGOS[jogo].soBaixo || (G.responderNoBaixo && Hm.JOGOS[jogo].baixo);
		const previa = rating < 1300 && p.previa && !noBaixo;
		const seqVisivel = jogo === 'completar'
			? `<div class="progressao">${p.seqCompleta.map((g, k) => (p.slots.includes(k) ? `<div class="chip-grau vazio" data-s="${p.slots.indexOf(k)}">?</div>` : `<div class="chip-grau ${corF(p.opcoes.find((o) => o.id === g)?.f)}">${esc(g)}</div>`)).join('')}</div>`
			: jogo === 'graus' || jogo === 'baixo' ? `<div class="progressao"><div class="chip-grau f-T">${p.modo === 'menor' ? 'i' : 'I'}</div>${p.slots.map((_, k) => `<div class="chip-grau vazio" data-s="${k}">?</div>`).join('')}</div>` : '';
		$('#perg').innerHTML = `<div class="cartao centro">
			<p class="peq">${ehModo ? `${Hm.JOGOS[jogo].nome} · ` : ''}${p.estilo ? `${esc(p.estilo)} · ` : ''}${p.semTom ? `a partir de ${p.tom}` : `tom de ${p.tom}${p.modo === 'menor' ? ' menor' : ''}`}${timbreAtual !== 'piano' ? ` · ${timbreAtual === 'groove' ? `groove ${esc(p.grooveTocado?.nome ?? '')}` : timbreAtual}` : ''}${trocou && i && !p.semTom ? ' · <b>tom novo</b>' : ''}</p>
			<div class="botoes"><button class="principal" id="ouvir">▶ Ouvir</button>${p.semTom ? '' : '<button id="so-alvo">↻ Só a pergunta</button><button id="orientar" title="Orientador de tom: I IV V I">🎯 Tom</button>'}</div>
			${seqVisivel}
		</div>
		${noBaixo ? `<div class="botoes"><button class="principal grande" id="escutar">🎙 Responder no baixo</button></div><p class="status-take" id="ouvindo">${jogo === 'inversao' ? 'Toque a nota que está no baixo.' : 'Toque a raiz de cada acorde que falta, na ordem.'}</p>`
			: `<div class="opcoes ${p.opcoes.length > 6 ? 'muitas' : ''}">${p.opcoes.map((o) => `<button class="opcao ${corF(o.f)}" data-o="${esc(o.id)}">${esc(o.nome)}${previa ? `<span class="previa" data-p="${esc(o.id)}" title="ouvir">▶</span>` : ''}</button>`).join('')}</div>`}
		<div id="retorno"></div>`;
		$('#ouvir').onclick = () => tocar('tudo');
		if (!p.semTom) {
			$('#so-alvo').onclick = () => tocar('alvo');
			$('#orientar').onclick = orientar;
		}
		$$('[data-o]').forEach((bt) => (bt.onclick = (e) => {
			if (e.target.dataset.p) return;
			responder(bt.dataset.o);
		}));
		$$('[data-p]').forEach((sp) => (sp.onclick = (e) => {
			e.stopPropagation();
			surdoAte = Hm.tocarAcordes(p.previa(sp.dataset.p), {timbre: timbreAtual}) + 0.35;
		}));
		if (noBaixo) $('#escutar').onclick = escutarBaixo;
		placar();
		setTimeout(() => tocar('tudo'), 250);
	};
	const responder = (op) => {
		if (acabou || resp.length >= p.slots.length) return;
		resp.push(op);
		const s = $(`[data-s="${resp.length - 1}"]`);
		if (s) {
			s.textContent = op;
			s.classList.remove('vazio');
			s.classList.add('preenchido', corF(p.opcoes.find((o) => o.id === op)?.f));
		}
		if (resp.length < p.slots.length) return;
		avaliar();
	};
	const escutarBaixo = async () => {
		const bt = $('#escutar');
		bt.disabled = true;
		const esperado = p.baixoEsperado ?? p.slots.map((k) => p.alvo[k].baixo);
		let ultimo = null, estavel = 0, aceito = null;
		try {
			fimEscuta = await escutar((midi) => {
				if (midi == null || acabou || resp.length >= esperado.length || A.agora() < surdoAte) return;
				const r = Math.round(midi);
				estavel = r === ultimo ? estavel + 1 : 0;
				ultimo = r;
				if (estavel !== 3 || r === aceito) return;
				aceito = r;
				const k = resp.length;
				const certo = ((r % 12) + 12) % 12 === esperado[k];
				resp.push(certo ? p.certa[k] : `x${r}`);
				const s = $(`[data-s="${k}"]`);
				if (s) {
					s.textContent = certo ? p.certa[k] : `${nomePc(r)}?`;
					s.classList.remove('vazio');
					s.classList.add(certo ? 'certo' : 'errado');
				}
				A.somUI(certo ? 'xp' : 'tique');
				estavel = -6;
				if (resp.length >= esperado.length) {
					fimEscuta?.();
					fimEscuta = null;
					avaliar();
				}
			});
			$('#ouvindo').textContent = 'Ouvindo… deixe cada nota soar até aparecer na casa.';
		} catch {
			$('#ouvindo').textContent = 'Microfone negado.';
			bt.disabled = false;
		}
	};
	const avaliar = () => {
		const ok = p.certa.every((c, k) => resp[k] === c);
		const delta = J.respostaHarmonia(p.jogo, p, ok);
		resultados[i] = ok;
		if (ok) acertos++;
		else if (vidas != null) vidas--;
		A.somUI(ok ? 'xp' : 'tique');
		$$('[data-o]').forEach((bt) => {
			bt.disabled = true;
			if (p.slots.length === 1 && bt.dataset.o === p.certa[0]) bt.classList.add('certa');
			else if (!ok && p.slots.length === 1 && bt.dataset.o === resp[0]) bt.classList.add('errada');
		});
		$$('[data-s]').forEach((s) => {
			const k = Number(s.dataset.s);
			if (!s.classList.contains('certo') && !s.classList.contains('errado')) s.classList.add(resp[k] === p.certa[k] ? 'certo' : 'errado');
		});
		const nomeCerto = p.jogo === 'cadencia' ? Hm.CADENCIAS[p.certa[0]].nome : p.jogo === 'funcao' ? Hm.FUNCOES[p.certa[0]] : p.jogo === 'inversao' || p.semTom ? p.opcoes.find((o) => o.id === p.certa[0])?.nome : p.certa.join(' · ');
		i++;
		placar();
		const fimJogo = (total && i >= total) || (vidas != null && vidas <= 0);
		const rapido = id === 'rush';
		$('#retorno').innerHTML = `<div class="metrica ${ok ? 'ok' : 'nok'}" style="margin-top:12px"><div class="topo-m"><span>${ok ? '✓ Certo' : `✗ Era ${esc(nomeCerto)}`}</span><b class="peq">${delta >= 0 ? '+' : ''}${delta} rating</b></div>${rapido && ok ? '' : `<small>${esc(p.explica)}</small>`}</div>
			${rapido ? '' : `<div class="botoes"><button id="de-novo">↻ Ouvir de novo</button><button class="principal" id="proxima">${fimJogo ? 'Ver resultado' : 'Próxima ›'}</button></div>`}`;
		if (rapido) {
			setTimeout(() => !acabou && desenhar(), ok ? 650 : 1800);
			return;
		}
		$('#de-novo').onclick = () => tocar('tudo');
		$('#proxima').onclick = () => (fimJogo ? terminar() : desenhar());
	};
	const terminar = () => {
		if (acabou) return;
		acabou = true;
		fimEscuta?.();
		clearInterval(fimRush);
		const n = id === 'rush' || id === 'survive' ? i : total;
		const jogo = Hm.JOGOS[id] ? id : null;
		const ev = J.fimHarmonia(id, {acertos, total: n, jogo});
		const pct = n ? Math.round((100 * acertos) / n) : 0;
		const xp = ev.filter((e) => e.tipo === 'xp').reduce((s, e) => s + e.xp, 0);
		const ratings = [...jogosUsados].map((j) => `${Hm.JOGOS[j].nome} ${E.progressoHarmonia(j).rating}`).join(' · ');
		const rec = id === 'rush' ? G.rushRecorde : id === 'survive' ? G.surviveRecorde : null;
		const piores = J.errosHarmonia().slice(0, 3);
		const fala = P.aposHarmonia(id, {acertos, total: n, recorde: ev.some((e) => e.tipo === 'recorde'), piorRotulo: piores[0] ? nomeRotulo(piores[0].rotulo) : null});
		if (!P.escrito()) setTimeout(() => P.dizer(fala.txt, fala.tom), 600);
		$('#placar').innerHTML = '';
		$('#perg').innerHTML = `<div class="placar-take ${pct >= 80 || (rec != null && acertos >= rec) ? 'aprovado' : 'reprovado'}">
			<div class="anel">${anel(n ? acertos / n : 0, {tam: 120, esp: 10, cor: pct >= 80 ? 'url(#gVerde)' : '#ff6b6b'})}<b data-conta="${rec != null ? acertos : pct}">0</b></div>
			<div><span class="carimbo">${rec != null ? `${acertos} acertos` : `${acertos}/${n}`}</span>
			<p style="margin-top:10px">${rec != null ? `Recorde: ${rec}.` : id === 'desafio' ? `Sequência de desafios: ${J.sequenciaDesafio()} dias.` : ''} ${ratings}</p>
			<div class="ganhos"><span>+${xp} XP</span></div></div></div>
			${P.escrito() ? `<div class="prof-inline"><b>Professor</b> ${esc(fala.txt)}</div>` : ''}
			${piores.length ? `<div class="info"><b>O que mais pega:</b> ${piores.map((e) => `${esc(nomeRotulo(e.rotulo))} (${Math.round(e.taxa * 100)}% de erro)`).join(' · ')}. <a href="#harmonia/erros">Treinar isso</a></div>` : ''}
			<div class="botoes"><button id="outra">${id === 'desafio' ? 'Rush' : 'Mais uma'}</button>${sessao ? '<button class="principal" id="seguir">Próxima etapa ›</button>' : '<a class="botao principal" href="#ouvido">Outros jogos</a>'}</div>`;
		$('#outra').onclick = () => (id === 'desafio' ? (location.hash = '#harmonia/rush') : telaHarmonia(id, q));
		$$('#seguir').forEach((bt) => (bt.onclick = seguirTreino));
		animar($('#perg'));
		comemorar(ev, pct >= 80 || ev.some((e) => e.tipo === 'recorde'));
	};
	parar.push(() => {
		acabou = true;
		fimEscuta?.();
		clearInterval(fimRush);
	});
	const c = $('#carga');
	c.hidden = false;
	A.preparar(Hm.GRUPOS, (f, t) => c.firstElementChild && (c.firstElementChild.style.width = `${(100 * f) / t}%`)).then(() => {
		c.hidden = true;
		if (id === 'rush') {
			const fim = performance.now() + cfg.tempo * 1000;
			fimRush = setInterval(() => {
				const s = Math.max(0, (fim - performance.now()) / 1000);
				const el = $('#relogio');
				if (el) el.textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
				if (s <= 0) terminar();
			}, 200);
		}
		desenhar();
	});
}

// ---------- Ferramentas ----------
// Radix 3: as ferramentas novas vêm primeiro
const EXTRAS_R3 = [
	['#banda', '🎛', 'Banda viva', 'Baterista que reage, cifra cega, conversa com o solista, intenções'],
	['#palco', '🎤', 'Palco', 'Evento com data e setlist, cartão da semana, âncora da temporada, platô'],
	['#laudo', '✎', 'Laudo de IA', 'Opcional: o Claude lê os seus números e escreve o laudo da semana (sua chave da API)'],
	['#som', '〰', 'Laboratório de som', 'Ataque, duração, ruído e brilho em 16 notas; trastejo aprendido com as suas marcas'],
];
function telaFerramentas(sub) {
	const lista = {
		metronomo: ['⏱', 'Metrônomo', 'Clique no 2 e 4, sumindo, 7/8, treino de velocidade', ferrMetronomo],
		groove: ['🥁', 'Groove', '20 estilos com bateria, percussão e Rhodes reais', ferrGroove],
		leitura: ['𝄢', 'Leitura relâmpago', 'A nota na pauta, você toca: o app mede quanto você demora para ler', ferrLeitura],
		braco: ['🗺', 'Jogo do braço', 'Ache a nota no braço contra o relógio', ferrBraco],
		musica: ['🎧', 'Estudo de música', 'Tire de ouvido: loop A-B e velocidade sem mudar o tom', ferrMusica],
		afinador: ['🎚', 'Afinador', 'Cromático, pelo microfone', ferrAfinador],
		livre: ['🎙', 'Gravar livre', 'Avalie qualquer coisa sobre o clique', ferrLivre],
		calibrar: ['📡', 'Calibrar', 'Latência do celular (30 s)', ferrCalibrar],
	};
	if (!lista[sub]) {
		tela.innerHTML = `<div class="topo"><div><h1>Ferramentas</h1></div></div>
		<div class="ladrilhos">${EXTRAS_R3.map(([h, ic, nome, desc]) => `<a class="ladrilho entra destaque" href="${h}"><span class="ic">${ic}</span><div><b>${nome}</b><small>${desc}</small></div></a>`).join('')}${Object.entries(lista).map(([k, [ic, nome, desc]]) => `<a class="ladrilho entra ${k === 'leitura' ? 'destaque' : ''}" href="#ferramentas/${k}"><span class="ic">${ic}</span><div><b>${nome}</b><small>${desc}</small></div></a>`).join('')}</div>`;
		return;
	}
	const [, nome, desc] = lista[sub];
	tela.innerHTML = `<a class="voltar" href="#ferramentas">‹ Ferramentas</a><h1>${nome}</h1><p class="sub">${desc}</p><div class="carregando" id="carga" hidden><div></div></div><div id="ferr"></div>`;
	lista[sub][3]($('#ferr'));
}
async function carregarCom(grupos) {
	const c = $('#carga');
	if (c) c.hidden = false;
	await A.preparar(grupos, (f, t) => c?.firstElementChild && (c.firstElementChild.style.width = `${(100 * f) / t}%`));
	if (c) c.hidden = true;
}

function ferrMetronomo(el) {
	const c = {bpm: 90, compasso: 4, subdiv: 1, modo: 'normal', gap: [2, 2], subir: null};
	el.innerHTML = `
	<div class="bpm-gigante"><b id="mb">${c.bpm}</b><div class="peq">BPM</div></div>
	<div class="linha-bpm"><button class="redondo" data-d="-5">−5</button><button class="redondo" data-d="-1">−</button><button class="redondo" data-d="1">+</button><button class="redondo" data-d="5">+5</button></div>
	<input type="range" id="mr" min="30" max="300" value="${c.bpm}">
	<div class="pulsos" id="pulsos"></div>
	<div class="form">
		<label>Compasso <select id="mc"><option>2</option><option>3</option><option selected>4</option><option>5</option><option>6/8</option><option>7/8</option><option>5/8</option></select></label>
		<label>Subdivisão <select id="ms"><option value="1">nenhuma</option><option value="2">colcheia</option><option value="3">tercina</option><option value="4">semicolcheia</option></select></label>
		<label>Clique <select id="mm"><option value="normal">todo tempo</option><option value="2e4">só 2 e 4</option><option value="1">só no 1</option><option value="gap">some e volta</option></select></label>
		<label>Some: com / sem <span><input type="number" id="g1" value="2" min="1" max="16"><input type="number" id="g2" value="2" min="1" max="16"></span></label>
		<label class="largo">Treino de velocidade <span>+<input type="number" id="s1" value="0" min="0" max="20"> BPM a cada <input type="number" id="s2" value="4" min="1" max="32"> comp. até <input type="number" id="s3" value="160" min="40" max="300"></span></label>
	</div>
	<div class="botoes"><button id="tap">Tap</button><button class="principal" id="mplay">▶ Iniciar</button></div>`;
	let met = null;
	const mostrar = () => {
		$('#mb').textContent = c.bpm;
		$('#mr').value = c.bpm;
	};
	$$('[data-d]', el).forEach((b) => (b.onclick = () => {
		c.bpm = Math.max(30, Math.min(300, c.bpm + Number(b.dataset.d)));
		mostrar();
		if (met) reiniciar();
	}));
	$('#mr').oninput = (e) => {
		c.bpm = Number(e.target.value);
		mostrar();
	};
	$('#mr').onchange = () => met && reiniciar();
	const taps = [];
	$('#tap').onclick = () => {
		taps.push(performance.now());
		while (taps.length > 6) taps.shift();
		if (taps.length >= 3) {
			const difs = taps.slice(1).map((v, i) => v - taps[i]);
			c.bpm = Math.round(60000 / (difs.reduce((a, b) => a + b) / difs.length));
			mostrar();
		}
	};
	const ler = () => {
		const comp = $('#mc').value;
		c.compasso = comp.includes('/') ? comp : Number(comp);
		c.grupos = comp === '7/8' ? [2, 2, 3] : comp === '5/8' ? [3, 2] : comp === '6/8' ? [3, 3] : null;
		c.subdiv = Number($('#ms').value);
		c.modo = $('#mm').value === 'normal' && c.subdiv > 1 ? 'subdiv' : $('#mm').value;
		c.gap = [Number($('#g1').value), Number($('#g2').value)];
		const mais = Number($('#s1').value);
		c.subir = mais > 0 ? {mais, cada: Number($('#s2').value), ate: Number($('#s3').value)} : null;
		const n = typeof c.compasso === 'string' ? Number(c.compasso.split('/')[0]) : c.compasso;
		$('#pulsos').innerHTML = Array.from({length: n}, (_, i) => `<span data-i="${i}"></span>`).join('');
	};
	const iniciar = async () => {
		ler();
		await carregarCom(A.GRUPOS.click);
		met = A.metronomo(c, (info) => {
			$$('#pulsos span').forEach((s) => {
				s.classList.toggle('on', Number(s.dataset.i) === info.pulso);
				s.classList.toggle('mudo', !info.toca);
			});
			if (info.bpm !== c.bpm) {
				c.bpm = info.bpm;
				mostrar();
			}
		});
		$('#mplay').textContent = '■ Parar';
	};
	const pararM = () => {
		met?.parar();
		met = null;
		$('#mplay').textContent = '▶ Iniciar';
	};
	const reiniciar = () => {
		pararM();
		iniciar();
	};
	$$('select, input[type=number]', el).forEach((i) => (i.onchange = () => (met ? reiniciar() : ler())));
	$('#mplay').onclick = () => (met ? pararM() : iniciar());
	parar.push(() => met?.parar());
	ler();
}

function ferrGroove(el) {
	const gs = E.grooves;
	el.innerHTML = `<div class="form">
		<label>Estilo <select id="gg">${gs.map((g) => `<option value="${g.id}">${esc(g.nome)}</option>`).join('')}</select></label>
		<label>BPM <input type="number" id="gb" min="40" max="300"></label>
		<label class="largo">Acordes <input type="text" id="gp" placeholder="| Dm7 | G7 | Cmaj7 |"></label>
		<label>Baixo de exemplo <select id="gx"><option value="nenhum">nenhum (você toca)</option><option value="raiz">raiz no padrão</option><option value="walking">walking</option></select></label>
		<label>Teclado <select id="gk"><option value="">do estilo</option><option value="rhodes">Rhodes</option><option value="piano">piano</option></select></label>
	</div>
	<p class="peq">Para gravar com acompanhamento e avaliar, use fone com fio; senão a bateria entra no microfone.</p>
	<div class="botoes"><button class="principal" id="gplay">▶ Tocar</button></div>`;
	let tocando = null;
	const preencher = () => {
		const g = E.groovePorId($('#gg').value);
		$('#gb').value = g.bpm;
		$('#gp').value = g.progressao ?? '';
	};
	preencher();
	const tocar = async () => {
		const g = E.groovePorId($('#gg').value);
		const prog = $('#gp').value.trim();
		try {
			if (prog) parseProgressao(prog);
		} catch (e) {
			alert(`Acordes: ${e.message}`);
			return;
		}
		$('#gplay').textContent = 'Carregando sons…';
		await carregarCom(A.GRUPOS.groove);
		const baixo = $('#gx').value;
		const linhaWalking = baixo === 'walking' && prog ? gerarWalking({progressao: prog, semente: E.hoje()}) : null;
		tocando = A.tocarGroove({...g, teclado: $('#gk').value || g.teclado}, {bpm: Number($('#gb').value), progressao: prog || null, baixo, linhaWalking});
		$('#gplay').textContent = '■ Parar';
	};
	const pararG = () => {
		tocando?.parar();
		tocando = null;
		$('#gplay').textContent = '▶ Tocar';
	};
	$('#gg').onchange = () => {
		preencher();
		if (tocando) {
			pararG();
			tocar();
		}
	};
	$$('#gb, #gp, #gx, #gk', el).forEach((i) => (i.onchange = () => tocando && (pararG(), tocar())));
	$('#gplay').onclick = () => (tocando ? pararG() : tocar());
	parar.push(() => tocando?.parar());
}

// Escuta o microfone e chama aoMidi(midi) ~12 vezes por segundo.
async function escutar(aoMidi) {
	const stream = await A.abrirMicrofone();
	const ctx = A.audio();
	const src = ctx.createMediaStreamSource(stream);
	const an = ctx.createAnalyser();
	an.fftSize = 8192;
	src.connect(an);
	const buf = new Float32Array(an.fftSize);
	const id = setInterval(() => {
		an.getFloatTimeDomainData(buf);
		aoMidi(alturaAoVivo(buf, ctx.sampleRate));
	}, 70);
	P.microfone(true);
	const fim = () => {
		clearInterval(id);
		src.disconnect();
		A.fecharMicrofone(stream);
		P.microfone(false);
	};
	parar.push(fim);
	return fim;
}

function ferrAfinador(el) {
	const afin = AFINACOES[E.estado.config.afinacao];
	el.innerHTML = `<div class="afinador"><div class="nota-af" id="an">–</div><div class="cents" id="ac">toque uma corda solta</div>
	<div class="medidor"><div class="ponteiro" id="ap"></div></div></div>
	<div class="botoes">${afin.map((c) => `<button data-ref="${CORDAS[c]}">${c}</button>`).join('')}</div>
	<p class="peq centro">Os botões tocam a nota de referência num baixo de verdade.</p>
	<div class="botoes"><button class="principal" id="aon">🎙 Ligar afinador</button></div>`;
	$$('[data-ref]', el).forEach((b) => (b.onclick = async () => {
		await carregarCom(['baixo']);
		A.notaBaixo(Number(b.dataset.ref), A.agora() + 0.05, 2.2, {acento: true});
	}));
	$('#aon').onclick = async () => {
		let suave = null;
		try {
			await escutar((m) => {
				if (m == null) return;
				suave = suave == null || Math.abs(m - suave) > 0.7 ? m : suave * 0.6 + m * 0.4;
				const alvo = Math.round(suave);
				const cents = (suave - alvo) * 100;
				$('#an').textContent = nomeMidi(alvo);
				$('#ac').textContent = `${cents > 0 ? '+' : ''}${cents.toFixed(0)} cents · ${(440 * Math.pow(2, (suave - 69) / 12)).toFixed(1)} Hz`;
				$('#ap').style.left = `${50 + Math.max(-50, Math.min(50, cents))}%`;
				$('#ap').classList.toggle('certo', Math.abs(cents) < 4);
			});
			$('#aon').remove();
		} catch {
			$('#ac').textContent = 'Microfone negado.';
		}
	};
}

// Jogo do braço: a nota aparece, você toca. 60 segundos. Nível 2 inclui sustenidos e bemóis e
// pode exigir uma corda específica.
// Leitura relâmpago: a nota aparece na pauta (clave de fá), o aluno toca, o microfone confere.
// Mede o tempo de leitura de cada nota; as lentas e as erradas voltam mais.
function ferrLeitura(el) {
	const L = Lt.estadoLeitura();
	let nivel = 1, modo = 'relampago';
	try {
		nivel = Number(localStorage.getItem('radix-nivel-leitura')) || 1;
		modo = localStorage.getItem('radix-modo-leitura') === 'corrida' ? 'corrida' : 'relampago';
	} catch {}
	const desenhar = () => {
		const n = Lt.NIVEIS.find((x) => x.id === nivel);
		const corrida = modo === 'corrida';
		el.innerHTML = `<div class="modos-leitura"><button data-m="relampago" class="${corrida ? '' : 'ativo'}">Relâmpago · 60 s</button><button data-m="corrida" class="${corrida ? 'ativo' : ''}">Corrida · sem fim</button></div>
		<div class="niveis-leitura">${Lt.NIVEIS.map((x) => `<button data-n="${x.id}" class="${x.id === nivel ? 'ativo' : ''}"><b>${x.id}</b><small>${esc(x.nome)}</small>${(corrida ? L.recordesCorrida?.[x.id] : L.recordes[x.id]) ? `<i>${corrida ? `${L.recordesCorrida[x.id]} c.` : `${L.recordes[x.id]}/min`}</i>` : ''}</button>`).join('')}</div>
		<p class="sub" style="margin-top:8px">${esc(n.desc)}.${corrida ? ' Dois compassos à vista: toque na ordem, sem parar, de olho no próximo. 3 erros e acaba.' : ''}</p>
		<div class="cartao palco-leitura"><div id="tom-rodada" class="peq"></div><div id="pauta-alvo">${notaSolta(52, {}).svg}</div>
			<div class="placar-leitura"><span class="cronometro" id="tempo">60</span><span id="retorno" class="retorno"></span><span class="cronometro" id="pontos">0</span></div></div>
		<div class="botoes"><button class="principal grande" id="jogar">${corrida ? '▶ Ler sem parar' : '▶ Ler (60 s)'}</button></div>
		<label class="mini-chave"><input type="checkbox" id="qq-oitava"> aceitar qualquer oitava (se o microfone confundir o grave)</label>
		<p class="peq">Notação de baixo: soa uma oitava abaixo do escrito. A corda E solta é o Mi na 1ª linha suplementar de baixo. O app só aceita a nota na oitava escrita: é aí que mora a leitura de verdade (posição no braço).</p>
		<h2>Mapa da sua leitura</h2>
		<div class="tab-caixa mapa-caixa">${Lt.mapaSvg(nivel, nivel === 4 ? 1 : 0)}</div>
		<p class="peq"><span class="cor-rapida">●</span> até 1,2 s <span class="cor-media">●</span> até 2 s <span class="cor-lenta">●</span> mais lenta <span class="cor-erro">●</span> errou <span class="cor-nada">●</span> não vista. As lentas e erradas aparecem mais vezes.</p>`;
		$$('.niveis-leitura button').forEach((b) => (b.onclick = () => {
			nivel = Number(b.dataset.n);
			try {
				localStorage.setItem('radix-nivel-leitura', nivel);
			} catch {}
			desenhar();
		}));
		$$('.modos-leitura button').forEach((b) => (b.onclick = () => {
			modo = b.dataset.m;
			try {
				localStorage.setItem('radix-modo-leitura', modo);
			} catch {}
			desenhar();
		}));
		$('#jogar').onclick = corrida ? jogarCorrida : jogar;
	};
	// Leitura corrida: pauta sem fim, dois compassos à vista (o de agora e o próximo). Toca na ordem,
	// sem relógio; mede o tempo de cada compasso. 3 erros e acaba.
	const jogarCorrida = async () => {
		await carregarCom(A.GRUPOS.ui);
		const arm = nivel === 4 ? Lt.armaduraSorteada() : 0;
		const qqOitava = $('#qq-oitava').checked;
		$('#tom-rodada').textContent = nivel === 4 ? `Armadura: ${Lt.nomeTom(arm)}` : '';
		const pc = (m) => ((m % 12) + 12) % 12;
		let ultimaSorteada = null;
		const compasso = () => [0, 1, 2, 3].map(() => (ultimaSorteada = Lt.sortear(nivel, arm, ultimaSorteada)));
		let cur = compasso(), prox = compasso(), i = 0, erros = 0, inicioC = 0, inicioN = 0, ativo = true;
		const tempos = [];
		let ultimo = null, estavel = 0, errouEsta = false, anterior = null;
		const pintar = () => {
			const ev = [...cur, ...prox].map((a, k) => ({t: k, d: 1, midi: Lt.somAlvo(a)}));
			$('#pauta-alvo').innerHTML = `<div class="pauta-corrida">${renderPartitura(ev, {tempos: 4, largura: 380, arm}).svg}</div>`;
			marcar();
		};
		const marcar = () => $$('#pauta-alvo .pt-cabeca').forEach((el, k) => (el.classList.toggle('agora', k === i), el.classList.toggle('lida', k < i)));
		$('.palco-leitura').insertAdjacentHTML('beforeend', '<div class="tempos-corrida" id="barras-corrida"></div>');
		const barras = () => ($('#barras-corrida').innerHTML = `${tempos.slice(-24).map((ms) => `<i class="${ms > 4 * 1500 ? 'lento' : ''}" style="height:${Math.min(100, (ms / 8000) * 100)}%"></i>`).join('')}`);
		const acabar = () => {
			if (!ativo) return;
			ativo = false;
			fim?.();
			const r = Lt.fimCorrida(nivel, {compassos: tempos.length, erros, ms: tempos});
			const ev = J.aposLeitura(nivel, tempos.length * 4, r.recorde);
			desenhar();
			const med = r.msMedio;
			$('#pauta-alvo').innerHTML = `<div class="fim-leitura"><b>${tempos.length}</b><span>compassos lidos</span>
				<div class="medidas"><div><span>Por compasso</span><b>${med ? (med / 1000).toFixed(1).replace('.', ',') : '–'} s</b></div><div><span>Leitura em</span><b>${r.bpm ?? '–'} BPM</b></div><div><span>Recorde</span><b>${Lt.estadoLeitura().recordesCorrida?.[nivel] ?? 0}</b></div></div>
				${tempos.length ? `<div class="tempos-corrida">${tempos.slice(-24).map((ms) => `<i class="${ms > 4 * 1500 ? 'lento' : ''}" style="height:${Math.min(100, (ms / 8000) * 100)}%"></i>`).join('')}</div>` : ''}
				<p class="peq">"Leitura em" é o andamento de semínimas em que você lê hoje sem parar (4 notas por compasso). ${r.bpm ? `Para ler um drill sem travar, comece a uns 70% disso: ${Math.min(120, Math.max(40, Math.round((r.bpm * 0.7) / 4) * 4))} BPM.` : ''}</p></div>`;
			comemorar(ev, r.recorde);
		};
		let fim;
		try {
			fim = await escutar((m) => {
				if (m == null || !ativo) return;
				const r = Math.round(m);
				estavel = r === ultimo ? estavel + 1 : 0;
				ultimo = r;
				const alvo = cur[i];
				const som = Lt.somAlvo(alvo);
				const certo = qqOitava ? pc(r) === pc(som) : r === som;
				const agora = performance.now();
				if (estavel >= 2 && certo) {
					Lt.registrar(alvo, agora - inicioN, true);
					anterior = som;
					estavel = -2;
					errouEsta = false;
					inicioN = agora;
					i++;
					if (i === 4) {
						tempos.push(agora - inicioC);
						inicioC = agora;
						cur = prox;
						prox = compasso();
						i = 0;
						$('#pontos').textContent = tempos.length;
						barras();
						pintar();
						A.somUI('xp');
					} else marcar();
					return;
				}
				if (estavel >= 3 && agora - inicioN > 400 && !certo && (anterior == null || pc(r) !== pc(anterior)) && pc(r) !== pc(som) && !errouEsta) {
					errouEsta = true;
					erros++;
					Lt.registrar(alvo, 0, false);
					$('#tempo').textContent = `${3 - erros}♥`;
					A.somUI('erro');
					if (erros >= 3) acabar();
				}
			});
		} catch {
			$('#retorno').textContent = 'Microfone negado.';
			return;
		}
		$$('.niveis-leitura button, .modos-leitura button').forEach((b) => (b.disabled = true));
		$('#jogar').textContent = '■ Parar';
		$('#jogar').onclick = acabar;
		$('#tempo').textContent = '3♥';
		$('#pontos').textContent = '0';
		inicioC = inicioN = performance.now();
		pintar();
		const teto = setTimeout(acabar, 10 * 60 * 1000);
		parar.push(() => (clearTimeout(teto), (ativo = false)));
	};

	const jogar = async () => {
		await carregarCom(A.GRUPOS.ui);
		const arm = nivel === 4 ? Lt.armaduraSorteada() : 0;
		const qqOitava = $('#qq-oitava').checked;
		$('#tom-rodada').textContent = nivel === 4 ? `Armadura: ${Lt.nomeTom(arm)}` : '';
		let alvo = null, mostradoEm = 0, certas = 0, erros = 0, somaMs = 0;
		let ultimo = null, estavel = 0, errouEsta = false, avisouOitava = false, anterior = null;
		const pc = (m) => ((m % 12) + 12) % 12;
		let ativo = true;
		const mostrar = () => {
			if (!ativo) return;
			alvo = Lt.sortear(nivel, arm, alvo);
			errouEsta = avisouOitava = false;
			$('#pauta-alvo').innerHTML = notaSolta(Lt.midiEscrito(alvo), {arm, forcar: alvo}).svg;
			$('#retorno').textContent = '';
			$('#retorno').className = 'retorno';
			mostradoEm = performance.now();
		};
		let fim;
		try {
			fim = await escutar((m) => {
				if (m == null || !alvo) return;
				const r = Math.round(m);
				estavel = r === ultimo ? estavel + 1 : 0;
				ultimo = r;
				const dt = performance.now() - mostradoEm;
				const som = Lt.somAlvo(alvo);
				const certo = qqOitava ? pc(r) === pc(som) : r === som;
				if (estavel >= 2 && certo) {
					certas++;
					somaMs += dt;
					Lt.registrar(alvo, dt, true);
					$('#pontos').textContent = certas;
					$('#retorno').textContent = `${(dt / 1000).toFixed(1)} s`;
					$('#retorno').className = `retorno ${dt <= 1200 ? 'rapida' : dt <= 2000 ? 'media' : 'lenta'}`;
					$('#pauta-alvo .pt-alvo')?.classList.add('acertou');
					A.somUI('xp');
					anterior = som;
					estavel = -3;
					alvo = null;
					setTimeout(mostrar, 280);
					return;
				}
				// a nota anterior ainda soando não conta como erro; só depois de 0,4 s e estável
				if (estavel >= 3 && dt > 400 && !certo && (anterior == null || pc(r) !== pc(anterior))) {
					if (pc(r) === pc(som)) {
						if (!avisouOitava) $('#retorno').textContent = r < som ? 'oitava abaixo: suba' : 'oitava acima: desça';
						avisouOitava = true;
					} else if (!errouEsta) {
						errouEsta = true;
						erros++;
						Lt.registrar(alvo, 0, false);
						$('#retorno').textContent = `tocou ${nomeMidi(r + 12).replace(/\d+$/, '')}`;
						$('#retorno').className = 'retorno erro';
						A.somUI('erro');
					}
				}
			});
		} catch {
			$('#retorno').textContent = 'Microfone negado.';
			return;
		}
		$('#jogar').disabled = true;
		$$('.niveis-leitura button').forEach((b) => (b.disabled = true));
		mostrar();
		const t0 = performance.now();
		const rel = setInterval(() => {
			const resta = Math.max(0, 60 - (performance.now() - t0) / 1000);
			$('#tempo').textContent = Math.ceil(resta);
			if (resta > 0) return;
			clearInterval(rel);
			fim();
			ativo = false;
			alvo = null;
			const msMedio = certas ? somaMs / certas : 0;
			const r = Lt.fimRodada(nivel, {certas, erros, msMedio});
			const ev = J.aposLeitura(nivel, certas, r.recorde);
			const lentas = Lt.maisLentas(nivel, arm);
			desenhar();
			$('#pauta-alvo').innerHTML = `<div class="fim-leitura"><b>${certas}</b><span>notas por minuto</span>
				<div class="medidas"><div><span>Leitura média</span><b>${certas ? (msMedio / 1000).toFixed(2).replace('.', ',') : '–'} s</b></div><div><span>Erros</span><b>${erros}</b></div><div><span>Recorde</span><b>${Lt.estadoLeitura().recordes[nivel] ?? 0}</b></div></div>
				${lentas.length ? `<p class="peq">Mais lentas: ${lentas.map((x) => `${Lt.nomeNota(x.a)} (${(x.h.ms / 1000).toFixed(1).replace('.', ',')} s${x.h.erros >= 1 ? ', errou' : ''})`).join(' · ')}. Elas voltam mais na próxima rodada.</p>` : ''}</div>`;
			comemorar(ev, r.recorde);
		}, 200);
		parar.push(() => (clearInterval(rel), (ativo = false)));
	};
	desenhar();
}

function ferrBraco(el) {
	const j = J.estadoJogo();
	const afin = AFINACOES[E.estado.config.afinacao];
	el.innerHTML = `<div class="form">
		<label>Notas <select id="bn"><option value="nat">naturais</option><option value="todas">todas (com ♯/♭)</option></select></label>
		<label>Corda <select id="bc"><option value="">qualquer</option>${afin.map((c) => `<option>${c}</option>`).join('')}</select></label>
	</div>
	<div class="cartao"><div class="alvo-braco" id="alvo"><b>?</b><div class="sub" id="dica">Recorde: ${j.recordes.braco ?? 0} notas/min</div></div>
	<div class="topo"><span class="cronometro" id="tempo">60</span><span class="cronometro" id="pontos">0 notas</span></div></div>
	<div class="botoes"><button class="principal grande" id="jogar">▶ Jogar (60 s)</button></div>
	<p class="peq">Toque a nota em qualquer oitava (ou na corda pedida, casas 0 a 12). O microfone confirma quando a nota estabiliza.</p>`;
	$('#jogar').onclick = async () => {
		await carregarCom(A.GRUPOS.ui);
		const naturais = [0, 2, 4, 5, 7, 9, 11];
		const pool = $('#bn').value === 'nat' ? naturais : [...Array(12).keys()];
		const corda = $('#bc').value;
		let alvo = -1, pontos = 0, estavel = 0, ultimo = null, mostradoEm = 0;
		const sortear = () => {
			let n;
			do n = pool[Math.floor(Math.random() * pool.length)]; while (n === alvo);
			alvo = n;
			mostradoEm = performance.now();
			$('#alvo').classList.remove('acertou');
			$('#alvo').innerHTML = `<b>${nomePc(alvo)}</b><div class="sub">${corda ? `na corda ${corda}` : 'em qualquer corda'}</div>`;
		};
		let fim;
		try {
			fim = await escutar((m) => {
				if (m == null) return;
				const r = Math.round(m);
				estavel = r === ultimo ? estavel + 1 : 0;
				ultimo = r;
				const naCorda = !corda || (r >= CORDAS[corda] && r <= CORDAS[corda] + 12);
				if (estavel >= 2 && ((r % 12) + 12) % 12 === alvo && naCorda) {
					pontos++;
					// com a corda pedida, a casa é certa: entra na camada "busca" do braço pessoal
					if (corda) Br.registrarBusca(corda, r - CORDAS[corda], performance.now() - mostradoEm);
					$('#pontos').textContent = `${pontos} notas`;
					$('#alvo').classList.add('acertou');
					A.somUI('xp');
					estavel = -3;
					setTimeout(sortear, 250);
				}
			});
		} catch {
			$('#dica').textContent = 'Microfone negado.';
			return;
		}
		$('#jogar').disabled = true;
		sortear();
		const t0 = performance.now();
		const rel = setInterval(() => {
			const resta = Math.max(0, 60 - (performance.now() - t0) / 1000);
			$('#tempo').textContent = Math.ceil(resta);
			if (resta <= 0) {
				clearInterval(rel);
				fim();
				$('#jogar').disabled = false;
				const ev = J.aposBraco(pontos);
				E.salvar();
				$('#alvo').innerHTML = `<b>${pontos}</b><div class="sub">notas por minuto · recorde ${J.estadoJogo().recordes.braco}</div>`;
				comemorar(ev, pontos > 0 && ev.some((e) => e.tipo === 'recorde'));
			}
		}, 200);
		parar.push(() => clearInterval(rel));
	};
}

// Estudo de música: arquivo do próprio celular, nada sai do aparelho.
function ferrMusica(el) {
	el.innerHTML = `<label class="botao botao-arquivo principal grande">Escolher música do celular<input type="file" id="arq" accept="audio/*"></label>
	<div id="player" hidden>
		<div class="cartao" style="margin-top:14px"><b id="nome-m"></b>
		<input type="range" id="pos" min="0" max="1000" value="0">
		<div class="topo"><span class="num" id="t-atual">0:00</span><span class="num peq" id="t-loop">sem loop</span><span class="num" id="t-total">0:00</span></div></div>
		<div class="bpm-gigante"><b id="vel">100%</b><div class="peq">velocidade (o tom não muda)</div></div>
		<input type="range" id="rv" min="40" max="100" step="5" value="100">
		<div class="botoes"><button id="tras">−5 s</button><button class="principal" id="play">▶</button><button id="frente">+5 s</button></div>
		<div class="botoes"><button id="ma">Marcar A</button><button id="mb">Marcar B</button><button id="limpa">Sem loop</button></div>
		<p class="peq">Dica: loop de 2 a 4 compassos a 60-70%, toque junto até sair igual, depois suba a velocidade.</p>
	</div>`;
	const audio = new Audio();
	audio.preservesPitch = true;
	audio.mozPreservesPitch = true;
	audio.webkitPreservesPitch = true;
	let a = null, b = null, raf;
	const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
	$('#arq').onchange = (e) => {
		const f = e.target.files[0];
		if (!f) return;
		audio.src = URL.createObjectURL(f);
		$('#nome-m').textContent = f.name;
		$('#player').hidden = false;
	};
	audio.onloadedmetadata = () => ($('#t-total').textContent = mmss(audio.duration));
	const passo = () => {
		if (b != null && a != null && audio.currentTime >= b) audio.currentTime = a;
		$('#t-atual').textContent = mmss(audio.currentTime);
		if (audio.duration) $('#pos').value = (1000 * audio.currentTime) / audio.duration;
		raf = requestAnimationFrame(passo);
	};
	raf = requestAnimationFrame(passo);
	$('#pos').oninput = (e) => audio.duration && (audio.currentTime = (e.target.value / 1000) * audio.duration);
	$('#rv').oninput = (e) => {
		audio.playbackRate = e.target.value / 100;
		$('#vel').textContent = `${e.target.value}%`;
	};
	$('#play').onclick = () => (audio.paused ? audio.play() : audio.pause());
	audio.onplay = () => ($('#play').textContent = '❚❚');
	audio.onpause = () => ($('#play').textContent = '▶');
	$('#tras').onclick = () => (audio.currentTime = Math.max(0, audio.currentTime - 5));
	$('#frente').onclick = () => (audio.currentTime += 5);
	const mostraLoop = () => ($('#t-loop').textContent = a != null && b != null ? `loop ${mmss(a)}–${mmss(b)}` : a != null ? `A ${mmss(a)}` : 'sem loop');
	$('#ma').onclick = () => {
		a = audio.currentTime;
		if (b != null && b <= a) b = null;
		mostraLoop();
	};
	$('#mb').onclick = () => {
		if (a == null) a = 0;
		b = audio.currentTime > a ? audio.currentTime : null;
		mostraLoop();
		if (b != null) audio.currentTime = a;
	};
	$('#limpa').onclick = () => {
		a = b = null;
		mostraLoop();
	};
	parar.push(() => {
		cancelAnimationFrame(raf);
		audio.pause();
	});
}

function ferrLivre(el) {
	el.innerHTML = `<div class="form">
		<label>BPM <input type="number" id="lb" value="90" min="40" max="300"></label>
		<label>Compassos <input type="number" id="lc" value="8" min="2" max="64"></label>
		<label>Grade <select id="lg"><option value="1">semínima</option><option value="0.5" selected>colcheia</option><option value="0.3333333">tercina</option><option value="0.25">semicolcheia</option></select></label>
		<label>Clique <select id="lk"><option value="normal">todo tempo</option><option value="2e4">só 2 e 4</option><option value="1">só no 1</option></select></label>
		<label class="largo">Escala (opcional) <span><select id="lt"><option value="">–</option>${NOMES.map((n) => `<option>${n}</option>`).join('')}</select>
		<select id="le">${Object.keys(ESCALAS).map((n) => `<option>${n}</option>`).join('')}</select></span></label>
	</div>
	<div class="estudio"><span></span><button class="gravar" id="gravar"><span id="rotulo-gravar">GRAVAR</span></button><span></span></div>
	<div class="nivel-mic"><div id="nivel"></div></div>
	<p class="status-take" id="status"></p><div id="resultado"></div>`;
	$('#gravar').onclick = async () => {
		await carregarCom(A.GRUPOS.click);
		const bpm = Number($('#lb').value);
		const comp = Number($('#lc').value);
		const tom = $('#lt').value;
		const d = {id: 'livre', titulo: 'Livre', click: $('#lk').value, voltas: 1, modo: tom ? 'conjunto' : 'grade', grade: Number($('#lg').value),
			conjunto: tom ? {tom, escala: $('#le').value} : null, criterios: {notas: 90}, bpm: {inicio: bpm, meta: bpm, passo: 0}, modulo: {titulo: ''}};
		const eventos = [{t: 0, d: comp * 4, pausa: true}];
		const st = $('#status');
		let stream;
		try {
			stream = await A.abrirMicrofone();
		} catch {
			st.textContent = 'Microfone negado.';
			return;
		}
		parar.push(() => A.fecharMicrofone(stream));
		const pm = medidorMic(stream);
		const rec = A.gravar(stream);
		await espera(150);
		const ag = agendarCliques(d, bpm, 4, comp * 4);
		mostrarContagem(ag.contagem);
		$('#gravar').classList.add('ao-vivo');
		const tick = setInterval(() => ($('#rotulo-gravar').textContent = A.agora() < ag.inicio ? '…' : `${Math.max(0, Math.ceil(ag.fim - A.agora()))}s`), 200);
		await espera((ag.fim - A.agora() + 0.5) * 1000);
		clearInterval(tick);
		const take = await rec.parar();
		A.fecharMicrofone(stream);
		pm();
		$('#gravar').classList.remove('ao-vivo');
		$('#rotulo-gravar').textContent = 'GRAVAR';
		if (!take) return;
		st.textContent = 'Analisando…';
		await espera(30);
		const ctx = A.audio();
		const palpite = E.latencia() ?? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + 0.02;
		const refinada = refinarLatencia(take.dados, take.sr, take.inicioCtx, ag.cliques, palpite);
		const lat = refinada ?? palpite;
		const res = analisarTake(d, eventos, 4, bpm, take, ag, lat, refinada != null || E.latencia() != null);
		const takeId = `${Date.now()}`;
		E.guardarTake({id: takeId, drill: 'livre', bpm, sr: take.sr, dados: take.dados, data: E.hoje()});
		st.textContent = '';
		mostrarResultado({res, msg: `Gravação livre a ${bpm} BPM.`, takeId, eventos: [], lat, refinada, confiavel: refinada != null || E.latencia() != null}, d, {});
	};
}

function ferrCalibrar(el) {
	const s = E.saida();
	const l = E.latencia();
	const pelaVoz = s === 'fone' || s === 'usb'; // o microfone não ouve o clique: só tocando junto
	el.innerHTML = `<div class="linha-saida">${chipSaida()}<span class="peq">cada saída guarda a sua latência</span></div>
	<div class="info">${l != null ? `${E.SAIDAS[s].curto}: <b>${Math.round(l * 1000)} ms</b>, calibrado em ${E.estado.config.latenciaData ?? '–'}.` : `${E.SAIDAS[s].curto}: ainda não calibrado.`}</div>
	<div class="cartao"><h3>Tocando junto</h3><p class="sub">Vale para qualquer saída, inclusive Bluetooth, fone no amp e USB. O app toca 4 cliques de contagem e mais 16; você toca uma nota (A solta) junto com cada um dos 16, como num take. A diferença entre o clique e a sua nota, como chega ao microfone, é a latência que você sente.</p>
		<div class="botoes"><button class="principal grande" id="cal-junto">🎸 Calibrar tocando junto</button></div></div>
	${pelaVoz ? '' : `<div class="cartao"><h3>Pelo clique</h3><p class="sub">Só alto-falante (do celular ou do amp por Bluetooth): o microfone ouve o próprio clique. Silêncio por 6 s, volume em ~70%.</p>
		<div class="botoes"><button id="cal">Calibrar pelo clique</button></div></div>`}
	<p class="status-take" id="cst"></p>
	<p class="peq">Nos takes com alto-falante o app também acha o clique dentro da gravação e se ajusta sozinho. Bluetooth varia de um aparelho para outro: calibre de novo se trocar de caixa, fone ou amp.</p>`;
	ligarChipSaida(() => ferrCalibrar(el));
	const st = $('#cst');
	const abrir = async () => {
		await carregarCom(A.GRUPOS.click);
		try {
			return await A.abrirMicrofone();
		} catch {
			st.textContent = 'Microfone negado.';
			return null;
		}
	};
	const salvar = (lat, txt) => {
		E.estado.config.saidaConfirmada = E.hoje();
		E.guardarLatencia(lat);
		ferrCalibrar(el);
		$('#cst').textContent = txt;
		A.somUI('aprovado');
	};
	$$('#cal').forEach((b) => (b.onclick = async () => {
		const stream = await abrir();
		if (!stream) return;
		const rec = A.gravar(stream);
		await espera(300);
		const t0 = A.agora() + 0.3;
		const cliques = Array.from({length: 10}, (_, i) => t0 + i * 0.6);
		const vol = A.volumes.click;
		A.volumes.click = 1.2;
		cliques.forEach((t) => A.click(t, 1));
		st.textContent = 'Ouvindo…';
		await espera((cliques.at(-1) - A.agora() + 0.8) * 1000);
		A.volumes.click = vol;
		const take = await rec.parar();
		A.fecharMicrofone(stream);
		const r = take && medirLatencia(take.dados, take.sr, take.inicioCtx, cliques);
		if (!r || r.espalhamento > 6) {
			st.textContent = r ? `Medição instável (±${r.espalhamento.toFixed(1)} ms). Aumente o volume e repita, ou calibre tocando junto.` : 'Não ouvi os cliques. Aumente o volume ou calibre tocando junto.';
			return;
		}
		salvar(r.latencia, `Latência: ${(r.latencia * 1000).toFixed(0)} ms (±${r.espalhamento.toFixed(1)} ms, ${r.n} cliques). Salvo para ${E.SAIDAS[s].curto}.`);
	}));
	$('#cal-junto').onclick = async () => {
		const stream = await abrir();
		if (!stream) return;
		P.microfone(true);
		const rec = A.gravar(stream);
		await espera(300);
		const bpm = 80, sb = 60 / bpm;
		const t0 = A.agora() + 0.4;
		const conta = Array.from({length: 4}, (_, i) => t0 + i * sb);
		const cliques = Array.from({length: 16}, (_, i) => t0 + (4 + i) * sb);
		conta.forEach((t, i) => A.click(t, i ? 0.6 : 1));
		cliques.forEach((t, i) => A.click(t, i % 4 ? 0.6 : 1));
		mostrarContagem(conta.map((t, i) => ({t, n: i + 1})));
		st.textContent = 'Toque uma nota junto com cada clique…';
		await espera((cliques.at(-1) - A.agora() + 0.9) * 1000);
		const take = await rec.parar();
		A.fecharMicrofone(stream);
		P.microfone(false);
		if (!take) return;
		// a nota do aluno: primeiro ataque entre 80 ms antes e 500 ms depois de cada clique
		const ats = detectarAtaques(take.dados, take.sr).ataques.map((a) => a.t + take.inicioCtx);
		const difs = cliques.map((c) => ats.find((t) => t > c - 0.08 && t < c + 0.5)).map((t, i) => (t == null ? null : t - cliques[i])).filter((v) => v != null);
		if (difs.length < 10) {
			st.textContent = `Só ouvi ${difs.length} das 16 notas. Aproxime o celular do amp (ou confira a entrada USB) e repita.`;
			return;
		}
		const ord = [...difs].sort((a, b) => a - b);
		const med = ord[Math.floor(ord.length / 2)];
		const bons = difs.filter((d) => Math.abs(d - med) < 0.04);
		const dp = Math.sqrt(bons.reduce((a, d) => a + (d - med) ** 2, 0) / Math.max(1, bons.length - 1)) * 1000;
		if (bons.length < 10 || dp > 18) {
			st.textContent = `Instável (±${dp.toFixed(0)} ms entre as notas). Toque mais junto do clique, sem antecipar, e repita.`;
			return;
		}
		salvar(med, `Latência: ${Math.round(med * 1000)} ms (±${dp.toFixed(0)} ms em ${bons.length} notas). Salvo para ${E.SAIDAS[s].curto}.`);
	};
}
// ---------- Perfil ----------
function radarSvg(dados) {
	const w = 300, c = w / 2, r = 104;
	const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / dados.length;
	const pt = (i, v) => [c + Math.cos(ang(i)) * r * v, c + Math.sin(ang(i)) * r * v];
	const anel = (v) => dados.map((_, i) => pt(i, v).join(',')).join(' ');
	return `<svg viewBox="0 0 ${w} ${w}" width="100%" style="max-width:320px;display:block;margin:0 auto">
		${[0.25, 0.5, 0.75, 1].map((v) => `<polygon points="${anel(v)}" fill="none" stroke="rgba(255,255,255,.08)"/>`).join('')}
		${dados.map((_, i) => `<line x1="${c}" y1="${c}" x2="${pt(i, 1)[0]}" y2="${pt(i, 1)[1]}" stroke="rgba(255,255,255,.06)"/>`).join('')}
		<polygon points="${dados.map((d, i) => pt(i, Math.max(0.03, d.v / 100)).join(',')).join(' ')}" fill="rgba(245,184,74,.25)" stroke="#f5b84a" stroke-width="2"/>
		${dados.map((d, i) => {
			const [x, y] = pt(i, 1.2);
			return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" fill="#9097a3" font-size="11" font-family="Inter">${d.nome}</text><text x="${x}" y="${y + 13}" text-anchor="middle" fill="#f2efe8" font-size="11" font-weight="600" font-family="Space Grotesk">${d.v}</text>`;
		}).join('')}
	</svg>`;
}
function telaPerfil() {
	const c = E.estado.config;
	const j = J.estadoJogo();
	const nv = J.nivel();
	const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
	const totalMin = Math.round(Object.values(E.estado.sessoes).reduce((a, b) => a + b, 0));
	const takes = Object.values(E.estado.drills).reduce((a, p) => a + (p.tentativas ?? 0), 0);
	const semanas = 16;
	const inicio = new Date();
	inicio.setDate(inicio.getDate() - (semanas * 7 - 1) - inicio.getDay() + 6 - 6);
	const calor = [...Array(semanas * 7)].map((_, k) => {
		const d = new Date();
		d.setDate(d.getDate() - (semanas * 7 - 1) + k);
		const m = E.estado.sessoes[E.hoje(d)] ?? 0;
		const n = m <= 0 ? 0 : m < 15 ? 1 : m < 30 ? 2 : m < c.minutos ? 3 : 4;
		return `<i class="n${n}" title="${E.hoje(d)}: ${Math.round(m)} min"></i>`;
	}).join('');
	const recs = Object.entries(j.recordes).filter(([id]) => id !== 'braco' && E.drillPorId(id)).sort((a, b) => b[1].bpm - a[1].bpm).slice(0, 8);
	tela.innerHTML = `<div class="topo"><div><h1>Perfil</h1></div></div>
	<div class="cartao-nivel entra">
		<div class="anel-nivel" style="width:120px;height:120px;margin:0 auto">${anel(nv.frac, {tam: 120, esp: 9})}<b style="font-size:40px">${nv.n}</b></div>
		<div class="titulo-nivel">${esc(nv.titulo)}</div>
		<p class="sub"><span class="num">${nv.xp}</span> XP · faltam <span class="num">${nv.falta}</span> para o nível ${nv.n + 1}${nv.proxTitulo ? ` · ${esc(nv.proxTitulo[1])} no nível ${nv.proxTitulo[0]}` : ''}</p>
		<div class="escada">${J.TITULOS.map(([l, t]) => `<span class="${nv.n >= l ? 'f' : ''}">${l} ${esc(t)}</span>`).join('')}</div>
	</div>
	<div class="medidas"><div><span>Prática</span><b>${Math.floor(totalMin / 60)}h${String(totalMin % 60).padStart(2, '0')}</b></div><div><span>Takes</span><b>${takes}</b></div><div><span>Semanas firmes</span><b>${H.semanasFirmes()}◆</b></div></div>
	<a class="cartao link-relampago" href="#portfolio"><span>◆</span><div><b>Portfólio · provas da semana</b><small>O melhor take de cada semana, com áudio, os números e a sua nota de som, groove e escolhas. Dá para enviar a um professor.</small></div><span>›</span></a>
	<h2>Habilidades</h2><div class="cartao">${radarSvg(J.radar())}</div>
	<h2>Conquistas · ${Object.keys(j.conquistas).length}/${J.CONQUISTAS.length}</h2>
	<div class="medalhas">${J.CONQUISTAS.map((x) => `<div class="medalha-g ${j.conquistas[x.id] ? 'tem' : ''}" title="${esc(x.desc)}"><i>${x.icone}</i>${esc(x.nome)}</div>`).join('')}</div>
	<h2>Últimas 16 semanas</h2><div class="cartao"><div class="calor">${calor}</div></div>
	${recs.length ? `<h2>Recordes de BPM</h2><div class="cartao recordes">${recs.map(([id, r]) => `<div><span>${esc(E.drillPorId(id).titulo)}</span><b class="num">${r.bpm} BPM${r.desvio != null ? ` · ±${r.desvio.toFixed(1)} ms` : ''}</b></div>`).join('')}${j.recordes.braco ? `<div><span>Jogo do braço</span><b class="num">${j.recordes.braco} notas/min</b></div>` : ''}</div>` : ''}
	<details class="ajustes cartao" style="margin-top:24px"><summary>⚙ Rotina e ajustes</summary>
		<div class="form">
			<label>Minutos por dia <select id="cm">${[20, 30, 45, 60, 90].map((m) => `<option ${m === c.minutos ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
			<label>Horário do lembrete <input type="time" id="cl" value="${c.lembrete}"></label>
			<label class="largo">Dias <span class="dias">${dias.map((d, i) => `<label><input type="checkbox" data-dia="${i}" ${c.dias.includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</span></label>
			<label>Afinação <select id="ca"><option value="EADG" ${c.afinacao === 'EADG' ? 'selected' : ''}>4 cordas (EADG)</option><option value="BEADG" ${c.afinacao === 'BEADG' ? 'selected' : ''}>5 cordas (BEADG)</option></select></label>
			<label>Meta semanal <select id="cmeta">${[0, 900, 1400, 1800, 2400, 3200].map((v) => `<option value="${v}" ${(c.metaSemanal ?? 0) === v ? 'selected' : ''}>${v ? `${v} XP` : 'automática'}</option>`).join('')}</select></label>
			<label>Som do clique <select id="ck"><option value="claves" ${c.somClick !== 'madeira' ? 'selected' : ''}>claves</option><option value="madeira" ${c.somClick === 'madeira' ? 'selected' : ''}>woodblock</option></select></label>
		</div>
		<h2>Professor</h2>
		<p class="peq">Depois de cada take, rodada de ouvido e jogo de groove, um comentário com o número que importa e o que fazer. Com o microfone aberto ele espera: a voz não entra na gravação.</p>
		<div class="form">
			<label>Feedback <select id="pmodo">${Object.entries(P.MODOS).map(([k, v]) => `<option value="${k}" ${P.modo() === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
			<label>Voz <select id="pvoz"><option value="">automática (a melhor do aparelho)</option>${P.listaVozes().map((v) => `<option ${c.vozProfessor === v.name ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
			<label>Take cego <select id="pcego">${[['nunca', 'nunca'], ['as-vezes', 'às vezes (1 em 3, depois 1 em 2)'], ['sempre', 'sempre']].map(([k, v]) => `<option value="${k}" ${Ap.modoCego() === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
			<label>Velocidade da fala <select id="pvel">${[0.9, 1, 1.05, 1.15, 1.25].map((v) => `<option value="${v}" ${(c.velVoz ?? 1.05) === v ? 'selected' : ''}>${v === 1 ? 'normal' : `${v}×`}</option>`).join('')}</select></label>
		</div>
		<div class="botoes"><button id="ptestar">🔊 Testar o professor</button></div>
		<div class="botoes"><button class="principal" id="ics">📅 Lembrete no calendário</button></div>
		<p class="peq">Evento que repete nos dias marcados, com alarme. iPhone: abra e "Adicionar todos". Android: abra com o Google Agenda.</p>
		<h2>Backup</h2>
		<p class="peq">O progresso mora neste aparelho. Exporte de vez em quando; o arquivo também serve para o Claude analisar (pasta <code>entrada/</code>).</p>
		<div class="botoes"><button class="principal" id="exp">💾 Backup (1 toque)</button><label class="botao botao-arquivo">Importar<input type="file" id="imp" accept=".json,application/json"></label></div>
		<p class="peq">${E.estado.config.ultimoBackup ? `Último backup: ${E.estado.config.ultimoBackup}.` : 'Nenhum backup ainda.'} O app também guarda sozinho um ponto de restauração por dia (os últimos 14), para o caso de erro.</p>
		<div id="pontos"></div>
		<div class="botoes"><button id="instalar" hidden>Instalar o app</button></div>
		<p class="peq">Radix · baixo avançado. Sons: gravações reais (Karoryfer, Versilian, Project16, jRhodes); créditos em sons/CREDITOS.md.</p>
	</details>`;
	const salvarCfg = () => {
		c.minutos = Number($('#cm').value);
		c.lembrete = $('#cl').value || '19:30';
		c.dias = $$('[data-dia]').filter((x) => x.checked).map((x) => Number(x.dataset.dia));
		c.afinacao = $('#ca').value;
		c.somClick = $('#ck').value;
		c.metaSemanal = Number($('#cmeta').value) || undefined;
		c.professor = $('#pmodo').value;
		c.cego = $('#pcego').value;
		c.vozProfessor = $('#pvoz').value;
		c.velVoz = Number($('#pvel').value);
		A.preferencias.click = c.somClick;
		delete E.estado.planos[E.hoje()];
		E.salvar();
	};
	$$('details select, details input[type=time], details input[type=checkbox]').forEach((i) => (i.onchange = salvarCfg));
	$('#ptestar').onclick = () => {
		salvarCfg();
		P.testar();
	};
	// as vozes chegam depois no Chrome: completa a lista quando aparecerem
	if (!P.listaVozes().length && 'speechSynthesis' in window) setTimeout(() => {
		const sel = $('#pvoz');
		if (sel && P.listaVozes().length) sel.insertAdjacentHTML('beforeend', P.listaVozes().map((v) => `<option ${c.vozProfessor === v.name ? 'selected' : ''}>${esc(v.name)}</option>`).join(''));
	}, 800);
	$('#ics').onclick = () => baixar('lembrete-baixo.ics', E.arquivoLembrete(), 'text/calendar');
	$('#exp').onclick = async () => {
		if (await fazerBackup()) telaPerfil();
	};
	E.pontos().then((ps) => {
		const el = $('#pontos');
		if (!el || !ps.length) return;
		el.innerHTML = `<details class="cartao"><summary class="peq">Pontos de restauração (${ps.length})</summary>${ps.map((p) => `<div class="drill-linha"><span class="est">↺</span><span>${p.data}</span><button class="mini" data-ponto="${p.data}">Voltar para este dia</button></div>`).join('')}</details>`;
		$$('[data-ponto]').forEach((b) => (b.onclick = () => {
			const p = ps.find((x) => x.data === b.dataset.ponto);
			if (!p || !confirm(`Voltar o progresso para ${p.data}? O que foi feito depois disso se perde (faça um backup antes, se quiser guardar).`)) return;
			E.importar(p.txt);
			toast('↺', 'Progresso restaurado', p.data);
			telaPerfil();
		}));
	});
	$('#imp').onchange = async (e) => {
		const f = e.target.files[0];
		if (!f) return;
		try {
			E.importar(await f.text());
			toast('✔', 'Progresso importado', f.name);
			telaPerfil();
		} catch (err) {
			alert(err.message);
		}
	};
	if (instalacao) {
		$('#instalar').hidden = false;
		$('#instalar').onclick = async () => {
			instalacao.prompt();
			await instalacao.userChoice;
			instalacao = null;
			$('#instalar').hidden = true;
		};
	}
	animar();
}
// ---------- backup do progresso ----------
// aviso semanal na tela Hoje, a partir do momento em que há algo a perder
function precisaBackup() {
	const tem = Object.keys(E.estado.drills).length || E.totalEstrelasGroove() || Object.keys(E.estado.harmonia ?? {}).length;
	if (!tem) return false;
	const u = E.estado.config.ultimoBackup;
	return !u || (new Date(`${E.hoje()}T12:00`) - new Date(`${u}T12:00`)) / 864e5 >= 7;
}
// 1 toque: o menu de compartilhar do celular (Google Drive, e-mail, WhatsApp); sem ele, download
async function fazerBackup() {
	const nome = `baixo-progresso-${E.hoje()}.json`;
	const txt = E.exportar();
	const arq = new File([txt], nome, {type: 'application/json'});
	let ok = false;
	try {
		if (navigator.canShare?.({files: [arq]})) {
			await navigator.share({files: [arq], title: 'Backup do Radix', text: 'Progresso do Radix. Guarde no Google Drive (ou na pasta entrada/ do computador).'});
			ok = true;
		}
	} catch (e) {
		if (e.name === 'AbortError') return false; // o aluno cancelou
	}
	if (!ok) {
		baixar(nome, txt, 'application/json');
		ok = true;
	}
	E.estado.config.ultimoBackup = E.hoje();
	E.salvar();
	toast('💾', 'Backup feito', 'Guarde o arquivo no Drive ou em entrada/ no computador.');
	return true;
}
function baixar(nome, conteudo, tipo) {
	const url = URL.createObjectURL(new Blob([conteudo], {type: tipo}));
	const a = Object.assign(document.createElement('a'), {href: url, download: nome});
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 2000);
}

let instalacao = null;
window.addEventListener('beforeinstallprompt', (e) => {
	e.preventDefault();
	instalacao = e;
});

// ---------- início ----------
(async () => {
	try {
		await E.carregarPrograma();
	} catch (e) {
		tela.innerHTML = `<p class="erro">Não carregou o programa (${esc(e.message)}). Abra pelo endereço do app, não pelo arquivo.</p>`;
		return;
	}
	if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
	navigator.storage?.persist?.();
	A.preferencias.click = E.estado.config.somClick ?? 'claves';
	J.protegerSequencia(); // a sequência diária segue só por baixo (conquistas); o que aparece são as semanas firmes
	// o áudio só pode começar depois de um toque; os sons leves já vão sendo carregados
	document.addEventListener('pointerdown', () => A.preparar([...A.GRUPOS.click, ...A.GRUPOS.ui]).catch(() => {}), {once: true});
	A.preferencias.entrada = E.estado.config.entrada ?? '';
	Hm.usarGrooves(E.grooves);
	Pm.instalar({tela, esc, comemorar, carregarYT, aoSair: (f) => parar.push(f)});
	Bd.instalar({tela, esc, confirmarSaida, aoSair: (f) => parar.push(f)});
	Sm.instalar({tela, esc, confirmarSaida, toast, aoSair: (f) => parar.push(f)});
	Pc.instalar({tela, esc, toast});
	Ld.instalar({tela, esc, toast});
	G.instalar({tela, esc, anel, animar, comemorar, toast, modal, limpar, seguirTreino, medidorMic, mostrarContagem, chipSaida, ligarChipSaida, confirmarSaida, aoSair: (f) => parar.push(f)});
	E.pontoDoDia(); // ponto de restauração do dia
	ir();
})();
