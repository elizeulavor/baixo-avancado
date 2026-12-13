// Radix 3, fase 3: o som. 16 notas no clique, com uma duração pedida, e o app mede o que o ouvido
// de professor ouve primeiro:
//   variação do ataque (dB), duração real (até cair 20 dB do pico) contra a pedida,
//   ruído entre as notas (o que sobra quando a nota já devia ter parado), brilho do ataque (centroide)
// Compara dedo, palheta e polegar. E um classificador de trastejo pessoal: você marca as notas que
// trastejaram, o app aprende com as suas marcas (vizinhos mais próximos) e passa a apontar as prováveis.
// Pitch neural: fica para depois, só se o testar-real mostrar ganho sobre o YIN (docs/RADIX-3.md).
import * as E from './estado.js';
import * as A from './audio.js';
import * as P from './professor.js';
import {detectarAtaques, refinarLatencia} from './analise.js';

let H = null;
export const instalar = (h) => (H = h);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const med = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const dp = (xs) => {
	if (xs.length < 2) return null;
	const m = med(xs);
	return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
const f0 = (v) => (v == null || Number.isNaN(v) ? '–' : Math.round(v).toString());
const f1 = (v) => (v == null || Number.isNaN(v) ? '–' : (Math.round(v * 10) / 10).toString().replace('.', ','));

export const TECNICAS = {dedo: 'Dedos (2 dedos)', palheta: 'Palheta', polegar: 'Polegar'};
export const DURACOES = {longa: ['Longa', 95], media: ['Média', 65], curta: ['Curta', 35]};
const N = 16;

// ---------- medidas (puras) ----------
// envelope RMS em janelas de 5 ms
export function envelopeRms(x, sr, passo = 0.005) {
	const h = Math.max(1, Math.round(sr * passo));
	const out = new Float32Array(Math.floor(x.length / h));
	for (let i = 0; i < out.length; i++) {
		let s = 0;
		for (let j = i * h; j < (i + 1) * h; j++) s += x[j] * x[j];
		out[i] = Math.sqrt(s / h);
	}
	return {env: out, passo: h / sr};
}
const db = (v) => 20 * Math.log10(v + 1e-9);
// FFT radix-2 in-place (re, im de tamanho potência de 2)
function fft(re, im) {
	const n = re.length;
	for (let i = 1, j = 0; i < n; i++) {
		let b = n >> 1;
		for (; j & b; b >>= 1) j ^= b;
		j ^= b;
		if (i < j) {
			[re[i], re[j]] = [re[j], re[i]];
			[im[i], im[j]] = [im[j], im[i]];
		}
	}
	for (let len = 2; len <= n; len <<= 1) {
		const ang = (-2 * Math.PI) / len;
		for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
			const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
			const ur = re[i + k], ui = im[i + k];
			const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi, vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
			re[i + k] = ur + vr;
			im[i + k] = ui + vi;
			re[i + k + len / 2] = ur - vr;
			im[i + k + len / 2] = ui - vi;
		}
	}
}
// espectro do trecho [i0, i0+n): centroide (Hz), fração de energia acima de 2 kHz, planura
export function espectro(x, sr, i0, n = 2048) {
	const re = new Float64Array(n), im = new Float64Array(n);
	for (let i = 0; i < n; i++) re[i] = (x[i0 + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
	fft(re, im);
	let s = 0, sf = 0, alto = 0, logs = 0, cnt = 0;
	for (let k = 1; k < n / 2; k++) {
		const m = Math.hypot(re[k], im[k]);
		const f = (k * sr) / n;
		s += m;
		sf += m * f;
		if (f > 2000) alto += m * m;
		logs += Math.log(m + 1e-12);
		cnt++;
	}
	const tot = (() => {
		let e = 0;
		for (let k = 1; k < n / 2; k++) e += re[k] * re[k] + im[k] * im[k];
		return e;
	})();
	return {centroide: s ? sf / s : 0, alto: tot ? alto / tot : 0, planura: s ? Math.exp(logs / cnt) / (s / cnt) : 0};
}
// As 16 notas: ataques casados com os tempos esperados (±150 ms); duração até cair 20 dB do pico.
export function medirLab(sinal, sr, tempos, sBeat) {
	const {ataques} = detectarAtaques(sinal, sr);
	const {env, passo} = envelopeRms(sinal, sr);
	const notas = [];
	const usados = new Set();
	for (const te of tempos) {
		let melhor = null;
		for (const a of ataques) if (!usados.has(a) && Math.abs(a.t - te) <= 0.15 && (!melhor || Math.abs(a.t - te) < Math.abs(melhor.t - te))) melhor = a;
		if (!melhor) {
			notas.push({te, falta: true});
			continue;
		}
		usados.add(melhor);
		const i0 = Math.floor(melhor.t / passo);
		const limite = Math.min(env.length - 1, Math.floor((te + sBeat - 0.02) / passo));
		let pico = 0, ip = i0;
		for (let i = i0; i < Math.min(limite, i0 + Math.round(0.08 / passo)); i++) if (env[i] > pico) (pico = env[i]), (ip = i);
		let fim = limite;
		for (let i = ip; i <= limite; i++) if (db(env[i]) < db(pico) - 20) {
			fim = i;
			break;
		}
		// ruído: o que sobra entre o fim da nota e o próximo tempo (só quando a nota acabou antes)
		let ruido = null;
		if (fim < limite - 4) {
			let s = 0;
			for (let i = fim + 2; i < limite; i++) s += env[i] * env[i];
			ruido = db(Math.sqrt(s / Math.max(1, limite - fim - 2))) - db(pico);
		}
		const esp = espectro(sinal, sr, Math.max(0, Math.round(melhor.t * sr)), 2048);
		const espTarde = espectro(sinal, sr, Math.max(0, Math.round((melhor.t + 0.06) * sr)), 2048);
		notas.push({te, t: melhor.t, erro: (melhor.t - te) * 1000, pico: db(pico), dur: ((fim - i0) * passo) / sBeat, ruido, centroide: esp.centroide,
			// traços para o trastejo: energia aguda e planura no ataque e logo depois, e o brilho relativo
			tracos: [esp.alto, espTarde.alto, esp.planura, espTarde.planura, Math.log(esp.centroide + 1), Math.log(espTarde.centroide + 1)]});
	}
	const ok = notas.filter((n) => !n.falta);
	return {
		notas,
		achadas: ok.length,
		ataqueDp: dp(ok.map((n) => n.pico)),
		duracao: med(ok.map((n) => n.dur * 100)),
		duracaoDp: dp(ok.map((n) => n.dur * 100)),
		ruido: med(ok.map((n) => n.ruido).filter((x) => x != null)),
		centroide: med(ok.map((n) => n.centroide)),
		tempoDp: dp(ok.map((n) => n.erro)),
	};
}

// ---------- trastejo: vizinhos mais próximos sobre as suas marcas ----------
const st = () => (E.estado.som ??= {labs: [], rotulos: []});
export function rotular(tracos, trastejou) {
	const s = st();
	s.rotulos.push({x: tracos.map((v) => Math.round(v * 1e4) / 1e4), y: trastejou ? 1 : 0});
	if (s.rotulos.length > 400) s.rotulos.splice(0, s.rotulos.length - 400);
	E.salvar();
}
export function classificadorPronto(rot = st().rotulos) {
	const pos = rot.filter((r) => r.y).length;
	return rot.length >= 12 && pos >= 3 && rot.length - pos >= 3;
}
// probabilidade de trastejo (0 a 1) pelos 5 vizinhos, com os traços normalizados
export function probTrastejo(tracos, rot = st().rotulos) {
	if (!classificadorPronto(rot)) return null;
	const d = tracos.length;
	const mu = Array.from({length: d}, (_, i) => med(rot.map((r) => r.x[i])));
	const sd = Array.from({length: d}, (_, i) => dp(rot.map((r) => r.x[i])) || 1);
	const z = (x) => x.map((v, i) => (v - mu[i]) / sd[i]);
	const q = z(tracos);
	const viz = rot.map((r) => ({y: r.y, d: Math.hypot(...z(r.x).map((v, i) => v - q[i]))})).sort((a, b) => a.d - b.d).slice(0, 5);
	return viz.reduce((s, v) => s + v.y, 0) / viz.length;
}

// ---------- a tela ----------
let ultimo = null; // o take do lab em memória, para ouvir e marcar
export function tela() {
	const s = st();
	const pr = {tecnica: 'dedo', duracao: 'media', bpm: 80, ...JSON.parse(localStorage.getItem('radix-som') ?? '{}')};
	const porTec = Object.keys(TECNICAS).map((k) => [k, s.labs.filter((l) => l.tecnica === k).at(-1)]).filter(([, l]) => l);
	H.tela.innerHTML = `<a class="voltar" href="#ferramentas">‹ Ferramentas</a>
	<h1>Laboratório de som</h1>
	<p class="sub">16 notas na corda que você quiser, no clique, com a duração pedida. O app mede ataque, duração, ruído entre as notas e brilho. Toque a mesma nota as 16 vezes.</p>
	<div class="form">
		<label>Técnica <select id="stec">${Object.entries(TECNICAS).map(([k, n]) => `<option value="${k}" ${pr.tecnica === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
		<label>Duração pedida <select id="sdur">${Object.entries(DURACOES).map(([k, [n, p]]) => `<option value="${k}" ${pr.duracao === k ? 'selected' : ''}>${n} (${p}% do tempo)</option>`).join('')}</select></label>
		<label>BPM <input id="sbpm" type="number" min="50" max="140" value="${pr.bpm}"></label>
	</div>
	<div class="carregando" id="carga"><div></div></div>
	<div class="palco-banda"><div class="estado-banda" id="sest">pronto</div><div class="tempos-banda" id="stempos">${'<i></i>'.repeat(4)}</div><div class="leitura-banda" id="sconta"></div></div>
	<div class="botoes"><button class="principal grande" id="sir" disabled>● Gravar 16 notas</button></div>
	<div id="sres"></div>
	${porTec.length ? `<h2>Comparação das técnicas</h2><table class="tabela-banda"><tr><th></th><th>ataque ±dB</th><th>duração</th><th>ruído</th><th>brilho</th></tr>${porTec.map(([k, l]) => `<tr><td>${TECNICAS[k]}</td><td>${f1(l.ataqueDp)}</td><td>${f0(l.duracao)}% (${f0(DURACOES[l.duracao_alvo]?.[1])})</td><td>${l.ruido != null ? `${f0(l.ruido)} dB` : '–'}</td><td>${f0(l.centroide)} Hz</td></tr>`).join('')}</table><p class="peq">Última sessão de cada técnica. Brilho é o centroide do ataque: mais alto, mais agudo e mais "estalado".</p>` : ''}
	<h2>Trastejo</h2><p class="peq">${classificadorPronto() ? `O classificador já aprendeu com ${s.rotulos.length} marcas suas e aponta as notas prováveis.` : `Marque, depois de cada lab, as notas que trastejaram (ouça cada uma). Com 12 marcas, 3 de cada tipo, o app passa a apontar sozinho. Hoje: ${s.rotulos.length} marcas.`}</p>`;
	const ler = () => ({tecnica: $('#stec').value, duracao: $('#sdur').value, bpm: Math.max(50, Math.min(140, Number($('#sbpm').value) || 80))});
	$$('.form select, .form input').forEach((el) => (el.onchange = () => localStorage.setItem('radix-som', JSON.stringify(ler()))));
	A.preparar(A.GRUPOS.jogosGroove, (f, t) => $('#carga')?.firstElementChild && ($('#carga').firstElementChild.style.width = `${(100 * f) / t}%`)).then(() => {
		$('#carga') && ($('#carga').hidden = true);
		$('#sir') && ($('#sir').disabled = false);
	});
	$('#sir').onclick = async () => {
		const c = ler();
		localStorage.setItem('radix-som', JSON.stringify(c));
		await H.confirmarSaida?.();
		gravarLab(c);
	};
	if (ultimo) mostrar(ultimo);
}

async function gravarLab(c) {
	let stream;
	try {
		stream = await A.abrirMicrofone();
	} catch {
		$('#sest').innerHTML = '<span class="erro">Microfone negado ou indisponível.</span>';
		return;
	}
	P.microfone(true);
	const rec = A.gravar(stream);
	const ac = A.audio();
	await espera(150);
	const sBeat = 60 / c.bpm;
	const t0 = ac.currentTime + 0.5;
	const cliques = [];
	for (let i = 0; i < 4 + N; i++) {
		const t = t0 + i * sBeat;
		A.cliqueGroove(t, i < 4 ? (i === 0 ? 1 : 0.6) : 0.35);
		if (i < 4) cliques.push(t);
	}
	const bt = $('#sir');
	bt.disabled = true;
	let raf = 0;
	const anima = () => {
		const ag = ac.currentTime - (ac.outputLatency || 0) - t0;
		const i = Math.floor(ag / sBeat);
		$$('#stempos i').forEach((el, j) => el.classList.toggle('a', i >= 0 && i % 4 === j));
		$('#sest').textContent = i < 0 ? 'prepare' : i < 4 ? 'contagem' : i < 4 + N ? `nota ${i - 3} de ${N}` : 'analisando';
		if (i < 4 + N + 1) raf = requestAnimationFrame(anima);
	};
	raf = requestAnimationFrame(anima);
	await espera((t0 + (4 + N + 0.6) * sBeat - ac.currentTime) * 1000);
	cancelAnimationFrame(raf);
	const take = await rec.parar();
	A.fecharMicrofone(stream);
	P.microfone(false);
	bt.disabled = false;
	if (!take) return;
	let lat = E.latencia() ?? (ac.outputLatency || 0) + (ac.baseLatency || 0) + 0.02;
	const ref = refinarLatencia(take.dados, take.sr, take.inicioCtx, cliques, lat);
	if (ref != null) lat = ref;
	const tempos = Array.from({length: N}, (_, i) => t0 + (4 + i) * sBeat + lat - take.inicioCtx);
	const m = medirLab(take.dados, take.sr, tempos, sBeat);
	const alvo = DURACOES[c.duracao][1];
	const reg = {data: E.hoje(), tecnica: c.tecnica, duracao_alvo: c.duracao, bpm: c.bpm, achadas: m.achadas, ataqueDp: m.ataqueDp, duracao: m.duracao, duracaoDp: m.duracaoDp, ruido: m.ruido, centroide: m.centroide, tempoDp: m.tempoDp};
	if (m.achadas >= 8) {
		const s = st();
		s.labs.push(reg);
		if (s.labs.length > 120) s.labs.splice(0, s.labs.length - 120);
		E.salvar();
	}
	ultimo = {c, m, alvo, take, reg};
	tela();
}

function mostrar({c, m, alvo, take}) {
	const ok = m.notas.filter((n) => !n.falta);
	ok.forEach((n) => (n.tracos = n.tracos.map((v) => (Number.isFinite(v) ? v : 0))));
	const pronto = classificadorPronto();
	const linhas = [
		['Notas achadas', `${m.achadas} de ${N}`, m.achadas < 12 ? 'poucas: toque mais forte ou aproxime o celular' : ''],
		['Variação do ataque', `±${f1(m.ataqueDp)} dB`, '≤ 2 dB é mão de estúdio; > 4 dB o ouvido percebe'],
		['Duração real', `${f0(m.duracao)}% do tempo`, `pedida ${alvo}% · variação ±${f0(m.duracaoDp)}%`],
		['Ruído entre as notas', m.ruido != null ? `${f0(m.ruido)} dB` : '–', 'abaixo do pico da nota; perto de −40 é limpo, acima de −25 sobra corda soando'],
		['Brilho do ataque', `${f0(m.centroide)} Hz`, 'compare entre técnicas: o número sozinho não é bom nem ruim'],
		['Regularidade do tempo', `±${f0(m.tempoDp)} ms`, ''],
	];
	$('#sres').innerHTML = `<h2>${TECNICAS[c.tecnica]} · duração ${DURACOES[c.duracao][0].toLowerCase()}</h2>
	<div class="metricas">${linhas.map(([n, v, s]) => `<div class="metrica neutra"><div class="topo-m"><span>${n}</span><b>${v}</b></div><small>${H.esc(s)}</small></div>`).join('')}</div>
	<h2>Nota a nota</h2><p class="peq">Toque para ouvir. Marque as que trastejaram (zumbido metálico do traste). ${pronto ? 'O contorno vermelho é o palpite do classificador.' : ''}</p>
	<div class="notas-lab">${m.notas.map((n, i) => {
		if (n.falta) return `<span class="falta">${i + 1}<small>—</small></span>`;
		const p = pronto ? probTrastejo(n.tracos) : null;
		return `<button data-n="${i}" class="${p != null && p >= 0.6 ? 'suspeita' : ''}" ${n.marcada != null ? `data-m="${n.marcada}"` : ''}>${i + 1}<small>${f0(n.dur * 100)}%</small><i data-tr="${i}">${n.marcada === 1 ? 'trastejou' : n.marcada === 0 ? 'limpa' : 'marcar'}</i></button>`;
	}).join('')}</div>
	<p class="peq">Não verificado: o app não ouve timbre como você. O trastejo é aprendido só com as suas marcas; sem marcas honestas, palpite ruim.</p>`;
	$$('.notas-lab button').forEach((b) => (b.onclick = (ev) => {
		const n = m.notas[Number(b.dataset.n)];
		if (ev.target.dataset.tr != null) {
			n.marcada = n.marcada === 1 ? 0 : 1;
			ev.target.textContent = n.marcada ? 'trastejou' : 'limpa';
			b.dataset.m = n.marcada;
			return;
		}
		const sr = take.sr, i0 = Math.max(0, Math.round((n.t - 0.02) * sr));
		A.tocarBuffer(take.dados.subarray(i0, i0 + Math.round(0.9 * sr)), sr);
	}));
	$('#sres').insertAdjacentHTML('beforeend', `<div class="botoes"><button class="principal" id="smarcas">Guardar as marcas</button></div>`);
	$('#smarcas').onclick = () => {
		const marcadas = ok.filter((n) => n.marcada != null && !n.salva);
		for (const n of marcadas) {
			rotular(n.tracos, n.marcada === 1);
			n.salva = true;
		}
		H.toast?.(`${marcadas.length} marcas guardadas.`);
	};
}
