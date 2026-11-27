"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ResearchForm from "../components/ResearchForm";
import ResearchResults from "../components/ResearchResults";
import PwaInstallButton from "../components/PwaInstallButton";

const statusConfig = {
  supported: {
    label: "Verified Fact",
    marker: "✓",
    classes: "bg-emerald-50 text-emerald-800 ring-emerald-200/80",
  },
  contradicted: {
    label: "Contradicted / Inaccurate",
    marker: "✕",
    classes: "bg-rose-50 text-rose-800 ring-rose-200/80",
  },
  insufficient_evidence: {
    label: "Unconfirmed",
    marker: "?",
    classes: "bg-amber-50 text-amber-800 ring-amber-200/80",
  },
};

function normalizeStatus(status) {
  return String(status || "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

function isValidHttpUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export default function Home() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [provider, setProvider] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sources, setSources] = useState([]);
  const [claimChecks, setClaimChecks] = useState([]);
  const [copyMessage, setCopyMessage] = useState("");
  const [mode, setMode] = useState("web");
  const [selectedFile, setSelectedFile] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfViewerOpen, setPdfViewerOpen] = useState(false);
  const [documentId, setDocumentId] = useState("");
  const [uploadLoading, setUploadLoading] = useState(false);
  const [documentSources, setDocumentSources] = useState([]);

  useEffect(() => {
    if (!pdfUrl) return;
    return () => URL.revokeObjectURL(pdfUrl);
  }, [pdfUrl]);

  function handleModeChange(nextMode) {
    if (loading || uploadLoading) return;

    if (mode !== nextMode) {
      setAnswer("");
      setProvider("");
      setSources([]);
      setClaimChecks([]);
      setDocumentSources([]);
      setCopyMessage("");
    }

    setMode(nextMode);
    setError("");
  }

  async function handleResearch(event) {
    event.preventDefault();

    if (!question.trim() || loading) return;

    setLoading(true);
    setAnswer("");
    setProvider("");
    setSources([]);
    setClaimChecks([]);
    setError("");
    setCopyMessage("");

    try {
      const response = await fetch(`${API_URL}/api/research`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: question.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Research request failed.",
        );
      }

      if (!data.success || typeof data.answer !== "string") {
        throw new Error("The server returned an invalid research response.");
      }

      setAnswer(data.answer);
      setProvider(data.provider || "AI");
      setSources(Array.isArray(data.sources) ? data.sources : []);
      setClaimChecks(Array.isArray(data.claimChecks) ? data.claimChecks : []);
    } catch (err) {
      setError(err.message || "Unable to connect to the backend server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload() {
    if (!selectedFile || uploadLoading) return;

    if (selectedFile.type !== "application/pdf") {
      setError("Please select a PDF file.");
      return;
    }

    setUploadLoading(true);
    setError("");
    setDocumentId("");
    setDocumentSources([]);

    try {
      const formData = new FormData();
      formData.append("pdf", selectedFile);

      const response = await fetch(`${API_URL}/api/documents/upload`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || data.error || "Failed to process PDF.");
      }

      setDocumentId(data.documentId);
    } catch (err) {
      setError(err.message || "Failed to read and process the PDF document.");
    } finally {
      setUploadLoading(false);
    }
  }

  async function handleAskDocument(event) {
    event.preventDefault();

    if (!question.trim() || loading) return;

    if (!documentId) {
      setError("Please upload and index a PDF document first.");
      return;
    }

    setLoading(true);
    setAnswer("");
    setProvider("");
    setSources([]);
    setClaimChecks([]);
    setDocumentSources([]);
    setError("");
    setCopyMessage("");

    try {
      const response = await fetch(`${API_URL}/api/documents/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: question.trim(),
          documentId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Document search failed.",
        );
      }

      if (!data.success || typeof data.answer !== "string") {
        throw new Error("Invalid response received from document search.");
      }

      setAnswer(data.answer);
      setProvider(data.provider || "Document AI");
      setDocumentSources(
        Array.isArray(data.chunksUsed) ? data.chunksUsed : [],
      );
      setClaimChecks(Array.isArray(data.claimChecks) ? data.claimChecks : []);
    } catch (err) {
      setError(err.message || "Unable to search within the uploaded document.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    if (!answer) return;

    navigator.clipboard
      .writeText(answer)
      .then(() => {
        setCopyMessage("Copied to clipboard");
        setTimeout(() => setCopyMessage(""), 2500);
      })
      .catch(() => {
        setCopyMessage("Failed to copy");
        setTimeout(() => setCopyMessage(""), 2500);
      });
  }

  const verificationSummary = claimChecks.reduce(
    (summary, item) => {
      const status = normalizeStatus(item.status);
      if (status === "supported") summary.supported += 1;
      else if (status === "contradicted") summary.contradicted += 1;
      else summary.uncertain += 1;
      return summary;
    },
    {
      supported: 0,
      contradicted: 0,
      uncertain: 0,
    },
  );

  const validSources = sources.filter(
    (source) =>
      source && typeof source.url === "string" && isValidHttpUrl(source.url),
  );

  return (
    <main className="relative min-h-screen bg-[#fafaf9] text-neutral-900 antialiased">
      {/* Clean Editorial Header */}
      <header className="sticky top-0 z-20 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-xs font-bold tracking-tight text-white shadow-2xs transition group-hover:bg-neutral-800">
              RP
            </div>

            <div>
              <h1 className="text-sm font-bold tracking-tight text-neutral-900">
                ResearchPilot
              </h1>
              <p className="text-[10px] text-neutral-500">
                AI Research & Fact-Checking Workspace
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] font-medium text-neutral-600 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              System Ready
            </div>
            <PwaInstallButton />
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        {/* Research Input Form */}
        <ResearchForm
          question={question}
          setQuestion={setQuestion}
          mode={mode}
          handleResearch={handleResearch}
          handleAskDocument={handleAskDocument}
          handleModeChange={handleModeChange}
          loading={loading}
          uploadLoading={uploadLoading}
          selectedFile={selectedFile}
          setSelectedFile={setSelectedFile}
          setPdfUrl={setPdfUrl}
          setPdfPage={setPdfPage}
          setPdfViewerOpen={setPdfViewerOpen}
          setError={setError}
          documentId={documentId}
          handleUpload={handleUpload}
        />

        {/* Error Alert Box */}
        {error && (
          <div
            role="alert"
            className="mx-auto mt-6 max-w-3xl rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-800 shadow-2xs sm:text-sm"
          >
            <p className="font-semibold">Notice</p>
            <p className="mt-1 break-words text-rose-700">{error}</p>
          </div>
        )}

        {/* Loading State Skeleton */}
        {loading && (
          <section
            aria-live="polite"
            className="mx-auto mt-6 max-w-3xl rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 text-xs font-semibold text-neutral-700">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-800" />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-neutral-900">
                  Synthesizing & Fact-Checking Research
                </h3>
                <p className="text-xs text-neutral-500">
                  Retrieving source evidence and testing every statement against original text...
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <div className="h-2.5 w-full animate-pulse rounded-full bg-neutral-100" />
              <div className="h-2.5 w-5/6 animate-pulse rounded-full bg-neutral-100" />
              <div className="h-2.5 w-2/3 animate-pulse rounded-full bg-neutral-100" />
            </div>
          </section>
        )}

        {/* 3-Step Simple Guide for New Visitors (Visible before query) */}
        {!answer && !loading && (
          <div className="mx-auto mt-12 max-w-3xl border-t border-neutral-200/80 pt-8 text-left">
            <div className="text-center sm:text-left">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                How It Works in 3 Easy Steps
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500">
                A simple workflow to get factual research you can actually trust:
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="rounded-xl border border-neutral-200/90 bg-white p-4 shadow-2xs">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-xs font-bold text-neutral-900">
                  1
                </div>
                <h4 className="mt-3 text-xs font-bold text-neutral-900">
                  Choose Your Source
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                  Pick <strong>Live Web</strong> to search current articles, or upload your own <strong>PDF paper</strong>.
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200/90 bg-white p-4 shadow-2xs">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-xs font-bold text-neutral-900">
                  2
                </div>
                <h4 className="mt-3 text-xs font-bold text-neutral-900">
                  Ask Any Question
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                  Ask for tech comparisons, methodology summaries, benchmark findings, or formulas.
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200/90 bg-white p-4 shadow-2xs">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-xs font-bold text-neutral-900">
                  3
                </div>
                <h4 className="mt-3 text-xs font-bold text-neutral-900">
                  Read Verified Proof
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                  Get a clean report with exact web links, PDF page quotes, and factual verification.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Research Output & Verified Claims */}
        <ResearchResults
          answer={answer}
          provider={provider}
          claimChecks={claimChecks}
          validSources={validSources}
          pdfUrl={pdfUrl}
          mode={mode}
          documentSources={documentSources}
          pdfViewerOpen={pdfViewerOpen}
          pdfPage={pdfPage}
          setPdfPage={setPdfPage}
          setPdfViewerOpen={setPdfViewerOpen}
          handleCopy={handleCopy}
          copyMessage={copyMessage}
          verificationSummary={verificationSummary}
          sources={sources}
          normalizeStatus={normalizeStatus}
          statusConfig={statusConfig}
          isValidHttpUrl={isValidHttpUrl}
        />

        {/* Minimal Footer */}
        <footer className="mt-16 border-t border-neutral-200/80 pt-6 text-center text-xs text-neutral-400">
          ResearchPilot · Evidence-based research intelligence
        </footer>
      </div>
    </main>
  );
}
