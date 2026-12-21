import argparse
import sys

import numpy as np
from PIL import Image

__author__ = "Ciber-E (Cristino)"

RAIO_HORIZONTE = 0.8
DISTANCIA_PADRAO = 26.0
PITCH_PADRAO = 0.16
TEMPO_FIXA = 8.0
TEMPO_TRANSICAO = 3.0
PASSOS_MAXIMOS = 180
LIMITE_DISTANCIA = 70.0
ROTACAO_AUTOMATICA = 0.0015 * 60.0

PALETAS = (
    ((1.00, 0.42, 0.02), (1.00, 0.82, 0.18), (1.00, 0.97, 0.70)),
    ((0.05, 0.25, 1.00), (0.20, 0.65, 1.00), (0.80, 0.95, 1.00)),
    ((0.80, 0.05, 0.70), (1.00, 0.30, 0.90), (1.00, 0.85, 0.97)),
    ((0.00, 0.55, 0.15), (0.30, 1.00, 0.40), (0.85, 1.00, 0.85)),
    ((0.80, 0.02, 0.02), (1.00, 0.25, 0.10), (1.00, 0.80, 0.60)),
    ((0.40, 0.10, 0.90), (0.70, 0.40, 1.00), (0.95, 0.90, 1.00)),
)


def cores_no_tempo(t):
    ciclo = TEMPO_FIXA + TEMPO_TRANSICAO
    idx = int(t // ciclo)
    dentro = t - idx * ciclo
    a = np.array(PALETAS[idx % len(PALETAS)], dtype=np.float64)
    b = np.array(PALETAS[(idx + 1) % len(PALETAS)], dtype=np.float64)
    k = 0.0 if dentro <= TEMPO_FIXA else (dentro - TEMPO_FIXA) / TEMPO_TRANSICAO
    k = k * k * (3.0 - 2.0 * k)
    return a + (b - a) * k


def _suavizar(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _fract(x):
    return x - np.floor(x)


def _hash(x, y):
    return _fract(np.sin(x * 127.1 + y * 311.7) * 43758.5453)


def _misturar(a, b, t):
    return a + (b - a) * t


def _ruido(x, y):
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    fx = fx * fx * (3.0 - 2.0 * fx)
    fy = fy * fy * (3.0 - 2.0 * fy)
    a = _hash(ix, iy)
    b = _hash(ix + 1.0, iy)
    c = _hash(ix, iy + 1.0)
    d = _hash(ix + 1.0, iy + 1.0)
    return _misturar(_misturar(a, b, fx), _misturar(c, d, fx), fy)


def _fbm(x, y):
    v = np.zeros_like(x)
    amp = 0.5
    for _ in range(4):
        v = v + amp * _ruido(x, y)
        x = x * 2.03
        y = y * 2.03
        amp *= 0.5
    return v


def _estrelas(d, c1, c2):
    sx = np.arctan2(d[:, 2], d[:, 0]) * 70.0
    sy = np.arcsin(np.clip(d[:, 1], -1.0, 1.0)) * 70.0
    cx, cy = np.floor(sx), np.floor(sy)
    fx, fy = (sx - cx) - 0.5, (sy - cy) - 0.5
    r = _hash(cx, cy)
    s = (r >= 0.96) * _suavizar(0.35, 0.0, np.hypot(fx, fy))
    k = (0.4 + 0.6 * _hash(cx + 7.0, cy + 7.0))[:, None]
    tint = c2 * (1.0 - k) + k
    nebulosa = c1 * ((_fbm(sx * 0.05 + 3.0, sy * 0.05 + 3.0) ** 3) * 0.18)[:, None]
    return tint * (s * (0.5 + r))[:, None] + nebulosa


def _normalizar(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def renderizar(largura=640, altura=360, tempo=0.0, yaw=0.0, pitch=PITCH_PADRAO,
               distancia=DISTANCIA_PADRAO, cores=None, raio=RAIO_HORIZONTE):
    if cores is None:
        cores = cores_no_tempo(tempo)
    c1, c2, c3 = (np.asarray(c, dtype=np.float64) for c in cores)

    xs = np.arange(largura, dtype=np.float64) + 0.5
    ys = altura - (np.arange(altura, dtype=np.float64) + 0.5)
    gx, gy = np.meshgrid(xs, ys)
    uvx = ((gx - 0.5 * largura) / altura).ravel()
    uvy = ((gy - 0.5 * altura) / altura).ravel()
    n = uvx.size

    cam = distancia * np.array([np.sin(yaw) * np.cos(pitch),
                                np.sin(pitch),
                                np.cos(yaw) * np.cos(pitch)])
    fwd = -cam / np.linalg.norm(cam)
    rgt = _normalizar(np.cross(fwd, np.array([0.0, 1.0, 0.0])))
    up = np.cross(rgt, fwd)
    direcao = _normalizar(fwd[None, :] * 1.5 + rgt[None, :] * uvx[:, None] + up[None, :] * uvy[:, None])

    cor = np.zeros((n, 3))
    alfa = np.zeros(n)
    minr = np.full(n, 100.0)
    acertou = np.zeros(n, dtype=bool)
    dir_final = direcao.copy()

    idx = np.arange(n)
    P = np.tile(cam, (n, 1))
    D = direcao.copy()

    for _ in range(PASSOS_MAXIMOS):
        if idx.size == 0:
            break
        r = np.linalg.norm(P, axis=1)
        minr[idx] = np.minimum(minr[idx], r)
        bateu = r < raio
        saiu = (~bateu) & (r > LIMITE_DISTANCIA) & (np.sum(P * D, axis=1) > 0.0)
        parar = bateu | saiu
        if parar.any():
            acertou[idx[bateu]] = True
            dir_final[idx[parar]] = D[parar]
            manter = ~parar
            idx, P, D, r = idx[manter], P[manter], D[manter], r[manter]
            if idx.size == 0:
                break

        dt = 0.06 + 0.055 * r
        anterior = P.copy()
        c = np.cross(P, D)
        h2 = np.sum(c * c, axis=1)
        D = _normalizar(D - (1.5 * raio * h2 / r ** 5 * dt)[:, None] * P)
        P = P + D * dt[:, None]

        cruzou = (anterior[:, 1] * P[:, 1] < 0.0) & (alfa[idx] < 0.98)
        if not cruzou.any():
            continue
        k = np.nonzero(cruzou)[0]
        pa, pp = anterior[k], P[k]
        t = pa[:, 1] / (pa[:, 1] - pp[:, 1])
        q = pa + (pp - pa) * t[:, None]
        rr = np.hypot(q[:, 0], q[:, 2])
        dentro = (rr > 2.3 * raio) & (rr < 7.0 * raio)
        if not dentro.any():
            continue
        k, q, rr = k[dentro], q[dentro], rr[dentro]
        Dk = D[k]

        ang = np.arctan2(q[:, 2], q[:, 0])
        rn = rr / raio
        giro = ang + tempo * 2.2 / rn ** 1.5
        ruido = _fbm(giro * 3.0, rn * 2.2)
        faixa = _fbm(giro * 9.0, rn * 7.0 - tempo * 0.3)
        borda = _suavizar(2.3, 3.0, rn) * (1.0 - _suavizar(4.2, 7.0, rn))
        calor = (2.6 / rn) ** 1.4

        dc = _misturar(c1, c2, np.clip(calor * 1.6, 0.0, 1.0)[:, None])
        dc = _misturar(dc, c3, np.clip(calor * 1.2 - 0.6, 0.0, 1.0)[:, None])

        tang = _normalizar(np.stack([-q[:, 2], np.zeros_like(rr), q[:, 0]], axis=1))
        dop = np.clip(1.0 + 0.7 * np.sum(tang * -Dk, axis=1), 0.25, 2.2)

        intensidade = (0.35 + 1.6 * calor) * (0.35 + 1.1 * ruido) * (0.6 + 0.8 * faixa) * dop
        a = np.clip(borda * (0.55 + 0.45 * ruido), 0.0, 1.0)

        alvo = idx[k]
        alfa_k = alfa[alvo]
        cor[alvo] += dc * (intensidade * a * (1.0 - alfa_k))[:, None]
        alfa[alvo] = alfa_k + a * (1.0 - alfa_k)

    if idx.size:
        dir_final[idx] = D

    livre = ~acertou
    if livre.any():
        cor[livre] += _estrelas(dir_final[livre], c1, c2) * (1.0 - alfa[livre])[:, None]
        anel = np.exp(-(minr[livre] - raio) * 1.6 / raio * 2.0) * 0.30
        cor[livre] += c2 * anel[:, None]

    cor = 1.0 - np.exp(-cor * 1.35)
    vinheta = 1.0 - 0.55 * (uvx ** 2 + uvy ** 2)
    cor[livre] *= vinheta[livre][:, None]
    cor = np.clip(cor, 0.0, 1.0) ** 0.95

    imagem = (cor * 255.0 + 0.5).astype(np.uint8)
    return imagem.reshape(altura, largura, 3)


def salvar_imagem(caminho, imagem):
    Image.fromarray(imagem, "RGB").save(caminho)


def salvar_animacao(caminho, quadros, fps):
    imagens = [Image.fromarray(q, "RGB") for q in quadros]
    imagens[0].save(caminho, save_all=True, append_images=imagens[1:],
                    duration=int(round(1000 / fps)), loop=0)


def principal(argv=None):
    ap = argparse.ArgumentParser(description="Renderiza o buraco negro de energia amarela em Python.")
    ap.add_argument("--largura", type=int, default=640)
    ap.add_argument("--altura", type=int, default=360)
    ap.add_argument("--tempo", type=float, default=0.0)
    ap.add_argument("--yaw", type=float, default=0.0)
    ap.add_argument("--pitch", type=float, default=PITCH_PADRAO)
    ap.add_argument("--distancia", type=float, default=DISTANCIA_PADRAO)
    ap.add_argument("--saida", default=None)
    ap.add_argument("--animar", type=float, default=0.0)
    ap.add_argument("--fps", type=int, default=12)
    args = ap.parse_args(argv)

    if args.animar > 0:
        total = max(1, int(args.animar * args.fps))
        quadros = []
        for i in range(total):
            dt = i / args.fps
            quadros.append(renderizar(args.largura, args.altura, args.tempo + dt,
                                      args.yaw + ROTACAO_AUTOMATICA * dt,
                                      args.pitch, args.distancia))
            print(f"quadro {i + 1}/{total}", file=sys.stderr)
        saida = args.saida or "buraco-negro.gif"
        salvar_animacao(saida, quadros, args.fps)
    else:
        saida = args.saida or "buraco-negro.png"
        salvar_imagem(saida, renderizar(args.largura, args.altura, args.tempo,
                                        args.yaw, args.pitch, args.distancia))
    print(saida)


if __name__ == "__main__":
    principal()
