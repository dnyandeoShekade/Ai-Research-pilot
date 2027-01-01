"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Plus } from "lucide-react";
import Link from "next/link";
import ResearchForm from "../components/ResearchForm";
import dynamic from "next/dynamic";
import PwaInstallButton from "../components/PwaInstallButton";

// Load answer formatting only when there are results to show.
const ResearchResults = dynamic(() => import("../components/ResearchResults"));

const statusConfig = {
  supported: {
    label: "Supported",
    marker: "✓",
    classes: "bg-emerald-50 text-emerald-800 ring-emerald-200/80",
  },
  contradicted: {
    label: "Contradicted",
    marker: "✕",
    classes: "bg-rose-50 text-rose-800 ring-rose-200/80",
  },
  insufficient_evidence: {
    label: "Uncertain",
    marker: "?",
    classes: "bg-amber-50 text-amber-800 ring-amber-200/80",
  },
};

function normalizeStatus(status) {
  // "123 456" and "123-456" are the same phone number.
  // Similarly, "Insufficient Evidence" and "INSUFFICIENT-EVIDENCE" both become
  // "insufficient_evidence" so statusConfig can find the right label and color.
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
  const [question, setQuestion] = useState(""); // Keeps the question as the user types it.
  const [answer, setAnswer] = useState(""); // Holds the answer to show when the search finishes.
  const [provider, setProvider] = useState(""); // Shows which AI service gave the answer.
  const [loading, setLoading] = useState(false); // Shows a spinner while we wait for the answer.
  const [error, setError] = useState(""); // Shows what went wrong if a request fails.
  const [sources, setSources] = useState([]); // Lists the web pages used to answer the question.
  const [claimChecks, setClaimChecks] = useState([]); // Shows whether the evidence supports each claim.
  const [copyMessage, setCopyMessage] = useState(""); // Tells the user if copying the answer worked.
  const [tools, setTools] = useState([]); // Lists the tools the agent used to find the answer.
  const [mode, setMode] = useState("web"); // Chooses how to answer: Web, PDF, or Agent.
  const [selectedFile, setSelectedFile] = useState(null); // Keeps the PDF the user picks before uploading.
  const [pdfUrl, setPdfUrl] = useState(null); // Lets the browser preview the selected PDF.
  const [pdfPage, setPdfPage] = useState(1); // Opens the right page when the user clicks a PDF source.
  const [pdfViewerOpen, setPdfViewerOpen] = useState(false); // Shows or hides the PDF preview.
  const [documentId, setDocumentId] = useState(""); // Tells the backend which PDF to use for the next question.
  const [uploadLoading, setUploadLoading] = useState(false); // Shows progress while the PDF is being processed.
  const [documentSources, setDocumentSources] = useState([]); // Shows which PDF passages the answer came from.

  useEffect(() => {
    if (!pdfUrl) return;
    return () => URL.revokeObjectURL(pdfUrl);
  }, [pdfUrl]);

  function handleModeChange(nextMode) {
    if (loading || uploadLoading) return;

    if (mode !== nextMode) {
      setTools([]);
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

    if (!question.trim() || loading || uploadLoading) return;
    const agent = mode === "agent";
    if (agent && selectedFile && !documentId) {
      setError("Process the selected PDF or clear it first.");
      return;
    }
    setTools([]);
    setDocumentSources([]);

    setLoading(true);
    setAnswer("");
    setProvider("");
    setSources([]);
    setClaimChecks([]);
    setError("");
    setCopyMessage("");

    try {
      const response = await fetch(`${API_URL}/api/${agent ? "agent" : "research"}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: question.trim(),
          ...(agent && documentId ? { documentId } : {}),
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
      const links = agent ? data.webReferences : data.sources;
      setSources(Array.isArray(links) ? links : []);
      if (agent) {
        setTools(Array.isArray(data.toolsUsed) ? data.toolsUsed : []);
        setDocumentSources(data.documentReferences ?? []);
        if (data.incomplete) setError("Tool limit reached. Try a narrower question.");
      }
      setClaimChecks(Array.isArray(data.claimChecks) ? data.claimChecks : []);
    } catch (err) {
      setError(err.message || "Unable to connect to the backend.");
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
        throw new Error(data.message || data.error || "Failed to upload PDF.");
      }

      setDocumentId(data.documentId);
    } catch (err) {
      setError(err.message || "Failed to upload document.");
    } finally {
      setUploadLoading(false);
    }
  }

  async function handleAskDocument(event) {
    event.preventDefault();

    if (!question.trim() || loading || uploadLoading) return;
    if (!documentId) {
      setError("Please upload and process a PDF document first.");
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
          data.error || data.message || "Document question failed.",
        );
      }

      if (!data.success || typeof data.answer !== "string") {
        throw new Error("Invalid response received from document query.");
      }

      setAnswer(data.answer);
      setProvider(data.provider || "RAG");
      setDocumentSources(
        Array.isArray(data.chunksUsed) ? data.chunksUsed : [],
      );
      setClaimChecks(Array.isArray(data.claimChecks) ? data.claimChecks : []);
    } catch (err) {
      setError(err.message || "Unable to answer from document.");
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
    <main className="pilot">
      <header className="mast">
        <div>
          <Link href="/"><Image className="orbit-brand" alt="" src="/icons/orbit-small.png" width={40} height={40} unoptimized priority/>PaperTrail</Link>
          <div className="flex items-center gap-3"><PwaInstallButton/>
            <button type="button" className="new flex items-center gap-1 text-sm text-blue-800" disabled={loading||uploadLoading} onClick={()=>window.location.reload()}><Plus size={16}/>New search</button>
          </div>
        </div>
      </header>
      {/* Main Workspace Viewport */}
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        {/* Research Question & Mode Form */}
        <ResearchForm hasResult={Boolean(answer)}
          question={question}
          setQuestion={setQuestion}
          mode={mode}
          handleResearch={handleResearch}
          handleAskDocument={handleAskDocument}
          handleModeChange={handleModeChange}
          loading={loading}
          uploadLoading={uploadLoading}
          selectedFile={selectedFile}
          setSelectedFile={(file) => {
            setSelectedFile(file);
            setDocumentId("");
            setDocumentSources([]);
            setAnswer("");
            setSources([]);
            setTools([]);
          }}
          setPdfUrl={setPdfUrl}
          setPdfPage={setPdfPage}
          setPdfViewerOpen={setPdfViewerOpen}
          setError={setError}
          documentId={documentId}
          handleUpload={handleUpload}
        />

        {mode === "agent" && answer && (
          <div role="status" className="mx-auto mt-5 max-w-3xl rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
            <strong>Agent activity: </strong>
            {tools.length ? tools.map(t => t === "web_search" ? "Web search" : t === "document_search" ? "PDF search" : t).join(" → ") : "Direct answer (no tools)"}
          </div>
        )}
        {/* Error Alert Box */}
        {error && (
          <div
            role="alert"
            className="mx-auto mt-6 max-w-3xl rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-800 shadow-2xs sm:text-sm"
          >
            <p className="font-semibold">Research request could not be completed</p>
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
                  Synthesizing Research Evidence
                </h3>
                <p className="text-xs text-neutral-500">
                  Retrieving source passages, evaluating claims, and drafting synthesis...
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

        {/* Research Synthesis & Evidence Output */}
        {(answer || claimChecks.length > 0 || validSources.length > 0 || pdfUrl || (mode !== "web" && documentSources.length > 0)) && (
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
        )}

      </div>
    </main>
  );
}
