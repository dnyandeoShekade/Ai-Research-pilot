# PaperTrail — AI Research & RAG Agent

PaperTrail is a full-stack AI research assistant and document Q&A platform built with a **Python FastAPI** backend and a **Next.js** frontend. It combines web-scale research, PDF Retrieval-Augmented Generation (RAG), multi-provider LLM fallback, and automated claim verification.

## Architecture

```
PaperTrail/
├── backend/                 # Python FastAPI + Async SQLAlchemy backend
│   ├── app/
│   │   ├── main.py          # FastAPI app, CORS, lifespan, exception handlers
│   │   ├── config.py        # Pydantic Settings (.env)
│   │   ├── db.py            # Async engine (SQLite default / PostgreSQL + pgvector optional)
│   │   ├── models/          # SQLAlchemy ORM models (Document, DocumentChunk)
│   │   ├── routes/          # /api/research, /api/documents/*, /api/agent, /api/health
│   │   ├── services/        # LLM orchestration, agent loop, claim verification
│   │   ├── tools/           # Document vector search & Tavily web search tools
│   │   ├── utils/           # Text chunker, Cohere embeddings, cosine retrieval, logger
│   │   └── middleware/      # Request telemetry & rate limiting
│   ├── scripts/
│   │   └── eval_rag.py      # PDF embedding benchmark (Recall@K & MRR)
│   └── tests/               # Pytest unit & integration tests
└── app/, components/        # Next.js frontend at repository root
```

## Key AI Engineering Features

- **Multi-Provider LLM Fallback Chain:** Automatically routes and falls back across **Gemini (`gemini-3.5-flash-lite`)**, **Groq (`openai/gpt-oss-20b`)**, and **Hugging Face (`Qwen/Qwen2.5-72B-Instruct`)** for high availability.
- **Hybrid Vector Storage (Zero-Setup Local + Production Ready):** Uses **SQLite (`aiosqlite`) + NumPy cosine similarity** out of the box with zero external database setup, and switches seamlessly to **PostgreSQL + `pgvector`** when a PostgreSQL `DATABASE_URL` is configured.
- **Document RAG Pipeline:** Extracts page-aware PDF text (`pypdf`), splits into overlapping chunks, generates 1024-d embeddings (`Cohere embed-english-v3.0`), and filters retrieved context by similarity threshold (`RAG_MIN_SIMILARITY`).
- **Agentic Tool Routing & Claim Verification:** Supports tool-augmented research (`/api/agent`) and source-grounded claim verification (`/api/verify-claim`).
- **Observability & Guardrails:** Request latency metrics (`/api/metrics`), sliding-window rate limiting, and Pydantic input validation.

## Quickstart (Local, No Docker)

### 1. Start the Python Backend

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# First run only: create .env and fill in provider values privately.
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 5000 --reload
```

API docs will be available at `http://localhost:5000/docs`.

### 2. Start the Next.js Frontend

```powershell
# In another terminal at the repository root
npm ci
npm run dev
```

Open `http://localhost:3000`.

## Testing & Evaluation

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m ruff check app tests scripts
.\.venv\Scripts\python.exe -m scripts.eval_rag --help
```

## Agent mode

Select **AI Agent** to POST a question to /api/agent. Optionally process a PDF first.
Gemini can request a web lookup (Tavily) or search the selected PDF (Cohere).
The UI reports attempted tools, references and incomplete runs. Web Research
is a separate workflow with a provider fallback; Agent requires Gemini.
A model-supplied document ID cannot override the selected ID. This is NOT
multi-user access control: add authentication and server-side document ownership
checks before exposing private uploads to multiple users.

## Configuration and Git

Only NEXT_PUBLIC_API_URL belongs in .env.local. Store provider credentials
in ignored backend/.env or a deployment secret manager. Revoke any old exposed
credentials at the provider and verify replacement keys before deploying.
Do not force-add local settings. The Next.js project lives at the root.

## Reproducible retrieval evaluation

From backend, after installing requirements in the virtual environment:

~~~powershell
$py = ".\.venv\Scripts\python.exe"
$d = Join-Path $env:TEMP 'ResearchPilot-eval-v1'
New-Item -ItemType Directory -Force $d | Out-Null
curl.exe -fsSL https://arxiv.org/pdf/1706.03762 -o "$d\attention.pdf"
curl.exe -fsSL https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main/onnx/model_quantized.onnx -o "$d\model.onnx"
curl.exe -fsSL https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main/tokenizer.json -o "$d\tokenizer.json"
& $py -m pip install onnxruntime "tokenizers>=0.15,<1"
& $py -m scripts.eval_rag "$d\attention.pdf" scripts/attention.json --local $d --threshold 0.2 --k 4
~~~

The local run uses quantized MiniLM, 256-token truncation and masked mean pooling.
To test the app's Cohere model, replace --local $d with --cohere. This transmits
document text and questions to Cohere and may incur charges. Use approved data only.
For your own PDF supply a JSON list such as [{"question":"What is the refund window?","pages":[3]}].
Pages are 1-based PDF indices. The evaluator reads actual PDF text and compares
cosine ranking with the same BM25 + reciprocal rank fusion used in the app.
BM25 reranks only the similarity-qualified top max(40,K) vector candidates,
not the entire corpus. Returned similarity is cosine, not the fused score.

**Local smoke benchmark:** Attention Is All You Need, eight labeled questions,
K=4 chunks, minimum similarity 0.2. Both vector-only and hybrid had page Recall@4
of 1.000 and MRR@4 of 0.9375. Recall measures the fraction of labeled pages
covered by the top K chunks. Reciprocal rank uses the first correct chunk (0 on miss).
This is a small retrieval check, not proof of improved answer quality or production speed.

### Ten-paper retrieval benchmark (100 cases)

[Questions and PDF checksums](backend/scripts/benchmark100.json) |
[Per-case rankings, source URLs, package versions and model hashes](backend/scripts/benchmark100.results.json)

Each search uses one selected PDF. For 80 questions, the metric checks whether
one preassigned 1-based PDF page appears among the first four **chunks**.
Repeated pages occupy slots. MRR@4 averages reciprocal first-hit rank (zero
on a miss). The other 20 probes test only whether retrieval returned nothing.

| Method | Page hits@4 | MRR@4 | Near-topic empty | Unrelated empty |
|---|---:|---:|---:|---:|
| Vector | 45/80 (56.25%) | 0.40625 | 5/10 | 10/10 |
| Vector + BM25 | 44/80 (55%) | 0.45312 | 5/10 | 10/10 |

Hybrid ranked some hits earlier but lost one net hit. Both methods use
the same cosine gate (top 40, score >= 0.4), so reranking cannot recover
excluded chunks or change empty-result counts. Text chunks use 1,000
characters with 200 overlap. This is an offline MiniLM retrieval test,
not a production Cohere score, LLM refusal rate or answer accuracy.

**Inspect misses:** The Transformer label-smoothing question returned no
chunks. The English-to-French BLEU question retrieved three chunks from
page 8 rather than the designated page 1; other pages can contain valid
evidence too. The Pixel 9 speed question retrieved SBERT page 8 despite
having no designated answer. Labels are small, author-defined probes,
not exhaustive judgments. Anchors are hints, not ranking inputs. PDF
font encodings can affect extraction; this run used pypdf without fontTools.

**Reproduce:** From backend, reuse the model and environment above. The
suite checks PDF SHA-256 and stops on a changed arXiv revision. Store the
PDFs outside the repository. The default run recomputes all embeddings.

~~~powershell
$papers = Join-Path $d "suite10"
New-Item -ItemType Directory -Force $papers | Out-Null
foreach ($doc in (Get-Content scripts/benchmark100.json -Raw | ConvertFrom-Json)) {
    $file = Join-Path $papers ($doc.name + ".pdf")
    if (!(Test-Path $file)) {
        curl.exe -fsSL "https://arxiv.org/pdf/$($doc.arxiv)" -o $file
        Start-Sleep -Seconds 3
    }
}
& $py -m scripts.benchmark100 $papers $d --output "$d/replication.json"
& $py -m unittest scripts.test_benchmark100
~~~

The tests check the fixed labels, saved rankings and metric denominators.
Compare the replication summary to the saved report separately.
