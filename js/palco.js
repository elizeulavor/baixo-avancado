// Radix 3, fase 4: palco e pessoas. Treino com consequência real e alguém que vê.
//   Palco    : um evento de verdade (data, setlist, prontidão por música), retrospectiva e a frase de identidade
//   Cartão   : a semana numa imagem, para mandar a um parceiro ou professor (Web Share)
//   Âncora   : o mesmo drill gravado na semana 1 e na 12 da temporada, para ouvir o antes e o depois
//   Platô    : mediana de 4 semanas contra as 4 anteriores; parado, o app troca o estímulo
//   Novidade : uma restrição criativa por temporada
import * as E from './estado.js';
import * as H from './habito.js';
import * as C from './curso.js';

let U = null;
export const instalar = (h) => (U = h);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const st = () => (E.estado.palco ??= {eventos: [], identidade: '', ancoras: {}});
const med = (xs) => {
	const v = xs.filter((x) => x != null).sort((a, b) => a - b);
	if (!v.length) return null;
	const m = Math.floor(v.length / 2);
	return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const f1 = (v) => (v == null ? '–' : (Math.round(v * 10) / 10).toString().replace('.', ','));

// ---------- evento ----------
export const eventoAtivo = () => st().eventos.find((e) => !e.retro) ?? null;
export function prontidao(ev) {
	if (!ev?.setlist?.length) return 0;
	return ev.setlist.reduce((s, m) => s + (m.pronta ?? 0), 0) / (ev.setlist.length * 5);
}
export const diasAte = (ev) => H.diasEntre(E.hoje(), ev.data);

// ---------- platô ----------
// desvio de tempo por semana (8 semanas): mediana das 4 últimas contra as 4 anteriores
export function plato() {
	const c = H.curvaTempo(8);
	const ant = med(c.slice(0, 4)), rec = med(c.slice(4));
	const nAnt = c.slice(0, 4).filter((x) => x != null).length, nRec = c.slice(4).filter((x) => x != null).length;
	if (nAnt < 3 || nRec < 3 || ant == null || rec == null) return {dados: false, ant, rec};
	const ganho = (ant - rec) / ant; // desvio menor = melhor
	return {dados: true, ant, rec, ganho, parado: ganho < 0.05};
}
export const TROCAS = [
	['Rodízio de 15 min no lugar do bloco', '#rodizio'],
	['Banda viva: dropout, para o relógio interno', '#banda/bateria'],
	['Cifra cega no walking', '#banda/cifra'],
	['Laboratório de som com outra técnica', '#som'],
];

// ---------- restrição criativa da temporada ----------
export const RESTRICOES = [
	'Uma corda só: todas as linhas da semana numa corda.',
	'Sem a casa 5: refaça as posições sem ela.',
	'Só polegar em um drill por dia.',
	'Metade das notas: cada levada com a metade das notas, o mesmo bolso.',
	'Só tercinas nos fills.',
	'Tudo uma oitava acima, na região aguda do braço.',
	'Nada de corda solta.',
	'Um take por dia com os olhos fechados.',
];
export const restricao = () => {
	const t = C.temporada();
	return t ? RESTRICOES[(t.n - 1) % RESTRICOES.length] : null;
};

// ---------- âncora ----------
// o drill da âncora é fixado na semana 1 (o principal da trilha A) e regravado na semana 12
export function ancora() {
	const t = C.temporada();
	if (!t) return null;
	const a = (st().ancoras[t.n] ??= {drill: (E.moduloAtivo('A') ?? E.programa.modulos[0]).drills.find((d) => !d.aquecimento)?.id, inicio: t.inicio});
	const fimS1 = H.somaDias(t.inicio, 6), iniS12 = H.somaDias(t.inicio, 77);
	const hist = E.estado.drills[a.drill]?.historico ?? [];
	const s1 = hist.filter((h) => h.data >= t.inicio && h.data <= fimS1).at(-1) ?? null;
	const s12 = hist.filter((h) => h.data >= iniS12).at(-1) ?? null;
	return {...a, semana: t.semana, s1, s12, pendente: (t.semana === 1 && !s1) || (t.semana === 12 && !s12)};
}

// ---------- cartão da semana (imagem) ----------
export function numerosSemana() {
	const seg = H.segunda(E.hoje());
	const sem = H.semana(seg);
	const ex = H.eixosSemana();
	const min = Object.entries(E.estado.sessoes).filter(([k]) => k >= seg).reduce((s, [, v]) => s + v, 0);
	const dom = E.todosDrills().filter(E.dominado).length;
	const ev = eventoAtivo();
	return {seg, dias: sem.dias, min: Math.round(min), tempo: ex.tempo, takes: ex.takes, dominados: dom, evento: ev ? {nome: ev.nome, dias: diasAte(ev), pronto: Math.round(prontidao(ev) * 100)} : null, identidade: st().identidade};
}
export function desenharCartao(n) {
	const cv = document.createElement('canvas');
	cv.width = 1080;
	cv.height = 1350;
	const g = cv.getContext('2d');
	const gr = g.createLinearGradient(0, 0, 0, 1350);
	gr.addColorStop(0, '#15171d');
	gr.addColorStop(1, '#0a0b0e');
	g.fillStyle = gr;
	g.fillRect(0, 0, 1080, 1350);
	g.fillStyle = '#f5b84a';
	g.font = '700 44px "Space Grotesk", system-ui, sans-serif';
	g.fillText('RADIX · BAIXO', 80, 120);
	g.fillStyle = '#9097a3';
	g.font = '400 34px Inter, system-ui, sans-serif';
	g.fillText(`semana de ${n.seg.split('-').reverse().join('/')}`, 80, 172);
	const linhas = [
		[`${n.dias}`, 'dias com treino'],
		[`${n.min}`, 'minutos'],
		[n.tempo != null ? `${f1(n.tempo)} ms` : '—', 'desvio de tempo (7 dias)'],
		[`${n.dominados}`, 'drills dominados'],
	];
	linhas.forEach(([v, r], i) => {
		const y = 330 + i * 190;
		g.fillStyle = '#f2efe8';
		g.font = '700 120px "Space Grotesk", system-ui, sans-serif';
		g.fillText(v, 80, y);
		g.fillStyle = '#9097a3';
		g.font = '400 36px Inter, system-ui, sans-serif';
		g.fillText(r, 80, y + 52);
	});
	let y = 1110;
	if (n.evento) {
		g.fillStyle = '#9c8cff';
		g.font = '600 38px Inter, system-ui, sans-serif';
		g.fillText(`${n.evento.nome}: ${n.evento.dias >= 0 ? `faltam ${n.evento.dias} dias` : 'passou'} · ${n.evento.pronto}% pronto`.slice(0, 52), 80, y);
		y += 70;
	}
	if (n.identidade) {
		g.fillStyle = '#f2efe8';
		g.font = 'italic 400 36px Inter, system-ui, sans-serif';
		g.fillText(`"${n.identidade}"`.slice(0, 56), 80, y);
	}
	return cv;
}
export async function compartilharCartao() {
	const cv = desenharCartao(numerosSemana());
	const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
	const arq = new File([blob], `radix-semana-${E.hoje()}.png`, {type: 'image/png'});
	if (navigator.canShare?.({files: [arq]})) {
		try {
			await navigator.share({files: [arq], title: 'Minha semana no baixo'});
			return 'compartilhado';
		} catch {
			return 'cancelado';
		}
	}
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.download = arq.name;
	a.click();
	return 'baixado';
}

// ---------- a tela ----------
export function tela() {
	const s = st();
	const ev = eventoAtivo();
	const pl = plato();
	const an = ancora();
	const rs = restricao();
	const passados = s.eventos.filter((e) => e.retro).slice(-3).reverse();
	const esc = U.esc;
	U.tela.innerHTML = `<a class="voltar" href="#hoje">‹ Hoje</a>
	<h1>Palco</h1>
	<p class="sub">Treino com consequência: uma data de verdade, músicas de verdade, alguém que vê.</p>
	${ev ? `<section class="cartao-palco">
		<div class="cab"><span class="tl">${diasAte(ev) >= 0 ? `FALTAM ${diasAte(ev)} DIAS` : 'JÁ PASSOU'}</span><span class="tl ouro">${Math.round(prontidao(ev) * 100)}% PRONTO</span></div>
		<h2>${esc(ev.nome)}</h2><span class="peq">${ev.data.split('-').reverse().join('/')}</span>
		<div class="setlist">${ev.setlist.map((m, i) => `<div><span>${esc(m.nome)}</span><div class="estrelas-pronta">${[1, 2, 3, 4, 5].map((v) => `<button data-m="${i}" data-v="${v}" class="${(m.pronta ?? 0) >= v ? 'tem' : ''}">●</button>`).join('')}</div><button class="fantasma-btn" data-tira="${i}">×</button></div>`).join('')}</div>
		<div class="linha-add"><input id="pmus" placeholder="Música do setlist"><button id="padd">+</button></div>
		<p class="peq">Prontidão de 1 a 5 é a sua nota: 5 = tocaria agora, sem partitura, com a banda.</p>
		${diasAte(ev) < 0 ? `<h2>Retrospectiva</h2><div class="form retro">
			<label>O que funcionou<textarea id="r1"></textarea></label><label>O que travou<textarea id="r2"></textarea></label><label>O próximo passo<textarea id="r3"></textarea></label></div>
			<div class="botoes"><button class="principal" id="pretro">Fechar o evento</button></div>` : `<div class="botoes"><button class="fantasma-btn" id="papagar">Cancelar o evento</button></div>`}
	</section>` : `<section class="cartao-palco vazio"><h2>Marque um evento</h2><p class="peq">Uma roda, um ensaio aberto, um vídeo para alguém, uma jam. Com data.</p>
		<div class="form"><label>O quê<input id="pnome" placeholder="Jam de sexta no estúdio"></label><label>Quando<input id="pdata" type="date" min="${E.hoje()}"></label></div>
		<div class="botoes"><button class="principal" id="pcriar">Marcar</button></div></section>`}
	<h2>Quem eu sou no baixo</h2>
	<div class="form"><label>Uma frase, no presente<input id="pid" maxlength="80" value="${esc(s.identidade ?? '')}" placeholder="Sou o baixista que segura a banda no lugar"></label></div>
	<h2>Cartão da semana</h2>
	<p class="peq">Os números da semana numa imagem para mandar a quem acompanha você: parceiro, professor, banda. Alguém que vê muda o treino.</p>
	<div class="botoes"><button class="principal" id="pcartao">↗ Compartilhar a semana</button></div>
	${an ? `<h2>Âncora da temporada</h2><p class="peq">O mesmo drill na semana 1 e na 12: ${esc(E.drillPorId(an.drill)?.titulo ?? an.drill)}. ${an.pendente ? '<b>Grave nesta semana.</b>' : ''}</p>
		<div class="medidas"><div><span>Semana 1</span><b>${an.s1 ? `${an.s1.nota} · ${an.s1.bpm}` : '–'}</b></div><div><span>Semana 12</span><b>${an.s12 ? `${an.s12.nota} · ${an.s12.bpm}` : '–'}</b></div></div>
		<div class="botoes"><a class="botao" href="#drill/${an.drill}">Abrir o drill (antes e depois embaixo)</a></div>` : ''}
	<h2>Platô</h2>
	${pl.dados ? `<p class="sub">Desvio de tempo, mediana de 4 semanas: ${f1(pl.ant)} → ${f1(pl.rec)} ms (${pl.ganho >= 0 ? '−' : '+'}${Math.abs(Math.round(pl.ganho * 100))}%). ${pl.parado ? '<b>Parado.</b> Mais do mesmo não vai mexer; troque o estímulo nesta semana:' : 'Ainda andando.'}</p>
		${pl.parado ? `<div class="ladrilhos">${TROCAS.map(([t, h]) => `<a class="ladrilho" href="${h}"><div><b>${t}</b></div></a>`).join('')}</div>` : ''}` : '<p class="peq">Precisa de 3 semanas com takes em cada metade das últimas 8 para dizer alguma coisa.</p>'}
	${rs ? `<h2>Restrição da temporada</h2><p class="sub">${esc(rs)}</p><p class="peq">Uma novidade planejada por temporada: a restrição força soluções que o hábito esconde.</p>` : ''}
	${passados.length ? `<h2>Eventos passados</h2><div class="lista-banda">${passados.map((e) => `<div><span class="tl">${e.data} · ${Math.round(prontidao(e) * 100)}% pronto</span><b>${esc(e.nome)}</b>${e.retro?.[2] ? `<small>Próximo: ${esc(e.retro[2])}</small>` : ''}</div>`).join('')}</div>` : ''}`;
	$('#pid').onchange = () => ((s.identidade = $('#pid').value.trim()), E.salvar());
	$('#pcartao').onclick = async () => U.toast?.({compartilhado: 'Enviado.', baixado: 'Imagem baixada.', cancelado: 'Cancelado.'}[await compartilharCartao()]);
	$$('#pcriar').forEach((b) => (b.onclick = () => {
		const nome = $('#pnome').value.trim(), data = $('#pdata').value;
		if (!nome || !data) return U.toast?.('Diga o quê e quando.');
		s.eventos.push({nome, data, criado: E.hoje(), setlist: []});
		E.salvar();
		tela();
	}));
	if (!ev) return;
	$$('[data-v]').forEach((b) => (b.onclick = () => {
		const m = ev.setlist[Number(b.dataset.m)];
		m.pronta = Number(b.dataset.v);
		(m.hist ??= []).push([E.hoje(), m.pronta]);
		E.salvar();
		tela();
	}));
	$$('[data-tira]').forEach((b) => (b.onclick = () => (ev.setlist.splice(Number(b.dataset.tira), 1), E.salvar(), tela())));
	$('#padd').onclick = () => {
		const n = $('#pmus').value.trim();
		if (!n) return;
		ev.setlist.push({nome: n, pronta: 0});
		E.salvar();
		tela();
	};
	$$('#papagar').forEach((b) => (b.onclick = () => {
		if (!confirm('Cancelar o evento?')) return;
		s.eventos.splice(s.eventos.indexOf(ev), 1);
		E.salvar();
		tela();
	}));
	$$('#pretro').forEach((b) => (b.onclick = () => {
		ev.retro = [$('#r1').value.trim(), $('#r2').value.trim(), $('#r3').value.trim()];
		E.salvar();
		tela();
	}));
}
// cartão pequeno para a tela Hoje
export function cartaoHoje() {
	const ev = eventoAtivo();
	const pl = plato();
	const an = ancora();
	if (!ev && !pl.parado && !an?.pendente) return `<a class="link-palco entra" href="#palco"><span class="tl">PALCO</span><b>Marque um evento com data</b><span>›</span></a>`;
	const partes = [];
	if (ev) partes.push(`${U.esc(ev.nome)}: ${diasAte(ev) >= 0 ? `${diasAte(ev)} dias` : 'fazer a retrospectiva'} · ${Math.round(prontidao(ev) * 100)}% pronto`);
	if (an?.pendente) partes.push(`take âncora da semana ${an.semana}`);
	if (pl.parado) partes.push('platô: troque o estímulo');
	return `<a class="link-palco entra" href="#palco"><span class="tl">PALCO</span><b>${partes.join(' · ')}</b><span>›</span></a>`;
}
