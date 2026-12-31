"""Gera o banco de questões da CNH usado pelo app a partir do PDF oficial.

Fonte: "Banco Nacional de Questões — Versão 1.0", CNH do Brasil, Ministério dos
Transportes / Secretaria Nacional de Trânsito (Senatran). Requer `pdftotext`
(poppler-utils).

Uso:
    python3 scripts/cnh/build_bank.py "Banco Nacional de Questões.pdf"

Gera `frontend/src/features/cnh/data/bnq-v1.json`. As placas vêm de
`frontend/public/assets/placas/` (veja `fetch_signs.py` e `mosaic_signs.py`); questões
que dependem de uma placa sem imagem disponível ("a placa acima") ficam de fora.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "frontend/src/features/cnh/data/bnq-v1.json"
SIGNS = ROOT / "frontend/public/assets/placas"

HEADER = "CNH do Brasil - Ministério dos Transportes - Secretaria Nacional de Trânsito"
MODULES = [
    "Placas, Cores e Caminhos",
    "Escolhas e Consequências",
    "Na Direção da Segurança",
    "Cuidar, Agir e Preservar",
]
# Quantidade de questões por (parte, módulo) no PDF: confere se nada se perdeu.
EXPECTED = {
    (1, 1): 371, (1, 2): 171, (1, 3): 575, (1, 4): 224,
    (2, 1): 41, (2, 2): 34, (2, 3): 48, (2, 4): 36,
}  # fmt: skip
DIFFICULTY = {"Fácil": 0, "Intermediário": 1, "Difícil": 2}

# O Banco chama de "R-35" a placa de pedestres à esquerda e ciclistas à direita, que no
# Manual Brasileiro de Sinalização de Trânsito é a R-36b (a R-35 mostra só o ciclista).
# O enunciado e a resposta das questões descrevem a R-36b.
PLATE_FIX = {"R-35": "R-36b"}

# "A placa acima…", "Essa placa…": sem a imagem, a questão não tem como ser respondida.
DEPENDS_ON_IMAGE = re.compile(r"acima|^(essa|esta) placa", re.IGNORECASE)
QUESTION = re.compile(r"●\s*\((Fácil|Intermediário|Difícil)\)\s*(\d+)\.\s*(.*)")


def clean(text: str) -> str:
    # O PDF traz resquícios de LaTeX ("$80~km/h$") em algumas questões.
    text = text.replace("$", "")
    text = re.sub(r"(\d)~(?=[a-zA-Z])", r"\1 ", text)
    return re.sub(r"\s+", " ", text).strip()


def pdf_text(pdf: str) -> str:
    """Texto do PDF com o pdftotext (poppler-utils), preservando o layout."""
    command = ["pdftotext", "-layout", pdf, "-"]
    # Ferramenta local de build: o único argumento externo é o caminho do PDF.
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout  # noqa: S603


def parse(text: str) -> list[dict[str, Any]]:
    questions: list[dict[str, Any]] = []
    part = module = 0
    current: dict[str, Any] | None = None
    field = ""
    for raw in text.splitlines():
        line = raw.replace("\f", "").strip()
        if not line or line == HEADER:
            continue
        if m := re.match(r"PARTE (\d)", line):
            part = int(m.group(1))
            continue
        if m := re.match(r"MÓDULO (\d)", line):
            module = int(m.group(1))
            continue
        if m := QUESTION.match(line):
            current = {
                "part": part, "module": module, "n": int(m.group(2)),
                "difficulty": DIFFICULTY[m.group(1)], "question": m.group(3),
                "plate": "", "correct": "", "explanation": "", "wrong": [],
            }  # fmt: skip
            questions.append(current)
            field = "question"
            continue
        if current is None:
            continue
        for label, key in (
            ("Código da placa:", "plate"),
            ("Alternativa correta:", "correct"),
            ("Comentário:", "explanation"),
        ):
            if line.startswith(label):
                current[key] = line[len(label) :]
                field = key
                break
        else:
            if line.startswith("Respostas incorretas"):
                field = "wrong"
            elif line.startswith("✗"):
                current["wrong"].append(line[1:])
            elif field == "wrong":
                current["wrong"][-1] += " " + line
            else:
                current[field] += " " + line
    return questions


def main(pdf: str) -> None:
    raw = parse(pdf_text(pdf))

    counts = Counter((q["part"], q["module"]) for q in raw)
    if dict(counts) != EXPECTED:
        sys.exit(f"Contagem diferente do esperado: {dict(counts)}")

    images = sorted(p.stem for p in SIGNS.glob("*.png"))
    out: list[dict[str, Any]] = []
    skipped: list[str] = []
    for q in raw:
        wrong = [clean(w) for w in q["wrong"]]
        correct = clean(q["correct"].replace("✓", ""))
        if len(wrong) != 3 or not correct:
            sys.exit(f"Questão incompleta: {q['part']}-{q['module']}-{q['n']}")
        plates = [
            PLATE_FIX.get(c.strip(), c.strip())
            for c in re.split(r"\s+e\s+", clean(q["plate"]))
            if c.strip()
        ]
        question = clean(q["question"])
        qid = f"BNQ-P{q['part']}-M{q['module']}-{q['n']}"
        if DEPENDS_ON_IMAGE.search(question) and any(p not in images for p in plates):
            skipped.append(qid)
            continue
        item = {
            "id": qid,
            "m": q["module"],
            "d": q["difficulty"],
            "q": question,
            "c": correct,
            "w": wrong,
            "e": clean(q["explanation"]),
        }
        if plates:
            item["p"] = plates
        out.append(item)

    bank = {
        "source": "Banco Nacional de Questões — Versão 1.0 · CNH do Brasil · Senatran",
        "modules": MODULES,
        "images": [c for c in images if any(c in q.get("p", []) for q in out)],
        "questions": out,
    }
    OUTPUT.write_text(json.dumps(bank, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{len(out)} questões gravadas em {OUTPUT.relative_to(ROOT)}")
    if skipped:
        print(f"{len(skipped)} sem a imagem da placa, fora do banco: {', '.join(skipped)}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
