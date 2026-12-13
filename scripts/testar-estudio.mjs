// Teste do estúdio no PC: monta um pacote do take sintético (baixo de harmônicos, com 3 erros
// plantados), um vídeo de teste e uma referência limpa; roda scripts/estudio.mjs nos três modos
// (pacote, --bpm, --ref) e confere se os erros aparecem nos piores momentos.
// Uso: node scripts/testar-estudio.mjs   (precisa do ffmpeg; não precisa de Python)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseLinha} from '../app/js/musica.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ff = (() => {
	const pk = path.join(os.homedir(), 'AppData/Local/Microsoft/WinGet/Packages');
	const c = ['ffmpeg'];
	if (fs.existsSync(pk)) for (const d of fs.readdirSync(pk).filter((d) => d.startsWith('Gyan.FFmpeg'))) for (const s of fs.readdirSync(path.join(pk, d))) c.push(path.join(pk, d, s, 'bin', 'ffmpeg.exe'));
	return c.find((x) => spawnSync(x, ['-version']).status === 0);
})();
if (!ff) {
	console.log('FALTA o ffmpeg');
	process.exit(1);
}
const sr = 44100, BPM = 96, s = 60 / BPM, inicio = 1.0;
const linha = '(A5:8 A7 D5 D7 G5 D7 D5 A7)*2 | (E3:8 E5 A3 A5 D3 A5 A3 E5)*2';
const {eventos} = parseLinha(linha);
const total = eventos.at(-1).t + eventos.at(-1).d;
const ATRASO = 4, ERRADA = 9, FALTA = 13;
function sintetizar(erros) {
	const x = new Float32Array(Math.ceil((inicio + total * s + 1.5) * sr));
	eventos.forEach((e, i) => {
		if (e.pausa || (erros && i === FALTA)) return;
		const midi = erros && i === ERRADA ? e.midi + 2 : e.midi;
		const f = 440 * 2 ** ((midi - 69) / 12);
		const t0 = inicio + e.t * s + (erros && i === ATRASO ? 0.035 : 0);
		const n = Math.round(e.d * s * 0.95 * sr), i0 = Math.round(t0 * sr);
		for (let k = 0; k < n && i0 + k < x.length; k++) {
			// ataque de 4 ms, decaimento de corda e soltura de 40 ms (corte seco vira ataque falso)
			const sol = Math.round(0.04 * sr);
			const t = k / sr, env = Math.min(1, t / 0.004) * Math.exp(-t * 2.5) * (k > n - sol ? ((n - k) / sol) ** 2 : 1);
			let v = 0;
			for (let h = 1; h <= 6; h++) v += (Math.sin(2 * Math.PI * f * h * t + h) / h) * Math.exp(-t * h * 1.5);
			x[i0 + k] += 0.3 * env * v;
		}
	});
	return x;
}
function gravarWav(arq, x) {
	const b = Buffer.alloc(44 + x.length * 2);
	b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
	b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24);
	b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
	for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
	fs.writeFileSync(arq, b);
}
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'radix-teste-estudio-'));
const nome = 'radix-teste-estudio';
const com = sintetizar(true);
gravarWav(path.join(pasta, `${nome}.wav`), com);
gravarWav(path.join(pasta, 'referencia.wav'), sintetizar(false));
spawnSync(ff, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc=size=320x240:rate=30:duration=${(com.length / sr).toFixed(2)}`, '-c:v', 'libvpx', '-b:v', '300k', path.join(pasta, `${nome}.webm`)]);
const esperado = eventos.map((e) => ({...e, t: e.t * s, d: e.d * s}));
fs.writeFileSync(path.join(pasta, `${nome}.json`), JSON.stringify({formato: 'radix-take', versao: 1, drill: 'teste', titulo: 'Teste do estúdio', bpm: BPM, tempos: 4, data: '2026-12-13', hora: '12:00', sr, lat: 0, latRefinada: true, confiavel: true,
	esperado, opcoes: {inicio, duracao: total * s, modo: 'sequencia', bpm: BPM, tempos: 4, latenciaConfiavel: true, criterios: {}, dinamica: null}, resumo: {nota: 0}, video: {mime: 'video/webm', offset: 0}}));

let falhas = 0;
const ok = (c, msg) => {
	console.log(`${c ? 'ok   ' : 'FALHA'} ${msg}`);
	if (!c) falhas++;
};
const rodar = (args) => spawnSync(process.execPath, [path.join(raiz, 'scripts/estudio.mjs'), ...args, '--sem-mao'], {encoding: 'utf8'});
const ler = (n) => JSON.parse(fs.readFileSync(path.join(raiz, 'relatorios/estudio', n, 'dados.json'), 'utf8'));
const em = (m, i) => Math.abs(m.t - (inicio + eventos[i].t * s)) < 0.12;

// 1) pacote
let r = rodar([path.join(pasta, `${nome}.json`)]);
ok(r.status === 0, `pacote processado${r.status ? `: ${r.stderr}` : ''}`);
if (!r.status) {
	const d = ler(nome);
	ok(d.momentos.some((m) => em(m, ATRASO) && /\+3\d ms/.test(m.o)), `atraso plantado de 35 ms na nota ${ATRASO + 1} achado (${d.momentos.find((m) => em(m, ATRASO))?.o ?? 'não'})`);
	ok(d.momentos.some((m) => em(m, ERRADA) && /errada/.test(m.o)), `nota errada plantada achada (${d.momentos.find((m) => em(m, ERRADA))?.o ?? 'não'})`);
	ok(d.momentos.some((m) => em(m, FALTA) && /faltou/.test(m.o)), `nota faltando achada (${d.momentos.find((m) => em(m, FALTA))?.o ?? 'não'})`);
	ok(d.momentos.every((m) => m.espectro && m.video), 'espectrograma e quadro do vídeo de cada momento');
	ok(d.momentos.find((m) => em(m, ATRASO))?.posicao === 'c.1 t.3', `compasso e tempo do atraso (${d.momentos.find((m) => em(m, ATRASO))?.posicao})`);
}
if (process.env.SO_PACOTE) process.exit(0);
// 2) --ref
r = rodar([path.join(pasta, `${nome}.wav`), '--ref', path.join(pasta, 'referencia.wav')]);
ok(r.status === 0, `comparação com referência${r.status ? `: ${r.stderr}` : ''}`);
if (!r.status) {
	const c = ler(nome).comparacao;
	ok(c && c.erradas >= 1 && c.faltando >= 1, `referência: ${c?.certas} certas, ${c?.erradas} erradas, ${c?.faltando} faltando, andamento ${c?.andamento_pct}%`);
}
// 3) --bpm
r = rodar([path.join(pasta, `${nome}.wav`), '--bpm', String(BPM)]);
ok(r.status === 0, `grade a ${BPM} BPM${r.status ? `: ${r.stderr}` : ''}`);
if (!r.status) {
	const g = ler(nome).grade;
	ok(g && Math.abs(g.bpm_medido - BPM) < 1.5, `andamento medido ${g?.bpm_medido} BPM`);
}
fs.rmSync(pasta, {recursive: true, force: true});
if (!process.env.MANTER) fs.rmSync(path.join(raiz, "relatorios/estudio", nome), {recursive: true, force: true});
console.log(falhas ? `\n${falhas} falha(s).` : '\nEstúdio: tudo certo.');
process.exit(falhas ? 1 : 0);
