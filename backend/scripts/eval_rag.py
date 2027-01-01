"""Run from backend: python -m scripts.eval_rag --help."""

import argparse
import asyncio
import json
from pathlib import Path

import numpy as np
from pypdf import PdfReader

from app.utils.embedding_service import generate_embedding
from app.utils.retrieval_service import cosine_similarity, hybrid_rank
from app.utils.text_chunker import chunk_text


def read_pdf(path):
    reader = PdfReader(path)
    pages = reader.pages
    chunks = chunk_text(
        "\n".join(
            f"{page.extract_text() or ''}\n-- {i} of {len(pages)} --"
            for i, page in enumerate(pages, 1)
        )
    )
    if not chunks:
        raise ValueError("No extractable PDF text")
    return chunks


def local_vectors(folder, texts):
    import onnxruntime as ort
    from tokenizers import Tokenizer

    tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
    tokenizer.enable_truncation(max_length=256)
    tokenizer.enable_padding(pad_id=0, pad_token="[PAD]")
    session = ort.InferenceSession(str(folder / "model.onnx"), providers=["CPUExecutionProvider"])
    vectors = []
    for i in range(0, len(texts), 8):
        enc = tokenizer.encode_batch(texts[i : i + 8])
        ids = np.array([x.ids for x in enc], dtype=np.int64)
        mask = np.array([x.attention_mask for x in enc], dtype=np.int64)
        inputs = {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)}
        states = session.run(None, {x.name: inputs[x.name] for x in session.get_inputs()})[0]
        vectors.extend(((states * mask[:, :, None]).sum(1) / mask.sum(1)[:, None]).tolist())
    return vectors


def metrics(ranked, expected):
    hits = [n for n, r in enumerate(ranked, 1) if r["pageNumber"] in expected]
    recall = len({r["pageNumber"] for r in ranked} & expected) / len(expected)
    return recall, (1 / hits[0] if hits else 0.0)


async def evaluate(args):
    chunks = read_pdf(args.pdf)
    cases = json.loads(args.labels.read_text(encoding="utf-8-sig"))
    pages = {c["page_number"] for c in chunks}
    if not cases or args.k < 1 or not -1 <= args.threshold <= 1:
        raise ValueError("Check labels, positive k and cosine threshold")
    for c in cases:
        if not c["question"].strip() or not c["pages"] or not set(c["pages"]) <= pages:
            raise ValueError("Each question needs valid 1-based gold PDF pages")
    docs = [c["text"] for c in chunks]
    questions = [c["question"] for c in cases]
    if args.local:
        vectors = local_vectors(args.local, docs + questions)
    else:
        vectors = [await generate_embedding(t, input_type="search_document") for t in docs]
        vectors += [await generate_embedding(t, input_type="search_query") for t in questions]
    output = {
        "model": "local ONNX" if args.local else "Cohere embed-english-v3.0",
        "chunks": len(chunks),
        "k": args.k,
        "threshold": args.threshold,
        "cases": [],
    }
    for case, query in zip(cases, vectors[len(docs) :], strict=True):
        rows = [
            {
                "text": c["text"],
                "pageNumber": c["page_number"],
                "chunkIndex": c["index"],
                "score": cosine_similarity(query, vec),
            }
            for c, vec in zip(chunks, vectors[: len(docs)], strict=True)
        ]
        rows.sort(key=lambda r: -r["score"])
        pool = [r for r in rows[: max(40, args.k)] if r["score"] >= args.threshold]
        record = dict(case)
        for name in ("vector", "hybrid"):
            ranked = hybrid_rank(case["question"], pool, args.k, name == "hybrid")
            recall, rr = metrics(ranked, set(case["pages"]))
            record[name] = {
                "retrieved_pages": [r["pageNumber"] for r in ranked],
                "recall": recall,
                "rr": rr,
            }
        output["cases"].append(record)
    for name in ("vector", "hybrid"):
        output[name] = {
            label: round(sum(c[name][key] for c in output["cases"]) / len(cases), 4)
            for key, label in [("recall", "Recall@K"), ("rr", "MRR@K")]
        }
    return output


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("pdf", type=Path)
    cli.add_argument("labels", type=Path, help="JSON array of question and pages (1-based)")
    cli.add_argument("--k", type=int, default=4)
    cli.add_argument("--threshold", type=float, default=0.4)
    mode = cli.add_mutually_exclusive_group(required=True)
    mode.add_argument("--local", type=Path, help="MiniLM folder: model.onnx + tokenizer.json")
    mode.add_argument(
        "--cohere", action="store_true", help="Send text to Cohere; usage may be billed"
    )
    print(json.dumps(asyncio.run(evaluate(cli.parse_args())), indent=2))
