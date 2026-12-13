// Estúdio no PC (Radix 2, fase 4): o que o celular não faz. Lê um pacote do take exportado pelo app
// (ou qualquer gravação), refaz a análise com a mesma avaliação do app, compara com uma referência
// nota a nota, separa o baixo de uma mistura e mede mão e postura no vídeo. Escreve a folha dos
// piores momentos (espectrograma + quadro do vídeo) e um rascunho de laudo para o Claude completar.
//
// Uso:
//   node scripts/estudio.mjs --preparar                  confere ffmpeg, Python e os pacotes opcionais
//   node scripts/estudio.mjs --instalar                  instala os pacotes Python opcionais (pip --user)
//   node scripts/estudio.mjs                             processa tudo em entrada/ que ainda não tem relatório
//   node scripts/estudio.mjs entrada/radix-....json      um pacote do take (json + wav + vídeo, mesmo nome)
//   node scripts/estudio.mjs gravacao.(wav|mp3|m4a|flac|mp4|webm|mov) [opções]
// Opções do modo livre:
//   --bpm 92 [--compasso 4]     grade de semicolcheia: bolso, deriva e compasso de cada momento
//   --drill a4-2 --bpm 92       compara com a linha do drill (início achado pelo primeiro ataque)
//   --ref outra.wav             compara com outra gravação, nota a nota (alinhamento de sequência)
//   --separar                   separa o baixo da mistura antes (HTDemucs; também na --ref)
//   --inicio 12.5 --fim 48      só este trecho (s)
//   --sem-mao                   não roda a análise de mão e postura no vídeo
// Saída: relatorios/estudio/<nome>/ com laudo.md, dados.json, folha.html e momentos/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {avaliar, notasLivres} from '../app/js/analise.js';
import {eventosDoDrill, temposPorCompasso, nomeMidi} from '../app/js/musica.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (k, def = null) => {
	const i = argv.indexOf(`--${k}`);
	return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};
const flag = (k) => argv.includes(`--${k}`);
const valores = new Set(['bpm', 'compasso', 'drill', 'ref', 'inicio', 'fim'].flatMap((k) => (argv.includes(`--${k}`) ? [argv[argv.indexOf(`--${k}`) + 1]] : [])));
const posicionais = argv.filter((a) => !a.startsWith('--') && !valores.has(a));
const SR = 44100;
const VIDEO = /\.(mp4|webm|mov|mkv|m4v)$/i;
const AUDIO = /\.(wav|mp3|m4a|flac|ogg|aac|opus)$/i;

// ---------- ferramentas externas ----------
function acharFF(nome) {
	const pk = path.join(os.homedir(), 'AppData/Local/Microsoft/WinGet/Packages');
	const c = [nome];
	if (fs.existsSync(pk)) for (const d of fs.readdirSync(pk).filter((d) => d.startsWith('Gyan.FFmpeg'))) for (const s of fs.readdirSync(path.join(pk, d))) c.push(path.join(pk, d, s, 'bin', `${nome}.exe`));
	return c.find((x) => spawnSync(x, ['-version']).status === 0) ?? null;
}
const ff = acharFF('ffmpeg');
const ffprobe = acharFF('ffprobe');
// MediaPipe e PyTorch só têm pacote para as versões estáveis do Python: prefere 3.12, 3.11, 3.10
const py = [['py', '-3.12'], ['py', '-3.11'], ['py', '-3.10'], ['python'], ['python3'], ['py', '-3']].find(([p, ...a]) => spawnSync(p, [...a, '--version']).status === 0) ?? null;
const pyRun = (args, o = {}) => spawnSync(py[0], [...py.slice(1), ...args], {encoding: 'utf8', maxBuffer: 1 << 28, ...o});
const temModulo = (m) => !!py && pyRun(['-c', `import ${m}`]).status === 0;
const PACOTES = [
	{mod: 'demucs', pip: 'demucs', para: 'separar o baixo de uma mistura (HTDemucs). Baixa o PyTorch (~2 GB) e o modelo (~80 MB) na primeira vez.'},
	{mod: 'mediapipe', pip: 'mediapipe', para: 'mão e postura no vídeo (punho, ombros). ~100 MB.'},
	{mod: 'cv2', pip: 'opencv-python', para: 'ler o vídeo quadro a quadro para o MediaPipe. ~90 MB.'},
];

if (flag('preparar') || flag('instalar')) {
	console.log(`ffmpeg: ${ff ? 'ok' : 'FALTA (winget install Gyan.FFmpeg)'}`);
	console.log(`Python: ${py ? pyRun(['--version']).stdout.trim() : 'FALTA (https://www.python.org)'}`);
	const faltam = [];
	for (const p of PACOTES) {
		const ok = temModulo(p.mod);
		if (!ok) faltam.push(p.pip);
		console.log(`${p.pip}: ${ok ? 'ok' : 'falta'} · ${p.para}`);
	}
	console.log('Sem os pacotes Python o estúdio funciona: análise, comparação, espectrogramas e quadros do vídeo só precisam do ffmpeg.');
	if (flag('instalar') && faltam.length && py) {
		console.log(`\nInstalando: ${faltam.join(' ')}`);
		const r = spawnSync(py[0], [...py.slice(1), '-m', 'pip', 'install', '--user', ...faltam], {stdio: 'inherit'});
		process.exit(r.status ?? 1);
	} else if (faltam.length) console.log(`\nPara instalar: node scripts/estudio.mjs --instalar   (pip install --user ${faltam.join(' ')})`);
	process.exit(0);
}
if (!ff) {
	console.error('FALTA o ffmpeg: winget install Gyan.FFmpeg');
	process.exit(1);
}

// ---------- áudio ----------
function decodificar(arq, {inicio = null, fim = null, sr = SR} = {}) {
	const a = ['-v', 'error'];
	if (inicio != null) a.push('-ss', String(inicio));
	if (fim != null) a.push('-to', String(fim));
	a.push('-i', arq, '-vn', '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-');
	const r = spawnSync(ff, a, {maxBuffer: 1 << 30});
	if (r.status !== 0) throw new Error(`ffmpeg não leu ${arq}: ${r.stderr}`);
	return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length));
}
function separarBaixo(arq, pasta) {
	if (!temModulo('demucs')) throw new Error('separação pedida, mas o demucs não está instalado (node scripts/estudio.mjs --preparar)');
	console.log(`  separando o baixo de ${path.basename(arq)} (HTDemucs; leva alguns minutos na CPU)…`);
	const r = pyRun(['-m', 'demucs', '--two-stems=bass', '-n', 'htdemucs', '-o', pasta, arq], {stdio: 'inherit'});
	if (r.status !== 0) throw new Error('o demucs falhou');
	const saida = path.join(pasta, 'htdemucs', path.parse(arq).name, 'bass.wav');
	if (!fs.existsSync(saida)) throw new Error(`o demucs não gerou ${saida}`);
	return saida;
}
const mmss = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const r1 = (v) => (v == null || Number.isNaN(v) ? null : Math.round(v * 10) / 10);
const med = (xs) => {
	const s = [...xs].sort((a, b) => a - b);
	return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};
const dp = (xs) => {
	if (xs.length < 2) return null;
	const m = xs.reduce((a, b) => a + b, 0) / xs.length;
	return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
};
function rotuloPosicao(t, inicio, bpm, tempos) {
	if (!bpm) return '';
	const bt = (t - inicio) / (60 / bpm);
	if (bt < -0.25) return 'antes do 1';
	const c = Math.floor(bt / tempos + 1e-6) + 1;
	const tp = bt - (c - 1) * tempos;
	const sub = ['', 'e', '&', 'a'][Math.round((tp % 1) * 4) % 4];
	return `c.${c} t.${Math.floor(tp + 1e-6) + 1}${sub ? ` ${sub}` : ''}`;
}

// ---------- alinhamento nota a nota (sequência, estilo Needleman-Wunsch/DTW) ----------
// custo 0 mesma nota, 0.35 mesma nota em outra oitava, 0.5 altura incerta, 1 nota diferente; 0.8 pular.
// Depois ajusta tempoTocado = a·tempoRef + b nos pares certos (descarta os 20% piores e refaz):
// o "a" diz se você correu ou arrastou em relação à referência; o resto, o erro de cada nota.
function alinhar(tocadas, ref) {
	const n = tocadas.length, m = ref.length, G = 0.8;
	const custo = (x, y) => (x.midi == null || y.midi == null ? 0.5 : x.midi === y.midi ? 0 : (x.midi - y.midi) % 12 === 0 ? 0.35 : 1);
	const D = Array.from({length: n + 1}, () => new Float64Array(m + 1));
	const P = Array.from({length: n + 1}, () => new Uint8Array(m + 1));
	for (let i = 1; i <= n; i++) (D[i][0] = i * G), (P[i][0] = 1);
	for (let j = 1; j <= m; j++) (D[0][j] = j * G), (P[0][j] = 2);
	for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
		const d = D[i - 1][j - 1] + custo(tocadas[i - 1], ref[j - 1]), a = D[i - 1][j] + G, b = D[i][j - 1] + G;
		if (d <= a && d <= b) (D[i][j] = d), (P[i][j] = 0);
		else if (a <= b) (D[i][j] = a), (P[i][j] = 1);
		else (D[i][j] = b), (P[i][j] = 2);
	}
	const pares = [], extras = [], faltas = [];
	for (let i = n, j = m; i > 0 || j > 0;) {
		const p = i && j ? P[i][j] : i ? 1 : 2;
		if (p === 0) pares.push([i - 1, j - 1]), i--, j--;
		else if (p === 1) extras.push(i - 1), i--;
		else faltas.push(j - 1), j--;
	}
	pares.reverse();
	let usa = pares.filter(([i, j]) => custo(tocadas[i], ref[j]) < 0.4);
	let a = 1, b = 0;
	for (let it = 0; it < 3 && usa.length >= 4; it++) {
		const xs = usa.map(([, j]) => ref[j].t), ys = usa.map(([i]) => tocadas[i].t);
		const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length;
		const sxy = xs.reduce((s, v, k) => s + (v - mx) * (ys[k] - my), 0), sxx = xs.reduce((s, v) => s + (v - mx) ** 2, 0);
		a = sxx ? sxy / sxx : 1;
		b = my - a * mx;
		const res = usa.map(([i, j]) => Math.abs(tocadas[i].t - (a * ref[j].t + b)));
		const corte = [...res].sort((x, y) => x - y)[Math.floor(res.length * 0.8)];
		usa = usa.filter((_, k) => res[k] <= corte);
	}
	const linhas = pares.map(([i, j]) => {
		const x = tocadas[i], y = ref[j];
		return {t: x.t, tRef: y.t, midi: x.midi, midiRef: y.midi, erro: (x.t - (a * y.t + b)) * 1000, certa: custo(x, y) === 0 ? true : custo(x, y) === 0.35 ? 'oitava' : x.midi == null ? null : false, db: x.db};
	});
	return {linhas, extras: extras.map((i) => tocadas[i]), faltas: faltas.map((j) => ({...ref[j], tTocado: a * ref[j].t + b})), escala: a, deslocamento: b};
}

// ---------- grade de semicolcheia (modo livre com --bpm) ----------
function grade(notas, bpm, tempos) {
	const q = 60 / bpm / 4;
	const ts = notas.map((x) => x.t);
	// fase que deixa mais ataques perto da grade; depois corrige a deriva com uma reta
	let melhor = {f: 0, c: Infinity};
	for (let f = 0; f < q; f += q / 60) {
		const c = med(ts.map((t) => Math.abs(((t - f + q / 2) % q + q) % q - q / 2)));
		if (c < melhor.c) melhor = {f, c};
	}
	const desvio = (t, f) => ((t - f + q / 2) % q + q) % q - q / 2;
	const devs = ts.map((t) => desvio(t, melhor.f));
	const mx = ts.reduce((s, v) => s + v, 0) / ts.length, my = devs.reduce((s, v) => s + v, 0) / devs.length;
	const inc = ts.reduce((s, v, k) => s + (v - mx) * (devs[k] - my), 0) / Math.max(1e-9, ts.reduce((s, v) => s + (v - mx) ** 2, 0));
	const bpmReal = bpm / (1 + inc);
	const inicio = notas[0] ? notas[0].t - desvio(notas[0].t, melhor.f) : 0;
	const lin = notas.map((x, k) => ({...x, erro: (devs[k] - (my + inc * (x.t - mx))) * 1000, pos: Math.round(((x.t - inicio) / q) % 4 + 4) % 4}));
	const porPos = [0, 1, 2, 3].map((p) => {
		const e = lin.filter((x) => x.pos === p).map((x) => x.erro);
		return {nome: ['1', 'e', '&', 'a'][p], n: e.length, media: r1(e.length ? e.reduce((s, v) => s + v, 0) / e.length : null), dp: r1(dp(e))};
	});
	return {lin, inicio, bpmReal: r1(bpmReal), deriva: r1(inc * 1000), desvio: r1(dp(lin.map((x) => x.erro))), porPos, tempos};
}

// ---------- piores momentos, espectrograma e quadro do vídeo ----------
function pioresMomentos(itens, lim, n = 8, espaco = 0.5) {
	const peso = (x) => (x.falta ? 3 : x.certa === false ? 2.5 : Math.abs(x.erro ?? 0) / lim);
	const cand = itens.filter((x) => x.falta || x.certa === false || Math.abs(x.erro ?? 0) > lim);
	const esc = [];
	for (const x of cand.sort((a, b) => peso(b) - peso(a) || a.t - b.t)) {
		if (esc.length >= n) break;
		if (esc.every((y) => Math.abs(y.t - x.t) >= espaco)) esc.push(x);
	}
	return esc.sort((a, b) => a.t - b.t);
}
function espectrograma(wav, t, saida) {
	const r = spawnSync(ff, ['-v', 'error', '-y', '-ss', String(Math.max(0, t - 1)), '-t', '2', '-i', wav, '-lavfi', 'aresample=2400,showspectrumpic=s=720x300:legend=1:fscale=lin:color=fire:scale=log:gain=2', saida]);
	return r.status === 0 && fs.existsSync(saida);
}
function quadro(video, t, saida) {
	const r = spawnSync(ff, ['-v', 'error', '-y', '-ss', String(Math.max(0, t)), '-i', video, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', saida]);
	return r.status === 0 && fs.existsSync(saida);
}
function maoEPostura(video, pasta) {
	if (flag('sem-mao')) return null;
	if (!temModulo('mediapipe') || !temModulo('cv2')) return {pulado: 'mediapipe ou opencv não instalados (node scripts/estudio.mjs --preparar)'};
	console.log('  mão e postura no vídeo (MediaPipe)…');
	const saida = path.join(pasta, 'mao.json');
	const r = pyRun([path.join(raiz, 'scripts/estudio/maos.py'), video, saida]);
	if (r.status !== 0 || !fs.existsSync(saida)) return {pulado: `falhou: ${(r.stderr || r.stdout).trim().split('\n').at(-1)}`};
	return JSON.parse(fs.readFileSync(saida, 'utf8'));
}

// ---------- um trabalho ----------
function processar(entrada) {
	const ext = path.extname(entrada).toLowerCase();
	const base = entrada.slice(0, -ext.length);
	const nome = path.basename(base);
	const pasta = path.join(raiz, 'relatorios/estudio', nome);
	fs.rmSync(path.join(pasta, 'momentos'), {recursive: true, force: true});
	fs.mkdirSync(path.join(pasta, 'momentos'), {recursive: true});
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'radix-estudio-'));
	console.log(`\n${nome}`);
	const dados = {nome, gerado: new Date().toISOString(), entrada: path.basename(entrada)};
	let wav, video = null, itens = [], lim = 14, rotulo = (t) => '', resumo = [];
	const achar = (exts) => exts.map((e) => base + e).find((f) => fs.existsSync(f)) ?? null;

	if (ext === '.json') {
		// ---- pacote do take do app ----
		const p = JSON.parse(fs.readFileSync(entrada, 'utf8'));
		if (p.formato !== 'radix-take') throw new Error('JSON não é um pacote do take do Radix');
		wav = achar(['.wav']);
		if (!wav) throw new Error(`falta ${nome}.wav ao lado do JSON`);
		video = achar(['.webm', '.mp4', '.mov']);
		const sinal = decodificar(wav, {sr: p.sr});
		const res = avaliar(sinal, p.sr, p.esperado, p.opcoes);
		lim = p.opcoes.criterios?.tempoDesvio ?? 14;
		const tempos = p.tempos ?? p.opcoes.tempos ?? 4;
		rotulo = (t) => rotuloPosicao(t, res.inicio, p.bpm, tempos);
		itens = res.notasTake.map((x) => ({t: res.inicio + x.t + (x.erro ?? 0) / 1000, erro: x.erro, certa: x.certa, falta: x.erro == null && !x.fantasma, fantasma: x.fantasma, db: x.nivel}));
		dados.modo = 'pacote';
		dados.take = {drill: p.drill, titulo: p.titulo, bpm: p.bpm, data: p.data, hora: p.hora, latencia_ms: r1(p.lat * 1000), latencia_achada_no_clique: p.latRefinada, latencia_confiavel: p.confiavel};
		dados.celular = p.resumo;
		dados.pc = {nota: res.nota, aprovado: res.aprovado, desvio_ms: r1(res.tempo.desvio), media_ms: r1(res.tempo.media), deriva: r1(res.tempo.deriva), acerto_pct: r1(res.notas?.acerto), dinamica_db: r1(res.dinamica?.desvio), extras: res.contagem.extras, faltando: res.contagem.faltando};
		dados.itens = res.itens.map((i) => ({nome: i.nome, valor: r1(i.valor), limite: i.limite, ok: i.ok, info: !!i.info}));
		dados.groove = res.groove;
		dados.offsetVideo = p.video?.offset ?? 0;
		resumo.push(`Pacote do app: ${p.titulo} (${p.drill}) a ${p.bpm} BPM, ${p.data} ${p.hora ?? ''}.`);
		resumo.push(`Refeito no PC com a mesma avaliação: nota ${res.nota} (${res.aprovado ? 'aprovado' : 'reprovado'}); no celular deu ${p.resumo.nota}. ${Math.abs(res.nota - p.resumo.nota) > 2 ? 'DIFERENÇA: o WAV exportado ou a versão da análise mudou; olhe antes de concluir.' : 'Confere.'}`);
		resumo.push(`Tempo: desvio ±${r1(res.tempo.desvio)} ms${p.confiavel ? `, média ${r1(res.tempo.media) > 0 ? '+' : ''}${r1(res.tempo.media)} ms (+ = atrasado)` : ' (sem latência confiável: a média não vale)'}. Notas: ${r1(res.notas?.acerto) ?? '—'}%. Dinâmica: ±${r1(res.dinamica?.desvio) ?? '—'} dB. Extras ${res.contagem.extras}, faltando ${res.contagem.faltando}.`);
	} else {
		// ---- gravação livre ----
		const ini = opt('inicio') != null ? Number(opt('inicio')) : null, fim = opt('fim') != null ? Number(opt('fim')) : null;
		if (VIDEO.test(entrada)) video = entrada;
		let fonte = entrada;
		if (flag('separar')) fonte = separarBaixo(entrada, tmp);
		wav = path.join(pasta, 'audio.wav');
		spawnSync(ff, ['-v', 'error', '-y', ...(ini != null ? ['-ss', String(ini)] : []), ...(fim != null ? ['-to', String(fim)] : []), '-i', fonte, '-vn', '-ac', '1', '-ar', String(SR), wav]);
		const sinal = decodificar(wav);
		const notas = notasLivres(sinal, SR);
		dados.modo = 'livre';
		dados.notas_detectadas = notas.length;
		dados.trecho = {inicio: ini, fim};
		resumo.push(`Gravação livre: ${path.basename(entrada)}${flag('separar') ? ' (baixo separado com HTDemucs: artefatos da separação podem virar ataques falsos)' : ''}. ${notas.length} ataques detectados.`);
		const bpm = opt('bpm') ? Number(opt('bpm')) : null;
		const tempos = Number(opt('compasso', 4));
		if (opt('drill')) {
			if (!bpm) throw new Error('--drill precisa de --bpm');
			const prog = JSON.parse(fs.readFileSync(path.join(raiz, 'app/programa/programa.json'), 'utf8'));
			const d = prog.modulos.flatMap((m) => m.drills).find((x) => x.id === opt('drill'));
			if (!d) throw new Error(`drill ${opt('drill')} não existe`);
			const {eventos} = eventosDoDrill(d, 'EADG', new Date().toISOString().slice(0, 10));
			const s = 60 / bpm, voltas = d.voltas ?? 1, total = eventos.at(-1).t + eventos.at(-1).d;
			const esperado = [];
			for (let v = 0; v < voltas; v++) for (const e of eventos) esperado.push({...e, t: (v * total + e.t) * s, d: e.d * s});
			const primeiro = esperado.find((e) => !e.pausa);
			const inicio = (notas.find((x) => x.midi != null) ?? notas[0]).t - primeiro.t;
			const tp = temposPorCompasso(d.compasso);
			const res = avaliar(sinal, SR, esperado, {inicio, duracao: total * voltas * s, modo: d.modo ?? 'sequencia', bpm, tempos: tp, criterios: d.criterios, dinamica: d.dinamica, latenciaConfiavel: false});
			lim = d.criterios?.tempoDesvio ?? 14;
			rotulo = (t) => rotuloPosicao(t, res.inicio, bpm, tp);
			itens = res.notasTake.map((x) => ({t: res.inicio + x.t + (x.erro ?? 0) / 1000, erro: x.erro, certa: x.certa, falta: x.erro == null && !x.fantasma, db: x.nivel}));
			dados.drill = {id: d.id, titulo: d.titulo, bpm, nota: res.nota, aprovado: res.aprovado, desvio_ms: r1(res.tempo.desvio), acerto_pct: r1(res.notas?.acerto), dinamica_db: r1(res.dinamica?.desvio), extras: res.contagem.extras, faltando: res.contagem.faltando};
			dados.groove = res.groove;
			resumo.push(`Contra a linha do drill ${d.id} a ${bpm} BPM (início pelo primeiro ataque, sem latência: só a regularidade vale): nota ${res.nota}, desvio ±${r1(res.tempo.desvio)} ms, notas ${r1(res.notas?.acerto) ?? '—'}%, extras ${res.contagem.extras}, faltando ${res.contagem.faltando}.`);
		} else if (opt('ref')) {
			let fRef = opt('ref');
			if (flag('separar')) fRef = separarBaixo(fRef, tmp);
			const ref = notasLivres(decodificar(fRef), SR);
			const al = alinhar(notas, ref);
			lim = 25;
			itens = [...al.linhas.map((x) => ({...x})), ...al.faltas.map((x) => ({t: x.tTocado, falta: true, midiRef: x.midi}))].sort((a, b) => a.t - b.t);
			const certas = al.linhas.filter((x) => x.certa === true).length;
			const erros = al.linhas.filter((x) => x.certa === true).map((x) => x.erro);
			dados.comparacao = {referencia: path.basename(opt('ref')), notas_ref: ref.length, pares: al.linhas.length, certas, oitava: al.linhas.filter((x) => x.certa === 'oitava').length, erradas: al.linhas.filter((x) => x.certa === false).length, faltando: al.faltas.length, extras: al.extras.length, andamento_pct: r1((1 / al.escala - 1) * 100), desvio_ms: r1(dp(erros)), media_ms: r1(erros.length ? erros.reduce((s, v) => s + v, 0) / erros.length : null)};
			if (bpm) rotulo = (t) => rotuloPosicao(t, itens[0]?.t ?? 0, bpm, tempos);
			resumo.push(`Contra a referência ${path.basename(opt('ref'))} (${ref.length} notas): ${certas} certas, ${dados.comparacao.oitava} na oitava errada, ${dados.comparacao.erradas} erradas, ${al.faltas.length} faltando, ${al.extras.length} a mais. Andamento ${dados.comparacao.andamento_pct > 0 ? '+' : ''}${dados.comparacao.andamento_pct}% contra a referência; depois de descontar isso, desvio ±${dados.comparacao.desvio_ms} ms.`);
		} else if (bpm) {
			const g = grade(notas, bpm, tempos);
			lim = 20;
			rotulo = (t) => rotuloPosicao(t, g.inicio, bpm, tempos);
			itens = g.lin.map((x) => ({t: x.t, erro: x.erro, db: x.db, midi: x.midi}));
			dados.grade = {bpm_pedido: bpm, bpm_medido: g.bpmReal, deriva_ms_por_s: g.deriva, desvio_ms: g.desvio, bolso: g.porPos};
			resumo.push(`Grade de semicolcheia a ${bpm} BPM: andamento medido ${g.bpmReal} BPM, desvio ±${g.desvio} ms depois de tirar a deriva. Bolso: ${g.porPos.map((x) => `${x.nome} ${x.media ?? '—'}±${x.dp ?? '—'}`).join(' · ')} ms. Sem clique na gravação, a grade é ajustada à própria gravação: mede regularidade, não adiantado ou atrasado.`);
		} else {
			itens = notas.map((x) => ({t: x.t, db: x.db, midi: x.midi}));
			resumo.push('Sem --bpm, --drill ou --ref: só ataques, alturas e dinâmica. Dê uma referência para ter erros.');
		}
		const dbs = notas.map((x) => x.db);
		dados.dinamica = {mediana_db: r1(med(dbs)), dp_db: r1(dp(dbs))};
		dados.alturas = Object.entries(notas.filter((x) => x.midi != null).reduce((m, x) => ((m[nomeMidi(x.midi)] = (m[nomeMidi(x.midi)] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 12);
		dados.afinacao_cents = {mediana: r1(med(notas.filter((x) => x.cents != null).map((x) => x.cents))), dp: r1(dp(notas.filter((x) => x.cents != null).map((x) => x.cents)))};
		dados.offsetVideo = ini ?? 0;
	}

	// ---- piores momentos com espectrograma e quadro ----
	const pm = pioresMomentos(itens, lim);
	dados.momentos = pm.map((x, k) => {
		const id = String(k + 1).padStart(2, '0');
		const esp = espectrograma(wav, x.t, path.join(pasta, 'momentos', `${id}-espectro.png`));
		const qd = video ? quadro(video, Math.max(0, x.t - (dados.offsetVideo ?? 0)), path.join(pasta, 'momentos', `${id}-video.jpg`)) : false;
		const o = x.falta ? `faltou${x.midiRef != null ? ` (${nomeMidi(x.midiRef)})` : ''}` : x.certa === false ? `nota errada${x.midi != null ? ` (${nomeMidi(x.midi)}${x.midiRef != null ? ` no lugar de ${nomeMidi(x.midiRef)}` : ''})` : ''}` : `${x.erro > 0 ? '+' : ''}${Math.round(x.erro)} ms (${x.erro > 0 ? 'atrasado' : 'adiantado'})`;
		return {id, t: r1(x.t), minuto: mmss(x.t), posicao: rotulo(x.t), o, espectro: esp ? `momentos/${id}-espectro.png` : null, video: qd ? `momentos/${id}-video.jpg` : null};
	});
	dados.mao = video ? maoEPostura(video, pasta) ?? {pulado: 'pedido --sem-mao'} : null;

	// ---- arquivos ----
	fs.writeFileSync(path.join(pasta, 'dados.json'), JSON.stringify(dados, null, 1));
	const mao = dados.mao && !dados.mao.pulado ? dados.mao : null;
	const laudo = `# Estúdio · ${nome}

Rascunho gerado por \`scripts/estudio.mjs\` em ${dados.gerado.slice(0, 16).replace('T', ' ')}. O Claude completa com o diagnóstico (\`/estudio\`).

## Medido

${resumo.map((r) => `- ${r}`).join('\n')}
${dados.itens ? `\n| Medida | Valor | Limite | |\n|---|---|---|---|\n${dados.itens.map((i) => `| ${i.nome} | ${i.valor ?? '—'} | ${i.limite ?? '—'} | ${i.info ? 'info' : i.ok ? 'ok' : '**fora**'} |`).join('\n')}\n` : ''}${dados.groove?.semis ? `\nBolso por semicolcheia (ms, + = atrasado): ${dados.groove.semis.filter((x) => x.n).map((x) => `${x.nome} ${r1(x.media)}±${r1(x.dp)}`).join(' · ')}.${dados.groove.swing ? ` Swing ${r1(dados.groove.swing.media)}%.` : ''}${dados.groove.duracao ? ` Duração ${r1(dados.groove.duracao.razao)}% do escrito.` : ''}\n` : ''}
## Piores momentos

${dados.momentos.length ? `| # | Minuto | Onde | O quê |\n|---|---|---|---|\n${dados.momentos.map((m) => `| ${m.id} | ${m.minuto} | ${m.posicao || '—'} | ${m.o} |`).join('\n')}` : 'Nenhum momento fora do limite.'}

Espectrograma (0 a 1200 Hz, 2 s com o momento no meio) e quadro do vídeo de cada um em \`momentos/\` e em \`folha.html\`.

## Mão e postura (inferido, experimental)

${!video ? 'Sem vídeo.' : mao ? `${mao.amostras} quadros analisados (${mao.fps_analise} por segundo). ${['esquerda', 'direita'].map((l) => mao.lados?.[l] ? `Punho ${l}: flexão mediana ${mao.lados[l].flexao_mediana}°, p90 ${mao.lados[l].flexao_p90}°, ${mao.lados[l].pct_acima_30}% do tempo acima de 30° (visível em ${mao.lados[l].visivel_pct}% dos quadros).` : `Punho ${l}: pouco visível.`).join(' ')} Ombros: inclinação mediana ${mao.ombros?.inclinacao_mediana ?? '—'}°. Ângulos medidos na imagem 2D, com a câmera de frente: dependem do enquadramento; compare só vídeos gravados do mesmo jeito.` : `Não rodou: ${dados.mao?.pulado ?? 'sem vídeo'}.`}

## O que não foi medido

- Timbre, groove sentido e escolhas musicais: quem julga é o ouvido (o seu ou o de um professor).
- O Claude não ouve o áudio: tudo aqui sai dos números, dos espectrogramas e dos quadros.
${video ? '- O alinhamento vídeo e áudio vem do relógio do app (erro típico de 10 a 40 ms).\n' : ''}`;
	fs.writeFileSync(path.join(pasta, 'laudo.md'), laudo);
	fs.writeFileSync(path.join(pasta, 'folha.html'), folha(dados, resumo));
	fs.rmSync(tmp, {recursive: true, force: true});
	console.log(`  ${dados.momentos.length} momentos · relatório em ${path.relative(raiz, pasta)}`);
	return pasta;
}

function folha(d, resumo) {
	const e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
	return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Estúdio · ${e(d.nome)}</title>
<style>body{margin:0;background:#07080a;color:#f2efe8;font:15px/1.5 Inter,system-ui,sans-serif;padding:24px;max-width:1100px;margin:auto}
h1{font:700 28px "Space Grotesk",system-ui;letter-spacing:-.02em;margin:0 0 4px}.tl{font:11px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#9097a3}
ul{padding-left:18px;color:#c9ccd2}.m{display:grid;grid-template-columns:120px 1fr 260px;gap:14px;align-items:center;padding:14px 0;border-top:1px solid rgba(255,255,255,.08)}
.m b{font:600 20px "Space Grotesk",system-ui;color:#f5b84a}.m img{width:100%;border-radius:8px;display:block}.o{color:#ff7a3d}
@media(max-width:800px){.m{grid-template-columns:1fr}}</style></head><body>
<span class="tl">RADIX · ESTÚDIO · ${e(d.gerado.slice(0, 10))}</span><h1>${e(d.take?.titulo ?? d.nome)}</h1>
<ul>${resumo.map((r) => `<li>${e(r)}</li>`).join('')}</ul>
<h2 class="tl">Piores momentos</h2>
${d.momentos.map((m) => `<div class="m"><div><b>${e(m.minuto)}</b><div class="tl">${e(m.posicao)}</div><div class="o">${e(m.o)}</div></div><div>${m.espectro ? `<img src="${m.espectro}" alt="espectrograma">` : ''}</div><div>${m.video ? `<img src="${m.video}" alt="quadro do vídeo">` : ''}</div></div>`).join('') || '<p>Nenhum momento fora do limite.</p>'}
</body></html>`;
}

// ---------- o que processar ----------
let alvos = posicionais.map((p) => path.resolve(p));
if (!alvos.length) {
	const ent = path.join(raiz, 'entrada');
	const arqs = fs.readdirSync(ent).map((f) => path.join(ent, f));
	const pacotes = arqs.filter((f) => f.endsWith('.json') && /^radix-/.test(path.basename(f)));
	const bases = new Set(pacotes.map((f) => f.slice(0, -5)));
	const soltos = arqs.filter((f) => (AUDIO.test(f) || VIDEO.test(f)) && !bases.has(f.replace(/\.[^.]+$/, '')));
	alvos = [...pacotes, ...soltos].filter((f) => !fs.existsSync(path.join(raiz, 'relatorios/estudio', path.parse(f).name, 'laudo.md')));
	if (!alvos.length) {
		console.log('Nada novo em entrada/. Solte ali o pacote do take (json + wav + vídeo) ou uma gravação.');
		process.exit(0);
	}
}
let falhas = 0;
for (const a of alvos) {
	try {
		processar(a);
	} catch (e) {
		falhas++;
		console.error(`  ERRO: ${e.message}`);
	}
}
process.exit(falhas ? 1 : 0);
