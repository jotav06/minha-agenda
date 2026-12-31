"""Baixa do Wikimedia Commons as placas citadas no Banco Nacional de Questões.

Uso:
    python3 scripts/cnh/fetch_signs.py "Banco Nacional de Questões.pdf"

Grava `frontend/public/assets/placas/<código>.png` e `CREDITOS.md` com o arquivo de
origem, o autor e a licença de cada placa. Só aceita domínio público ou CC BY-SA.
Placas sem arquivo no Commons (as de serviços e turismo, por exemplo) ficam de fora.

Baixa a miniatura PNG de 330 px gerada pelo Commons, como o servidor de arquivos pede
a clientes automatizados (o SVG original é bloqueado depois de poucos pedidos). Com o
Pillow instalado, a imagem é reduzida a 32 cores (~5 KB). Pode ser rodado de novo:
pula o que já baixou.
"""

from __future__ import annotations

import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from build_bank import PLATE_FIX, SIGNS, parse, pdf_text
from mosaic_codes import MOSAIC_CODES

API = "https://commons.wikimedia.org/w/api.php"
USER_AGENT = "minha-agenda-build/1.0 (script de build)"
# Código do Banco → arquivo do Commons, quando o nome não é "Brasil <código>.svg".
ALIASES = {
    "A-41": "Brasil A-41a.svg",  # Cruz de Santo André
}
# A R-35 do Banco (pedestres e ciclistas separados por uma linha) não tem arquivo
# equivalente: "Brasil R-35a/b.svg" mostram só o ciclista e uma seta.
LICENSES = ("Public domain", "CC BY-SA 3.0", "CC BY-SA 4.0", "CC0")
WIDTH = 330  # um dos tamanhos padrão de miniatura do Commons


def get(url: str) -> bytes:
    if not url.startswith("https://"):
        raise ValueError(f"Endereço inesperado: {url}")
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})  # noqa: S310
    for attempt in range(6):
        time.sleep(2 if attempt == 0 else 300)
        try:
            with urllib.request.urlopen(request) as response:  # noqa: S310
                body: bytes = response.read()
                return body
        except urllib.error.HTTPError as error:
            if error.code != 429:
                raise
    raise SystemExit(f"Desisti depois de várias recusas: {url}")


def optimize(png: bytes) -> bytes:
    """Reduz a paleta do PNG; sem o Pillow, devolve a imagem como veio."""
    try:
        from PIL import Image
    except ImportError:
        return png
    image = Image.open(io.BytesIO(png)).convert("RGBA")
    out = io.BytesIO()
    image.quantize(colors=32, method=Image.Quantize.FASTOCTREE).save(out, "PNG", optimize=True)
    return out.getvalue()


def file_info(titles: list[str]) -> dict[str, dict[str, str]]:
    query = urllib.parse.urlencode({
        "action": "query", "format": "json", "prop": "imageinfo",
        "iiprop": "url|extmetadata", "iiurlwidth": WIDTH,
        "iiextmetadatafilter": "LicenseShortName|Artist",
        "titles": "|".join(f"File:{t}" for t in titles),
    })  # fmt: skip
    data: dict[str, Any] = json.loads(get(f"{API}?{query}"))
    info = {}
    for page in data["query"]["pages"].values():
        if "imageinfo" not in page:
            continue
        image = page["imageinfo"][0]
        meta = image["extmetadata"]
        info[page["title"].removeprefix("File:")] = {
            "url": image["thumburl"].split("?")[0],
            "page": image["descriptionurl"],
            "license": meta.get("LicenseShortName", {}).get("value", ""),
            "author": re.sub(r"<[^>]+>", "", meta.get("Artist", {}).get("value", "")).strip(),
        }
    return info


def main(pdf: str) -> None:
    text = pdf_text(pdf)
    # As placas sem arquivo no Commons vêm do mosaico oficial (mosaic_signs.py).
    codes = sorted({
        PLATE_FIX.get(code.strip(), code.strip())
        for q in parse(text) if q["plate"]
        for code in re.split(r"\s+e\s+", q["plate"])
    } - set(MOSAIC_CODES))  # fmt: skip
    titles = {code: ALIASES.get(code, f"Brasil {code}.svg") for code in codes}
    names = list(titles.values())
    info: dict[str, dict[str, str]] = {}
    for i in range(0, len(names), 50):
        info.update(file_info(names[i : i + 50]))

    SIGNS.mkdir(parents=True, exist_ok=True)
    rows, missing = [], []
    for code, title in titles.items():
        item = info.get(title.replace("_", " "))
        if not item or item["license"] not in LICENSES:
            missing.append(code)
            continue
        target = SIGNS / f"{code}.png"
        if not target.exists():
            target.write_bytes(optimize(get(item["url"])))
        rows.append(
            f"| {code} | [{title}]({item['page']}) | {item['author'] or '—'} | {item['license']} |"
        )

    (SIGNS / "CREDITOS.md").write_text(
        "# Créditos das placas\n\n"
        "Desenhos das placas de sinalização do Brasil (padrão do Anexo II do CTB / CONTRAN) "
        "obtidos no [Wikimedia Commons](https://commons.wikimedia.org/). Os arquivos em "
        "CC BY-SA continuam sob a mesma licença. As placas sem arquivo no Commons vêm do "
        "mosaico oficial do CONTRAN: veja [CREDITOS-MOSAICO.md](CREDITOS-MOSAICO.md).\n\n"
        "| Código | Arquivo de origem | Autor | Licença |\n|---|---|---|---|\n"
        + "\n".join(rows)
        + "\n"
    )
    print(f"{len(rows)} placas prontas em {SIGNS}")
    if missing:
        print(f"Sem arquivo no Commons: {', '.join(missing)}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
