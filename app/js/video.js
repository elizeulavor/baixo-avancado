// Vídeo junto do take (Radix 2, fase 4): câmera gravada no mesmo relógio do áudio. O vídeo não entra
// na nota; serve para rever o take com os erros marcados e para o estúdio no PC (mão e postura).
// O instante em que o MediaRecorder começa é anotado no relógio do AudioContext; a diferença para a
// primeira amostra do áudio é o deslocamento que alinha os dois (erro típico de 10 a 40 ms).

const TIPOS = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
export const suportado = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

export async function abrirCamera() {
	return navigator.mediaDevices.getUserMedia({video: {facingMode: 'user', width: {ideal: 960}, height: {ideal: 540}, frameRate: {ideal: 30}}, audio: false});
}
export function fecharCamera(stream) {
	stream?.getTracks().forEach((t) => t.stop());
}

// agora: função do relógio do áudio (A.agora). Devolve {parar(): Promise<{blob, mime, inicioCtx}>}
export function gravarVideo(stream, agora) {
	const mime = TIPOS.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? '';
	const rec = new MediaRecorder(stream, mime ? {mimeType: mime, videoBitsPerSecond: 1_800_000} : {videoBitsPerSecond: 1_800_000});
	const partes = [];
	let inicioCtx = null;
	rec.ondataavailable = (e) => e.data?.size && partes.push(e.data);
	rec.onstart = () => (inicioCtx = agora());
	rec.start(1000);
	return {
		parar: () => new Promise((ok) => {
			if (rec.state === 'inactive') return ok(null);
			rec.onstop = () => ok(partes.length ? {blob: new Blob(partes, {type: rec.mimeType || mime || 'video/webm'}), mime: rec.mimeType || mime, inicioCtx} : null);
			rec.stop();
		}),
	};
}
export const extensao = (mime) => (/mp4/.test(mime ?? '') ? 'mp4' : 'webm');
