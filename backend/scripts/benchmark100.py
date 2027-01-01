"""Offline retrieval evaluation. Run from backend: python -m scripts.benchmark100 --help."""
import argparse
import hashlib
import json
import os
from importlib.metadata import version
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
LABELS = HERE / "benchmark100.json"
MODES = ("vector", "hybrid")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def summarize(records, mode):
    positives = [r[mode]["rank"] for r in records if r["page"] is not None]
    result = {"positives": len(positives), "hits": sum(bool(n) for n in positives),
              "hit@4": round(sum(bool(n) for n in positives) / len(positives), 5),
              "MRR@4": round(sum(1 / n for n in positives if n) / len(positives), 5)}
    for kind in ("near-topic", "unrelated"):
        group = [r for r in records if r.get("negative") == kind]
        result[kind] = {"total": len(group), "empty": sum(not r[mode]["pages"] for r in group)}
    return result


def run(args):
    os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
    from scripts.eval_rag import cosine_similarity, hybrid_rank, local_vectors, read_pdf

    docs = json.loads(LABELS.read_text(encoding="utf-8-sig"))
    questions = [c["question"] for doc in docs for c in doc["cases"]]
    if len(docs) != 10 or len(questions) != 100:
        raise ValueError("Expected 100 cases across ten papers")
    queries = iter(local_vectors(args.model, questions))
    records = []
    for doc in docs:
        name = doc["name"]
        pdf = args.pdfs / (name + ".pdf")
        if digest(pdf) != doc["sha256"]:
            raise ValueError(f"Unexpected PDF version: {name}")
        chunks = read_pdf(pdf)
        texts = [c["text"] for c in chunks]
        key = hashlib.sha256(json.dumps(texts).encode()).hexdigest()
        if args.cache:
            vectors = np.load(args.cache / (key + ".npy"), allow_pickle=False)
            if vectors.shape != (len(chunks), 384) or not np.isfinite(vectors).all():
                raise ValueError(f"Invalid embeddings: {name}")
            vectors = vectors.tolist()
        else:
            vectors = local_vectors(args.model, texts)
        print(name, len(chunks), flush=True)
        for case in doc["cases"]:
            q = next(queries)
            page = case["page"]
            if page and not any(c["page_number"] == page for c in chunks):
                raise ValueError(f"Missing page: {name} {page}")
            rows = [{"text": c["text"], "pageNumber": c["page_number"],
                     "chunkIndex": c["index"], "score": cosine_similarity(q, v)}
                    for c, v in zip(chunks, vectors, strict=True)]
            rows.sort(key=lambda r: -r["score"])
            pool = [r for r in rows[:40] if r["score"] >= 0.4]
            record = {"paper": name, **case}
            for mode in MODES:
                ranked = hybrid_rank(case["question"], pool, 4, mode == "hybrid")
                pages = [r["pageNumber"] for r in ranked]
                record[mode] = {"pages": pages, "rank": pages.index(page) + 1 if page in pages else None}
            records.append(record)
    summary = {mode: summarize(records, mode) for mode in MODES}
    print(summary)
    report = {"summary": summary, "k": 4, "threshold": 0.4, "pool_limit": 40,
              "sources": {d["name"]: "https://arxiv.org/pdf/" + d["arxiv"] for d in docs},
              "labels_sha256": digest(LABELS),
              "model_sha256": {f: digest(args.model / f) for f in ("model.onnx", "tokenizer.json")},
              "packages": {p: version(p) for p in ("numpy", "onnxruntime", "tokenizers", "pypdf")},
              "cases": records}
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdfs", type=Path)
    parser.add_argument("model", type=Path)
    parser.add_argument("--cache", type=Path, help="Trusted same-model document vectors by text SHA256")
    parser.add_argument("--output", type=Path, default=HERE / "benchmark100.results.json")
    run(parser.parse_args())
