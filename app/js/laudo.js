// Radix 3, fase 5: professor no bolso. Laudo de IA no próprio celular, com a SUA chave da API do
// Claude (guardada só neste aparelho, fora do estado e fora do backup). Vai para a API só um resumo
// em números (drills, BPM, desvios, acertos, sessões); nada de áudio, vídeo ou nome.
// A voz entre os takes já existe (professor.js); a mão pela câmera fica no estúdio do PC (maos.py)
// até uma prova de conceito no celular (docs/RADIX-3.md).
import * as E from './estado.js';
import * as H from './habito.js';
import * as Ap from './aprender.js';

let U = null;
export const instalar = (h) => (U = h);
const $ = (s, el = document) => el.querySelector(s);
const CHAVE = 'radix-chave-claude';
const ULTIMO = 'radix-laudo-ia';
const MODELO = 'claude-opus-5-5';
const SDK = 'https://esm.sh/@anthropic-ai/sdk';

export const temChave = () => !!localStorage.getItem(CHAVE);
const um = (v) => (v == null || Number.isNaN(v) ? null : Math.round(v * 10) / 10);
const media = (xs) => {
	const v = xs.filter((x) => x != null);
	return v.length ? um(v.reduce((s, x) => s + x, 0) / v.length) : null;
};

// O resumo que vai para a API: só números agregados dos últimos 21 dias.
export function resumo() {
	const desde = H.somaDias(E.hoje(), -21);
	const drills = [];
	for (const d of E.todosDrills()) {
		const p = E.estado.drills[d.id];
		const h = (p?.historico ?? []).filter((x) => x.data >= desde);
		if (!h.length) continue;
		const ult = h.slice(-10);
		drills.push({
			id: d.id, titulo: d.titulo, trilha: d.modulo.trilha, modulo: d.modulo.titulo,
			bpm: p.bpm, meta: d.bpm.meta, inicio: d.bpm.inicio, dominado: E.dominado(d), consolidado: Ap.consolidado(d),
			takes: h.length, aprovados: h.filter((x) => x.aprovado).length,
			nota: media(ult.map((x) => x.nota)), desvioMs: media(ult.map((x) => x.met?.dv)), acertoPct: media(ult.map((x) => x.met?.ac)), volumeDb: media(ult.map((x) => x.met?.dn)),
			reprovaComum: [...new Set(ult.flatMap((x) => x.met?.rep ?? []))].slice(0, 4),
		});
	}
	const ap = E.estado.aprender ?? {};
	const cal = Ap.calibracao();
	return {
		hoje: E.hoje(),
		minutosPlano: E.estado.config.minutos,
		diasComTreino21: Object.keys(E.estado.sessoes ?? {}).filter((k) => k >= desde && E.estado.sessoes[k] > 0).length,
		minutos21: Math.round(Object.entries(E.estado.sessoes ?? {}).filter(([k]) => k >= desde).reduce((s, [, v]) => s + v, 0)),
		desvioPorSemana8: H.curvaTempo(8).map(um),
		drills,
		testeFrio: Object.entries(ap.frio ?? {}).map(([id, f]) => ({id, d2: f.feitos?.d2?.nota ?? null, d7: f.feitos?.d7?.nota ?? null})),
		calibracao: cal ? {erroMedio: um(cal.erro), vies: um(cal.vies)} : null,
		vetos: Object.entries(ap.vetos ?? {}).map(([id, v]) => ({id, motivo: v.motivo})),
		corpo: Object.entries(ap.corpo ?? {}).filter(([k]) => k >= desde).map(([k, v]) => `${k}:${v}`),
		rodizios: (ap.rodizios ?? []).filter((r) => r.data >= desde).map((r) => ({custo: um(r.custo), voltas: r.voltas.map(um)})),
		banda: (E.estado.banda?.sessoes ?? []).filter((s) => s.data >= desde).slice(-12).map((s) => ({tipo: s.tipo, modo: s.modo ?? s.nivel, resumo: s.resumo})),
		som: (E.estado.som?.labs ?? []).filter((s) => s.data >= desde).slice(-8).map((s) => ({tecnica: s.tecnica, alvo: s.duracao_alvo, ataqueDb: um(s.ataqueDp), duracaoPct: um(s.duracao), ruidoDb: um(s.ruido)})),
	};
}

const SISTEMA = `Você é o professor de baixo de um aluno avançado que treina com o app Radix. O app mede, a cada take, regularidade do tempo (desvio em ms; meta ≤ 12), notas certas (%), volume (variação em dB) e outras medidas; você recebe só esses números agregados, em JSON.

Escreva em português do Brasil, direto, sem motivação vazia e sem elogio genérico. Cada afirmação sai de um número do JSON: cite o número. Não invente dado que não está lá. Diga o que os números não mostram (timbre, groove sentido, musicalidade: quem julga é o aluno ou um professor que ouve).

Formato, em texto simples com títulos curtos:
1. Onde você está (3 linhas, com números).
2. Onde travou (o drill ou medida que mais segura o progresso, e por quê, pelos números).
3. Plano para os próximos 7 dias (3 a 5 itens, cada um com o drill pelo título, BPM e o que observar).
4. O que estes números não dizem (1 ou 2 linhas).
No máximo 300 palavras.`;

export async function gerar() {
	const chave = localStorage.getItem(CHAVE);
	if (!chave) throw new Error('Sem chave da API.');
	const {default: Anthropic} = await import(SDK);
	const client = new Anthropic({apiKey: chave, dangerouslyAllowBrowser: true});
	const r = await client.beta.messages.create({
		model: MODELO,
		max_tokens: 16000,
		output_config: {effort: 'medium'},
		betas: ['server-side-fallback-2026-07-01'],
		fallbacks: 'default',
		system: SISTEMA,
		messages: [{role: 'user', content: `Meus números (JSON):\n${JSON.stringify(resumo())}`}],
	});
	if (r.stop_reason === 'refusal') throw new Error('O modelo recusou gerar o laudo. Tente de novo mais tarde.');
	const texto = r.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
	if (!texto) throw new Error('Resposta vazia.');
	const out = {data: E.hoje(), texto, modelo: r.model};
	localStorage.setItem(ULTIMO, JSON.stringify(out));
	return out;
}

export function tela() {
	const ult = (() => {
		try {
			return JSON.parse(localStorage.getItem(ULTIMO));
		} catch {
			return null;
		}
	})();
	U.tela.innerHTML = `<a class="voltar" href="#ferramentas">‹ Ferramentas</a>
	<h1>Laudo de IA</h1>
	<p class="sub">Opcional. Um laudo de professor escrito pelo Claude a partir dos seus números das últimas 3 semanas, direto no celular. Usa a sua chave da API (cobrada na sua conta Anthropic, alguns centavos por laudo).</p>
	${temChave() ? `<div class="botoes"><button class="principal grande" id="lgerar">Gerar laudo agora</button></div><p class="peq">Chave guardada só neste aparelho. <button class="fantasma-btn" id="ltirar">Apagar a chave</button></p>`
		: `<div class="form"><label>Chave da API do Claude<input id="lchave" type="password" autocomplete="off" placeholder="sk-ant-..."></label></div>
		<div class="botoes"><button class="principal" id="lsalvar">Guardar neste aparelho</button></div>
		<p class="peq">Crie a chave em console.anthropic.com. Ela fica só neste celular: não vai para o backup nem para o site. Quem pega o celular desbloqueado pode usá-la; apague quando quiser.</p>`}
	<details class="peq"><summary>O que é enviado</summary><pre class="json-laudo">${U.esc(JSON.stringify(resumo(), null, 1))}</pre></details>
	<div id="lres">${ult ? `<h2>Laudo de ${ult.data}</h2><div class="laudo-ia">${U.esc(ult.texto)}</div>` : ''}</div>
	<p class="peq">Não verificado: o laudo lê números; ele não ouve você tocar. A revisão profunda continua sendo o /revisar no PC com o backup.</p>`;
	$('#lsalvar')?.addEventListener('click', () => {
		const v = $('#lchave').value.trim();
		if (!/^sk-ant-/.test(v)) return U.toast?.('Isso não parece uma chave da API (começa com sk-ant-).');
		localStorage.setItem(CHAVE, v);
		tela();
	});
	$('#ltirar')?.addEventListener('click', () => {
		localStorage.removeItem(CHAVE);
		tela();
	});
	$('#lgerar')?.addEventListener('click', async () => {
		const b = $('#lgerar');
		b.disabled = true;
		b.textContent = 'Escrevendo o laudo…';
		try {
			const r = await gerar();
			$('#lres').innerHTML = `<h2>Laudo de ${r.data}</h2><div class="laudo-ia">${U.esc(r.texto)}</div>`;
		} catch (e) {
			$('#lres').innerHTML = `<p class="erro">${U.esc(e?.status === 401 ? 'Chave recusada pela API.' : e?.status === 429 ? 'Limite da API atingido; tente daqui a pouco.' : e?.message ?? 'Falhou.')}</p>`;
		}
		b.disabled = false;
		b.textContent = 'Gerar laudo agora';
	});
}
