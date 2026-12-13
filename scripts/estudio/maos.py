"""Mão e postura no vídeo do take (Radix 2, fase 4, experimental).

Uso: python scripts/estudio/maos.py video.webm saida.json

MediaPipe Pose, 10 quadros por segundo. Para cada lado do corpo mede a flexão do punho: o ângulo
entre o antebraço (cotovelo -> punho) e a mão (punho -> base do indicador). 0 graus = punho reto.
Acima de ~30 graus por muito tempo é o que os guias de prevenção de tendinite pedem para evitar.
Também mede a inclinação da linha dos ombros. Tudo em 2D, na imagem: o número depende do ângulo da
câmera, então só vale comparar vídeos gravados do mesmo jeito. É inferência, não medida clínica.
"""
import json
import math
import sys

import cv2
import mediapipe as mp


def angulo(a, b, c):
    """Ângulo de desvio em b entre os segmentos a->b e b->c (0 = alinhados)."""
    v1 = (b.x - a.x, b.y - a.y)
    v2 = (c.x - b.x, c.y - b.y)
    n1 = math.hypot(*v1)
    n2 = math.hypot(*v2)
    if n1 < 1e-6 or n2 < 1e-6:
        return None
    cos = max(-1.0, min(1.0, (v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2)))
    return math.degrees(math.acos(cos))


def pct(xs, p):
    s = sorted(xs)
    if not s:
        return None
    k = min(len(s) - 1, max(0, round(p * (len(s) - 1))))
    return round(s[k], 1)


def main(video, saida):
    cap = cv2.VideoCapture(video)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    if not fps or fps > 240:
        fps = 30
    passo = max(1, round(fps / 10))
    P = mp.solutions.pose.PoseLandmark
    lados = {
        "esquerda": (P.LEFT_ELBOW, P.LEFT_WRIST, P.LEFT_INDEX),
        "direita": (P.RIGHT_ELBOW, P.RIGHT_WRIST, P.RIGHT_INDEX),
    }
    medidas = {k: [] for k in lados}
    ombros = []
    serie = []
    total = 0
    i = 0
    with mp.solutions.pose.Pose(static_image_mode=False, model_complexity=1) as pose:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            if i % passo == 0:
                total += 1
                r = pose.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
                ponto = {"t": round(i / fps, 2)}
                if r.pose_landmarks:
                    lm = r.pose_landmarks.landmark
                    for lado, (c, p, ix) in lados.items():
                        if min(lm[c].visibility, lm[p].visibility, lm[ix].visibility) > 0.6:
                            a = angulo(lm[c], lm[p], lm[ix])
                            if a is not None:
                                medidas[lado].append(a)
                                ponto[lado] = round(a, 1)
                    le, ld = lm[P.LEFT_SHOULDER], lm[P.RIGHT_SHOULDER]
                    if min(le.visibility, ld.visibility) > 0.6:
                        ombros.append(math.degrees(math.atan2(le.y - ld.y, le.x - ld.x)))
                serie.append(ponto)
            i += 1
    cap.release()
    out = {
        "fps_video": round(fps, 1),
        "fps_analise": round(fps / passo, 1),
        "amostras": total,
        "lados": {},
        "ombros": {"inclinacao_mediana": pct([abs(o) if abs(o) < 90 else 180 - abs(o) for o in ombros], 0.5)},
        "serie": serie,
        "nota": "2D na imagem, experimental: compare só vídeos gravados do mesmo jeito.",
    }
    for lado, xs in medidas.items():
        if len(xs) >= max(5, total * 0.2):
            out["lados"][lado] = {
                "flexao_mediana": pct(xs, 0.5),
                "flexao_p90": pct(xs, 0.9),
                "pct_acima_30": round(100 * sum(1 for x in xs if x > 30) / len(xs)),
                "visivel_pct": round(100 * len(xs) / max(1, total)),
            }
    with open(saida, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
