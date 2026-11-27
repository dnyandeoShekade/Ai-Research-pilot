"use client";

const suggestions = [
  "Compare LangGraph vs CrewAI",
  "How does RAG work?",
  "Latest AI agent architectures",
  "Transformer attention mechanisms",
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
      {/* Category Tag */}
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-600 shadow-xs">
        <span className="h-1.5 w-1.5 rounded-full bg-neutral-800" />
        Source-grounded research workspace
      </div>

      {/* Main Title - Clean High-Contrast Typography, No Neon Gradient */}
      <h2 className="text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl md:text-5xl">
        Find the signal. Understand the story.
      </h2>

      <p className="mx-auto mt-2.5 max-w-xl text-xs leading-relaxed text-neutral-500 sm:text-sm">
        Ask complex technical questions across live web sources or your uploaded research documents with factual claim verification.
      </p>

      {/* Form Container */}
      <form
        onSubmit={mode === "web" ? handleResearch : handleAskDocument}
        className="mt-6 rounded-2xl border border-neutral-200/90 bg-white p-3.5 text-left shadow-xs transition focus-within:border-neutral-400 sm:p-5"
      >
        {/* Mode Selector - Segmented Pill Control */}
        <div className="mb-4 inline-flex w-full rounded-xl bg-neutral-100 p-1 sm:w-auto">
          <button
            type="button"
            onClick={() => handleModeChange("web")}
            disabled={loading || uploadLoading}
            className={`flex-1 rounded-lg px-4 py-2 text-xs font-medium transition sm:flex-none ${
              mode === "web"
                ? "bg-white text-neutral-900 shadow-xs"
                : "text-neutral-500 hover:text-neutral-900"
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Live Web Research
          </button>

          <button
            type="button"
            onClick={() => handleModeChange("documents")}
            disabled={loading || uploadLoading}
            className={`flex-1 rounded-lg px-4 py-2 text-xs font-medium transition sm:flex-none ${
              mode === "documents"
                ? "bg-white text-neutral-900 shadow-xs"
                : "text-neutral-500 hover:text-neutral-900"
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Ask My Documents (PDF)
          </button>
        </div>

        {/* Document Upload Drawer */}
        {mode === "documents" && (
          <div className="mb-4 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5 sm:p-4">
            <label
              htmlFor="pdf-upload"
              className="mb-1.5 block text-xs font-semibold text-neutral-800"
            >
              Upload a Research PDF
            </label>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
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
                className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-700 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-100 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-neutral-700 hover:file:bg-neutral-200"
              />

              <button
                type="button"
                onClick={handleUpload}
                disabled={!selectedFile || uploadLoading || loading}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-neutral-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:opacity-50"
              >
                {uploadLoading ? "Processing..." : "Process PDF"}
              </button>
            </div>

            {documentId && (
              <p className="mt-2.5 break-all text-xs font-medium text-emerald-700">
                ✓ Document indexed and ready for semantic search. ID: {documentId}
              </p>
            )}

            <p className="mt-1.5 text-[11px] text-neutral-500">
              Your paper will be parsed, chunked, and vector-embedded for RAG search.
            </p>
          </div>
        )}

        <label
          htmlFor="question"
          className="mb-1.5 block px-0.5 text-xs font-semibold text-neutral-800"
        >
          {mode === "web"
            ? "What are you researching today?"
            : "What would you like to know about your document?"}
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
          placeholder="Ask a technical question, compare frameworks, or explore concepts..."
          maxLength={2000}
          required
          rows={3}
          className="w-full resize-y rounded-xl border border-neutral-200 bg-neutral-50/40 p-3 text-sm leading-relaxed text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-400 focus:bg-white focus:ring-1 focus:ring-neutral-400"
        />

        <div className="mt-3 flex flex-col gap-2.5 border-t border-neutral-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-neutral-400">
            {question.length}/2000 characters · <kbd className="font-sans">Enter</kbd> to submit
          </p>

          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-neutral-900 px-5 py-2.5 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[38px]"
          >
            {loading ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Synthesizing...
              </>
            ) : (
              <>
                {mode === "web" ? "Run Research" : "Search Document"}
                <span aria-hidden="true">→</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Suggested Questions - Mobile-Friendly Horizontal Swipe */}
      <div className="mt-3 flex items-center justify-start gap-1.5 overflow-x-auto px-1 py-1 sm:justify-center sm:overflow-visible">
        <span className="shrink-0 text-[11px] font-medium text-neutral-400">
          Suggestions:
        </span>

        {suggestions.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setQuestion(item)}
            className="shrink-0 rounded-lg border border-neutral-200/90 bg-white px-2.5 py-1 text-[11px] text-neutral-600 shadow-2xs transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900"
          >
            {item}
          </button>
        ))}
      </div>
    </section>
  );
}
