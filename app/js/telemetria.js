// Telemetria do take ao vivo (Radix 2, fase 2). Tela cheia, escura, lida a 1,5 m com o baixo no colo.
// O tempo corre da direita para a esquerda; o "agora" fica a 70% da largura. Cada ataque acende
// acima (adiantado, violeta) ou abaixo (atrasado, fogo) da faixa dourada do bolso. À direita do
// agora, as próximas notas chegam (olho à frente). No canto, o desvio dos últimos 8 ataques.
// Canvas 2D, devicePixelRatio limitado a 2, nada de blur animado. Sem som nem vibração durante o
// take: o microfone captaria.
const COR = {ouro: '#f5b84a', luz: '#ffd27a', fogo: '#ff7a3d', violeta: '#9c8cff', grade: 'rgba(255,255,255,0.06)', barra: 'rgba(255,255,255,0.16)', texto: '#f2efe8', suave: '#9097a3'};
const ESCALA_MS = 60; // ±60 ms ocupam a altura útil

export function abrir({bpm, tempos, esperado, lim = 14, inicio, fim, lat = 0, centrada = false, agora, stream, ctxAudio, nomeNota, aoParar}) {
	const raiz = document.createElement('div');
	raiz.className = 'telemetria';
	raiz.innerHTML = `<canvas></canvas>
		<div class="tm-topo"><span class="tl">AO VIVO · ${bpm} BPM${centrada ? ' · CENTRADO NA MÉDIA' : ''}</span><span class="tl" id="tm-tempo"></span></div>
		<div class="tm-num"><b id="tm-dv">—</b><small>ms</small><span class="tl">ÚLTIMOS 8</span></div>
		<div class="tm-lado"><span class="tl adiantado">▲ ADIANTADO</span><span class="tl atrasado">▼ ATRASADO</span></div>
		<button class="tm-parar" type="button">■ Parar</button>`;
	document.body.appendChild(raiz);
	document.body.classList.add('em-take');
	const cv = raiz.querySelector('canvas');
	const g = cv.getContext('2d');
	const dpr = Math.min(2, window.devicePixelRatio || 1);
	let W = 0, H = 0;
	const medir = () => {
		W = cv.clientWidth;
		H = cv.clientHeight;
		cv.width = Math.round(W * dpr);
		cv.height = Math.round(H * dpr);
		g.setTransform(dpr, 0, 0, dpr, 0, 0);
	};
	medir();
	window.addEventListener('resize', medir);
	raiz.querySelector('.tm-parar').onclick = () => aoParar?.();

	const s = 60 / bpm;
	const compasso = tempos * s;
	const janela = 2 * compasso; // o que já passou, à esquerda do agora
	const pontos = []; // {t (s, relativo ao início), erro (ms), fantasma, nasce}
	const erros = [];
	// nível do microfone (faixa de onda embaixo)
	let an = null, buf = null;
	const niveis = [];
	try {
		if (stream && ctxAudio) {
			an = ctxAudio.createAnalyser();
			an.fftSize = 1024;
			ctxAudio.createMediaStreamSource(stream).connect(an);
			buf = new Float32Array(an.fftSize);
		}
	} catch {}

	let raf = 0;
	const quadro = () => {
		raf = requestAnimationFrame(quadro);
		const tAbs = agora();
		const t = tAbs - inicio - lat; // posição no take (s)
		const xAgora = W * 0.7;
		const pps = xAgora / janela; // pixels por segundo
		const X = (tt) => xAgora + (tt - t) * pps;
		const cy = H * 0.46;
		const alt = H * 0.3;
		const Y = (e) => cy + Math.max(-ESCALA_MS, Math.min(ESCALA_MS, e)) / ESCALA_MS * alt;
		g.clearRect(0, 0, W, H);
		// grade: semicolcheias, tempos e barras
		const t0 = t - janela - s, t1 = t + (W - xAgora) / pps + s;
		for (let k = Math.ceil(t0 / (s / 4)); k * (s / 4) < t1; k++) {
			const tt = k * (s / 4);
			const x = X(tt);
			const barra = k % (4 * tempos) === 0, tempo = k % 4 === 0;
			g.fillStyle = barra ? COR.barra : tempo ? 'rgba(255,255,255,0.09)' : COR.grade;
			g.fillRect(Math.round(x), H * 0.1, 1, H * 0.72);
		}
		// faixa do bolso (±lim) e linha central
		const yA = Y(-lim), yB = Y(lim);
		const grad = g.createLinearGradient(0, yA, 0, yB);
		grad.addColorStop(0, 'rgba(245,184,74,0.04)');
		grad.addColorStop(0.5, 'rgba(245,184,74,0.16)');
		grad.addColorStop(1, 'rgba(245,184,74,0.04)');
		g.fillStyle = grad;
		g.fillRect(0, yA, W, yB - yA);
		g.fillStyle = 'rgba(245,184,74,0.5)';
		g.fillRect(0, Math.round(cy), W, 1);
		// próximas notas (olho à frente): marcas no alto, com o nome da nota
		g.font = `600 12px ui-monospace, Consolas, monospace`;
		g.textAlign = 'center';
		let ultimoNome = -Infinity;
		for (const e of esperado) {
			if (e.t < t - 0.05 || e.t > t1) continue;
			const x = X(e.t);
			const perto = Math.max(0, 1 - (e.t - t) / (compasso * 0.75));
			g.fillStyle = e.fantasma ? `rgba(144,151,163,${0.3 + 0.5 * perto})` : `rgba(245,184,74,${0.25 + 0.75 * perto})`;
			g.fillRect(Math.round(x) - 1, H * 0.1, 2, e.acento ? 14 : 9);
			// nome só com espaço (semicolcheia rápida vira só a marca)
			if (nomeNota && !e.fantasma && x > xAgora - 4 && x - ultimoNome >= 22) {
				g.fillText(nomeNota(e), x, H * 0.1 - 6);
				ultimoNome = x;
			}
		}
		// ataques medidos
		const ref = centrada && erros.length ? erros.reduce((a, b) => a + b, 0) / erros.length : 0;
		for (const p of pontos) {
			const x = X(p.t);
			if (x < -20) continue;
			const e = p.erro - ref;
			const y = Y(e);
			const idade = Math.min(1, (performance.now() - p.nasce) / 500);
			const dentro = Math.abs(e) <= lim;
			const cor = dentro ? (Math.abs(e) <= 10 ? COR.luz : COR.ouro) : e < 0 ? COR.violeta : COR.fogo;
			// rastro vertical até o centro
			g.fillStyle = cor + '55';
			g.fillRect(Math.round(x), Math.min(y, cy), 1, Math.abs(y - cy));
			// halo que some (sem blur: círculo maior translúcido)
			if (idade < 1) {
				g.beginPath();
				g.fillStyle = cor + Math.round((1 - idade) * 90).toString(16).padStart(2, '0');
				g.arc(x, y, 6 + 14 * idade, 0, Math.PI * 2);
				g.fill();
			}
			g.beginPath();
			g.fillStyle = cor;
			g.arc(x, y, p.fantasma ? 3 : 5, 0, Math.PI * 2);
			g.fill();
		}
		// onda do microfone (faixa de baixo)
		if (an) {
			an.getFloatTimeDomainData(buf);
			let pk = 0;
			for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i]));
			niveis.push({t, v: pk});
			while (niveis.length && X(niveis[0].t) < -4) niveis.shift();
		}
		const yo = H * 0.9, ho = H * 0.07;
		g.fillStyle = 'rgba(245,184,74,0.35)';
		for (const n of niveis) {
			const h = Math.max(1, Math.min(1, n.v * 2) * ho);
			g.fillRect(Math.round(X(n.t)), yo - h / 2, 2, h);
		}
		// o agora
		g.fillStyle = COR.texto;
		g.fillRect(Math.round(xAgora), H * 0.08, 2, H * 0.86);
		const falta = Math.max(0, fim - tAbs);
		raiz.querySelector('#tm-tempo').textContent = tAbs < inicio ? 'CONTAGEM' : `${Math.ceil(falta)} S`;
	};
	raf = requestAnimationFrame(quadro);

	return {
		// um ataque casado com a nota esperada: t (s, posição escrita no take), erro (ms)
		ponto(t, erro, {fantasma = false} = {}) {
			pontos.push({t, erro, fantasma, nasce: performance.now()});
			erros.push(erro);
			const ult = erros.slice(-8);
			if (ult.length >= 3) {
				const m = ult.reduce((a, b) => a + b, 0) / ult.length;
				const dv = Math.sqrt(ult.reduce((a, b) => a + (b - m) ** 2, 0) / (ult.length - 1));
				const el = raiz.querySelector('#tm-dv');
				el.textContent = dv.toFixed(0);
				el.className = dv <= lim ? 'ok' : 'fora';
			}
		},
		fechar() {
			cancelAnimationFrame(raf);
			window.removeEventListener('resize', medir);
			raiz.remove();
			document.body.classList.remove('em-take');
		},
	};
}
