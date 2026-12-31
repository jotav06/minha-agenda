"""Extrai do mosaico oficial as placas que não têm arquivo no Wikimedia Commons.

Fonte: "Mosaico de Placas de Sinalização" do Manual Brasileiro de Sinalização de
Trânsito (CONTRAN), volumes I a III. Ato oficial: não é protegido por direito
autoral (Lei 9.610/98, art. 8º, IV). Requer `pdftotext` e `pdftoppm` (poppler-utils)
e Pillow.

Uso:
    python3 scripts/cnh/mosaic_signs.py "Mosaico de Placas de Sinalização.pdf"

Cada placa é localizada pela posição do seu código na página (a ordem das imagens
dentro do PDF não é a ordem do mosaico), recortada da página renderizada, com o
fundo em volta transparente. Grava só as que faltam em `frontend/public/assets/placas/`.
"""

from __future__ import annotations

import re
import subprocess
import sys
import tempfile
from collections import deque
from pathlib import Path

from mosaic_codes import MOSAIC_CODES
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SIGNS = ROOT / "frontend/public/assets/placas"
CREDITS = SIGNS / "CREDITOS-MOSAICO.md"

NEEDED = MOSAIC_CODES
DPI = 600
SCALE = DPI / 72
WIDTH = 330  # mesma largura das placas vindas do Commons
CODE = re.compile(r"^((R|A)-\d+[a-e]?|(DEF|SAU|TNA|THC|TAR)-\d+)$")
WORD = re.compile(
    r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]+)</word>'
)


def run(*command: str) -> str:
    # Ferramenta local de build: o único argumento externo é o caminho do PDF.
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout  # noqa: S603


def labels(pdf: str) -> dict[str, tuple[int, float, float]]:
    """Código → (página, centro x, topo do rótulo), em pontos."""
    html = run("pdftotext", "-bbox", pdf, "-")
    found: dict[str, tuple[int, float, float]] = {}
    for page, chunk in enumerate(html.split("<page ")[1:], start=1):
        for x0, y0, x1, _y1, text in WORD.findall(chunk):
            if CODE.match(text):
                found[text] = (page, (float(x0) + float(x1)) / 2, float(y0))
    return found


# Placas de indicação: quadrado branco com moldura fina. O fundo branco é parte da placa.
SQUARE = re.compile(r"^(DEF|SAU|TNA|THC|TAR)-")


def is_light(pixel: tuple[int, ...], limit: int = 235) -> bool:
    return min(pixel[:3]) > limit


def largest_shape(img: Image.Image, limit: int = 235) -> tuple[int, int, int, int]:
    """Caixa da maior forma não branca: a placa, sem restos das linhas da tabela."""
    w, h = img.size
    px = img.load()
    seen = bytearray(w * h)
    best: tuple[int, tuple[int, int, int, int]] = (0, (0, 0, w, h))
    for start in range(w * h):
        if seen[start] or is_light(px[start % w, start // w], limit):
            continue
        seen[start] = 1
        queue = deque([start])
        size, x0, y0, x1, y1 = 0, w, h, 0, 0
        while queue:
            i = queue.popleft()
            x, y = i % w, i // w
            size += 1
            x0, y0, x1, y1 = min(x0, x), min(y0, y), max(x1, x), max(y1, y)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                j = ny * w + nx
                if 0 <= nx < w and 0 <= ny < h and not seen[j] and not is_light(px[nx, ny], limit):
                    seen[j] = 1
                    queue.append(j)
        if size > best[0]:
            best = (size, (x0, y0, x1 + 1, y1 + 1))
    return best[1]


def clear_outside(img: Image.Image) -> Image.Image:
    """Deixa transparente o fundo claro ligado às bordas; o branco da placa fica."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    queue = deque((x, y) for x in range(w) for y in (0, h - 1))
    queue.extend((x, y) for y in range(h) for x in (0, w - 1))
    while queue:
        x, y = queue.popleft()
        if not (0 <= x < w and 0 <= y < h) or px[x, y][3] == 0 or not is_light(px[x, y]):
            continue
        px[x, y] = (255, 255, 255, 0)
        queue.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return rgba


def main(pdf: str) -> None:
    where = labels(pdf)
    missing = [c for c in NEEDED if c not in where]
    if missing:
        sys.exit(f"Códigos não encontrados no mosaico: {', '.join(missing)}")
    todo = [c for c in NEEDED if not (SIGNS / f"{c}.png").exists()]
    with tempfile.TemporaryDirectory() as tmp:
        pages = {where[c][0] for c in todo}
        for page in pages:
            run(
                "pdftoppm",
                "-r",
                str(DPI),
                "-f",
                str(page),
                "-l",
                str(page),
                "-png",
                pdf,
                f"{tmp}/p",
            )
        rendered = {
            int(p.stem.split("-")[-1]): Image.open(p).convert("RGB")
            for p in Path(tmp).glob("p-*.png")
        }
        for code in todo:
            page, cx, top = where[code]
            # A placa ocupa a célula logo acima do rótulo (células de 66,6 pt).
            square = bool(SQUARE.match(code))
            # Nas placas de indicação a linha da tabela fica logo acima da moldura.
            above = 59.5 if square else 62
            cell = rendered[page].crop(
                (
                    int((cx - 31) * SCALE),
                    int((top - above) * SCALE),
                    int((cx + 31) * SCALE),
                    int((top - 1.5) * SCALE),
                )
            )
            if square:
                # A moldura é fina e cinza-clara: a caixa de tudo que não é branco é a placa.
                ink = cell.convert("L").point(lambda v: 255 if v < 250 else 0)
                x0, y0, x1, y1 = ink.getbbox() or (0, 0, cell.width, cell.height)
            else:
                x0, y0, x1, y1 = largest_shape(cell)
            pad = 0 if square else 6
            sign = cell.crop(
                (
                    max(0, x0 - pad),
                    max(0, y0 - pad),
                    min(cell.width, x1 + pad),
                    min(cell.height, y1 + pad),
                )
            )
            sign = sign.convert("RGBA") if square else clear_outside(sign)
            sign = sign.resize(
                (WIDTH, round(sign.height * WIDTH / sign.width)), Image.Resampling.LANCZOS
            )
            # Paleta de 64 cores: placas têm poucas cores, e o arquivo fica bem menor.
            sign.quantize(64, method=Image.Quantize.FASTOCTREE).save(
                SIGNS / f"{code}.png", optimize=True
            )
            print(f"{code}.png")
    CREDITS.write_text(
        "# Créditos das placas do mosaico oficial\n\n"
        'Placas sem arquivo no Wikimedia Commons, recortadas do "Mosaico de Placas de '
        'Sinalização" do Manual Brasileiro de Sinalização de Trânsito (CONTRAN), volumes I a '
        "III. Ato oficial, fora da proteção do direito autoral (Lei 9.610/98, art. 8º, IV).\n\n"
        + "\n".join(f"- {code}" for code in NEEDED)
        + "\n"
    )
    print(f"{len(todo)} placas gravadas; {len(NEEDED) - len(todo)} já existiam.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
