"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Children, cloneElement, isValidElement } from "react";

// Promote numbered report sections to headings while leaving numbered findings as lists.
function prepareAnswer(answer) {
  return answer.replace(
    /^(\s*)(\d{1,2})\.\s+(Executive Summary|Overview|Background|Key Findings|Findings|Analysis|Methodology|Recommendations|Limitations|Conclusion|Key Takeaways|Sources)\s*$/gim,
    "$1## $2. $3",
  );
}

// Render citation-like inline text as compact neutral badges.
function renderInlineCitations(children) {
  const citationPattern =
    /(\[\d+(?:\s*[,–-]\s*\d+)*\]|\([A-Z][^()\n]{1,80}\)|\[Document:[^\]]+\])/;

  return Children.map(children, (child) => {
    if (typeof child === "string") {
      return child.split(citationPattern).map((part, index) =>
        citationPattern.test(part) ? (
          <span
            key={`${part}-${index}`}
            className="mx-0.5 inline-flex align-baseline rounded bg-neutral-100 px-1.5 py-0.5 text-[0.8em] font-medium leading-none text-neutral-800 ring-1 ring-inset ring-neutral-200/80"
          >
            {part}
          </span>
        ) : (
          part
        ),
      );
    }

    if (isValidElement(child)) {
      return cloneElement(child, undefined, renderInlineCitations(child.props.children));
    }

    return child;
  });
}

export default function ResearchResults({
  answer,
  provider,
  claimChecks,
  validSources,
  pdfUrl,
  mode,
  documentSources,
  pdfViewerOpen,
  pdfPage,
  setPdfPage,
  setPdfViewerOpen,
  handleCopy,
  copyMessage,
  verificationSummary,
  sources,
  normalizeStatus,
  statusConfig,
  isValidHttpUrl,
}) {
  return (
    <>
      {(answer ||
        claimChecks.length > 0 ||
        validSources.length > 0 ||
        pdfUrl ||
        (mode === "documents" && documentSources.length > 0)) && (
        <div className="mx-auto mt-10 grid w-full max-w-7xl grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Main Research Report Section */}
          {answer && (
            <section className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200/90 bg-white font-sans shadow-xs lg:col-span-7 xl:col-span-8">
              {/* Report Header */}
              <div className="flex flex-col gap-3 border-b border-neutral-100 bg-neutral-50/50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    Step 3: Your Research Results
                  </div>
                  <h3 className="mt-0.5 text-lg font-bold tracking-tight text-neutral-900 sm:text-xl">
                    Structured Research Summary
                  </h3>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Generated with verified sources · Fact-checked against original text
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow-2xs transition hover:bg-neutral-50 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                  >
                    {copyMessage ? "✓ Copied to Clipboard" : "Copy Report"}
                  </button>
                  {copyMessage && (
                    <span role="status" className="text-xs font-medium text-emerald-700">
                      {copyMessage}
                    </span>
                  )}
                </div>
              </div>

              {/* Prose Content */}
              <div className="p-4 sm:p-6 md:p-8">
                <div className="prose prose-neutral max-w-none break-words text-sm leading-relaxed text-neutral-700 sm:text-[15px] prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-neutral-900 prose-h1:mb-3 prose-h1:mt-6 prose-h1:border-l-2 prose-h1:border-neutral-900 prose-h1:pl-3 prose-h1:text-base prose-h2:mb-3 prose-h2:mt-6 prose-h2:border-l-2 prose-h2:border-neutral-900 prose-h2:pl-3 prose-h2:text-base prose-h3:mb-3 prose-h3:mt-5 prose-h3:border-l-2 prose-h3:border-neutral-900 prose-h3:pl-3 prose-h3:text-sm prose-p:my-2.5 prose-li:my-1.5 prose-ul:my-2.5 prose-ol:my-2.5 prose-a:text-blue-600 prose-a:underline-offset-2 prose-a:no-underline hover:prose-a:underline prose-blockquote:my-4 prose-blockquote:border-neutral-300 prose-blockquote:text-neutral-600 prose-code:rounded prose-code:bg-neutral-100 prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-neutral-800 prose-pre:overflow-x-auto prose-pre:rounded-xl prose-pre:bg-neutral-900 prose-pre:text-neutral-100 prose-table:my-4 prose-table:block prose-table:overflow-x-auto prose-th:bg-neutral-50 prose-th:px-3 prose-th:py-2 prose-td:px-3 prose-td:py-2 prose-hr:my-5 prose-hr:border-neutral-200 prose-strong:font-semibold prose-strong:text-neutral-950">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => (
                        <h1 className="mb-3 mt-6 border-l-2 border-neutral-900 pl-3 text-base font-bold text-neutral-900">
                          {renderInlineCitations(children)}
                        </h1>
                      ),
                      h2: ({ children }) => (
                        <h2 className="mb-3 mt-6 border-l-2 border-neutral-900 pl-3 text-base font-bold text-neutral-900">
                          {renderInlineCitations(children)}
                        </h2>
                      ),
                      h3: ({ children }) => (
                        <h3 className="mb-3 mt-5 border-l-2 border-neutral-900 pl-3 text-sm font-bold text-neutral-900">
                          {renderInlineCitations(children)}
                        </h3>
                      ),
                      p: ({ children }) => (
                        <p className="my-2.5 text-sm leading-relaxed text-neutral-700 sm:text-[15px]">
                          {renderInlineCitations(children)}
                        </p>
                      ),
                      ul: ({ children }) => (
                        <ul className="my-2.5 list-disc space-y-1.5 pl-5 marker:text-neutral-400">
                          {children}
                        </ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="my-2.5 list-decimal space-y-1.5 pl-5 marker:font-medium marker:text-neutral-500">
                          {children}
                        </ol>
                      ),
                      li: ({ children }) => (
                        <li className="py-0.5 pl-1 text-sm text-neutral-700 [&>p]:my-0">
                          {renderInlineCitations(children)}
                        </li>
                      ),
                      strong: ({ children }) => (
                        <strong className="font-semibold text-neutral-950">
                          {renderInlineCitations(children)}
                        </strong>
                      ),
                      a: ({ href, children, ...props }) => {
                        const safeHref = isValidHttpUrl(href || "")
                          ? href
                          : undefined;

                        return (
                          <a
                            {...props}
                            href={safeHref}
                            target={safeHref ? "_blank" : undefined}
                            rel={safeHref ? "noopener noreferrer" : undefined}
                            className="text-blue-600 underline-offset-2 hover:underline"
                          >
                            {renderInlineCitations(children)}
                          </a>
                        );
                      },
                    }}
                  >
                    {prepareAnswer(answer)}
                  </ReactMarkdown>
                </div>
              </div>

              {/* Informative Disclaimer */}
              <div className="border-t border-neutral-100 bg-neutral-50/40 px-4 py-3 text-[11px] leading-relaxed text-neutral-500 sm:px-6">
                💡 <strong>How this was created:</strong> This answer was generated by searching real sources and extracting directly referenced facts. You can review the exact evidence and sources in the sidebar.
              </div>
            </section>
          )}

          {/* Quotes From PDF Section (Plain-English Replacement for RAG Chunks) */}
          {mode === "documents" && documentSources.length > 0 && (
            <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-12">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <h3 className="text-base font-bold text-neutral-900">
                  Exact Quotes Found in Your Uploaded PDF
                </h3>
                <span className="text-xs text-neutral-500">
                  {documentSources.length} matching passages found
                </span>
              </div>
              <p className="mt-0.5 text-xs text-neutral-500">
                These are the exact sections the AI extracted from your document to answer your question. Click &ldquo;Open Page&rdquo; to view the PDF at that page.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {documentSources.map((source, index) => (
                  <article
                    key={`${source.filename}-${source.chunkIndex}-${index}`}
                    className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-3.5 transition hover:bg-neutral-50"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-neutral-200/60 pb-2">
                      <p className="truncate text-xs font-semibold text-neutral-900">
                        📄 {source.filename}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPdfPage(
                            Math.max(1, Number(source.pageNumber) || 1),
                          );
                          setPdfViewerOpen(true);
                        }}
                        className="shrink-0 rounded bg-white px-2 py-0.5 text-xs font-semibold text-blue-600 border border-neutral-200 hover:underline shadow-2xs"
                      >
                        Open Page {source.pageNumber || 1} ↗
                      </button>
                    </div>

                    <p className="mt-2 text-[11px] text-neutral-500">
                      Relevance Match: <strong>{(source.similarity * 100).toFixed(0)}%</strong>
                    </p>

                    {source.text && (
                      <p className="mt-1.5 line-clamp-4 text-xs leading-relaxed text-neutral-700 italic">
                        &ldquo;{source.text}&rdquo;
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* PDF Viewer */}
          {pdfUrl && pdfViewerOpen && (
            <section className="rounded-2xl border border-neutral-200 bg-white p-3.5 shadow-xs sm:p-5 lg:col-span-12">
              <div className="mb-3 flex items-center justify-between gap-4 border-b border-neutral-100 pb-3">
                <h2 className="text-sm font-bold text-neutral-900 sm:text-base">
                  Viewing Document — Page {pdfPage}
                </h2>
                <button
                  type="button"
                  onClick={() => setPdfViewerOpen(false)}
                  className="rounded-md border border-neutral-200 px-2.5 py-1 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                >
                  ✕ Close PDF Viewer
                </button>
              </div>

              <iframe
                key={`${pdfUrl}-${pdfPage}`}
                src={`${pdfUrl}#page=${pdfPage}`}
                title="PDF Viewer"
                className="h-[50vh] min-h-[350px] w-full rounded-lg bg-neutral-100 sm:h-[650px]"
              />
            </section>
          )}

          {/* Sidebar: Plain-Language Fact-Check Breakdown & Sources */}
          <aside className="space-y-6 lg:col-span-5 xl:col-span-4">
            {/* Fact-Check Review Panel */}
            {claimChecks.length > 0 && (
              <section
                aria-labelledby="verification-heading"
                className="rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="mb-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    Quality Assurance
                  </span>
                  <h3
                    id="verification-heading"
                    className="mt-0.5 text-base font-bold text-neutral-950"
                  >
                    Fact-Check Verification
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                    We tested the AI&apos;s claims against the retrieved source texts to prevent hallucinations:
                  </p>
                </div>

                {/* Scorecard in Plain Terms */}
                <div className="mb-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      ✓ Verified
                    </p>
                    <p className="mt-0.5 text-xl font-bold text-emerald-900">
                      {verificationSummary.supported}
                    </p>
                  </div>

                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                      ✕ Inaccurate
                    </p>
                    <p className="mt-0.5 text-xl font-bold text-rose-900">
                      {verificationSummary.contradicted}
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      ? Unverified
                    </p>
                    <p className="mt-0.5 text-xl font-bold text-amber-900">
                      {verificationSummary.uncertain}
                    </p>
                  </div>
                </div>

                {/* Statements List */}
                <div className="space-y-3">
                  {claimChecks.map((item, index) => {
                    const status = normalizeStatus(item.status);

                    const badge = statusConfig[status] || {
                      label: "Unverified",
                      marker: "?",
                      classes: "bg-neutral-100 text-neutral-700 ring-neutral-200",
                    };

                    const evidenceUrls = Array.isArray(item.sourceUrls)
                      ? [...new Set(item.sourceUrls.filter(isValidHttpUrl))]
                      : [];

                    return (
                      <article
                        key={`${item.claim || "claim"}-${index}`}
                        className="rounded-xl border border-neutral-200 bg-neutral-50/40 p-3.5 transition hover:bg-neutral-50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-neutral-400">
                            Statement {index + 1}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${badge.classes}`}
                          >
                            <span aria-hidden="true">{badge.marker}</span>
                            {badge.label}
                          </span>
                        </div>

                        <p className="mt-2 text-xs font-medium leading-relaxed text-neutral-900">
                          {item.claim || "No statement text provided."}
                        </p>

                        {item.explanation && (
                          <div className="mt-2 rounded-lg bg-white p-2.5 ring-1 ring-neutral-200/70">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                              Verification Reason
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                              {item.explanation}
                            </p>
                          </div>
                        )}

                        {evidenceUrls.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-neutral-100">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                              Referenced Sources
                            </p>
                            <ul className="mt-1 space-y-1">
                              {evidenceUrls.map((url, sourceIndex) => {
                                const matchingSource = sources.find(
                                  (source) => source.url === url,
                                );

                                return (
                                  <li key={`${url}-${sourceIndex}`}>
                                    <a
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="break-all text-xs text-blue-600 hover:underline"
                                    >
                                      {matchingSource?.title ||
                                        `Source ${sourceIndex + 1}`}{" "}
                                      ↗
                                    </a>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Referenced Sources Panel */}
            {validSources.length > 0 && (
              <section
                aria-labelledby="sources-heading"
                className="rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="mb-3">
                  <div className="flex items-center justify-between">
                    <h3
                      id="sources-heading"
                      className="text-base font-bold text-neutral-950"
                    >
                      Web Sources Consulted
                    </h3>
                    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-700">
                      {validSources.length} sources
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    Real internet links used to research and answer your question:
                  </p>
                </div>

                <ul className="space-y-2.5">
                  {validSources.map((source, index) => (
                    <li
                      key={`${source.url}-${index}`}
                      className="rounded-xl border border-neutral-200 bg-neutral-50/40 p-3 transition hover:bg-white hover:shadow-2xs"
                    >
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-neutral-900 hover:text-blue-600 hover:underline"
                      >
                        {index + 1}. {source.title || source.url} ↗
                      </a>

                      {source.content && (
                        <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-neutral-500">
                          {source.content
                            .replace(/\\#/g, "#")
                            .replace(/\\([*_[\]()])/g, "$1")
                            .slice(0, 180)}
                          {source.content.length > 180 ? "..." : ""}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
