"use client";

const exampleQueries = [
  {
    category: "Compare Tools",
    text: "Compare LangGraph vs CrewAI: key differences and which to choose",
  },
  {
    category: "Explain Simply",
    text: "How does RAG (Retrieval Augmented Generation) work in plain English?",
  },
  {
    category: "Industry Trends",
    text: "What are the latest open-source AI models in 2024–2026 and their capabilities?",
  },
];

export default function ResearchForm({
  question,
  setQuestion,
  mode,
  handleResearch,
  handleAskDocument,
  handleModeChange,
  loading,
  uploadLoading,
  selectedFile,
  setSelectedFile,
  setPdfUrl,
  setPdfPage,
  setPdfViewerOpen,
  setError,
  documentId,
  handleUpload,
}) {
  return (
    <section className="mx-auto max-w-3xl text-center">
      {/* Category Tag: Plain English */}
      <div className="mb-3.5 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3.5 py-1 text-xs font-medium text-neutral-700 shadow-2xs">
        <span className="h-2 w-2 rounded-full bg-emerald-600" />
        AI Research Assistant with Built-in Fact Checking
      </div>

      {/* Main Title - Immediate Clarity */}
      <h2 className="text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl md:text-5xl">
        Get clear, source-backed research.
        <span className="block font-normal text-neutral-600 sm:mt-1">
          Without the AI guesswork.
        </span>
      </h2>

      <p className="mx-auto mt-3 max-w-xl text-xs leading-relaxed text-neutral-600 sm:text-sm">
        Ask any complex question. ResearchPilot gathers evidence from live web articles or your uploaded PDF, writes a structured summary, and double-checks every fact against real sources.
      </p>

      {/* Main Interactive Form Card */}
      <form
        onSubmit={mode === "web" ? handleResearch : handleAskDocument}
        className="mt-6 rounded-2xl border border-neutral-200/90 bg-white p-4 text-left shadow-xs transition focus-within:border-neutral-400 sm:p-5"
      >
        {/* Step 1 in Form: Choose Data Source */}
        <div className="mb-4">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Step 1: Where should the AI look for answers?
          </label>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleModeChange("web")}
              disabled={loading || uploadLoading}
              className={`flex flex-col rounded-xl border p-3 text-left transition ${
                mode === "web"
                  ? "border-neutral-900 bg-neutral-900 text-white shadow-2xs"
                  : "border-neutral-200 bg-neutral-50/60 text-neutral-700 hover:border-neutral-300 hover:bg-neutral-100"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <span className="text-xs font-bold">🌐 Live Web Search</span>
              <span className={`mt-0.5 text-[11px] ${mode === "web" ? "text-neutral-300" : "text-neutral-500"}`}>
                Searches current online articles, benchmarks, and news.
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange("documents")}
              disabled={loading || uploadLoading}
              className={`flex flex-col rounded-xl border p-3 text-left transition ${
                mode === "documents"
                  ? "border-neutral-900 bg-neutral-900 text-white shadow-2xs"
                  : "border-neutral-200 bg-neutral-50/60 text-neutral-700 hover:border-neutral-300 hover:bg-neutral-100"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <span className="text-xs font-bold">📄 My Uploaded PDF</span>
              <span className={`mt-0.5 text-[11px] ${mode === "documents" ? "text-neutral-300" : "text-neutral-500"}`}>
                Upload your research paper, thesis, or report to ask questions.
              </span>
            </button>
          </div>
        </div>

        {/* Document Upload Area (when Document mode selected) */}
        {mode === "documents" && (
          <div className="mb-4 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="pdf-upload"
                className="text-xs font-bold text-neutral-900"
              >
                Upload your PDF file:
              </label>
              {documentId && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                  ✓ Document Ready
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <input
                id="pdf-upload"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(event) => {
                  const file = event.target.files?.[0] || null;
                  setSelectedFile(file);
                  setPdfUrl(file ? URL.createObjectURL(file) : null);
                  setPdfPage(1);
                  setPdfViewerOpen(false);
                  setError("");
                }}
                className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-700 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-100 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-neutral-800 hover:file:bg-neutral-200"
              />

              <button
                type="button"
                onClick={handleUpload}
                disabled={!selectedFile || uploadLoading || loading}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-40"
              >
                {uploadLoading ? "Reading PDF..." : "Index Document"}
              </button>
            </div>

            {selectedFile && !documentId && !uploadLoading && (
              <p className="mt-2 text-[11px] text-amber-700">
                👉 Click <strong>Index Document</strong> so the AI can read and prepare your PDF.
              </p>
            )}

            {documentId && (
              <p className="mt-2 text-[11px] font-medium text-emerald-700">
                ✅ Your PDF has been processed! Now type your question below.
              </p>
            )}
          </div>
        )}

        {/* Step 2: What is your question? */}
        <label
          htmlFor="question"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-neutral-500"
        >
          Step 2: What would you like to know?
        </label>

        <textarea
          id="question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={
            mode === "web"
              ? "e.g. Compare the pros and cons of Next.js vs Vite for a production app..."
              : "e.g. Summarize the experimental findings on page 4, or explain the main formula..."
          }
          maxLength={2000}
          required
          rows={3}
          className="w-full resize-y rounded-xl border border-neutral-200 bg-neutral-50/40 p-3.5 text-sm leading-relaxed text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-400 focus:bg-white focus:ring-1 focus:ring-neutral-400"
        />

        {/* Form Footer with Character Count & Submit Action */}
        <div className="mt-3 flex flex-col gap-2.5 border-t border-neutral-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-neutral-400">
            {question.length}/2000 characters · Press <kbd className="rounded border border-neutral-200 bg-neutral-100 px-1 py-0.5 font-sans text-[10px]">Enter</kbd> to submit
          </p>

          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-neutral-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[38px]"
          >
            {loading ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Analyzing & Fact-Checking...
              </>
            ) : (
              <>
                Generate Research Report
                <span aria-hidden="true">→</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Quick Example Starter Cards for New Visitors */}
      <div className="mt-5 text-left">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-neutral-500">
            Or try one of these common research questions:
          </span>
          <span className="text-[11px] text-neutral-400">Click to fill</span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {exampleQueries.map((example, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setQuestion(example.text);
                if (mode !== "web") handleModeChange("web");
              }}
              className="flex flex-col justify-between rounded-xl border border-neutral-200/90 bg-white p-3 text-left shadow-2xs transition hover:border-neutral-300 hover:bg-neutral-50 hover:shadow-xs"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                {example.category}
              </span>
              <p className="mt-1 line-clamp-2 text-xs font-medium text-neutral-800">
                {example.text}
              </p>
              <span className="mt-2 text-[10px] font-semibold text-blue-600">
                Try this query →
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
