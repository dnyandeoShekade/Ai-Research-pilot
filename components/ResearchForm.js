"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { Globe2, FileText, Workflow, ArrowUpRight, ArrowRight, Paperclip, X, LoaderCircle } from "lucide-react";

const modes = [
  ["web","Web",Globe2,"Search the web","Ask a question and compare evidence across sources."],
  ["documents","PDF",FileText,"Ask your PDF","Find answers with references to the original pages."],
  ["agent","AI Agent",Workflow,"Run an investigation","Let Gemini choose between web search and your indexed PDF."],
];
const examples = {
  web:["What changed in India's EV market last year?", "How do cities keep streets cooler in summer?", "Compare lithium-ion and sodium-ion batteries."],
  documents:["Summarize the main finding and cite its page.", "Which assumptions affect the conclusion?", "List the numbers that support the argument."],
  agent:["Compare this PDF with recent public research.", "Find two sources that disagree on remote work.", "Which claims in this paper need more evidence?"],
};
export default function ResearchForm({
  hasResult,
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
  const pending = loading || uploadLoading;
  const [, , , title, hint] = modes.find(([key]) => key === mode);
  const choose = (file) => {
    setSelectedFile(file);
    setPdfUrl(file ? URL.createObjectURL(file) : null);
    setPdfViewerOpen(false);
    setPdfPage(1);
    setError("");
  };
  return (
    <section className="desk">
      <div className="intro">
        <div><div className="eyebrow">RESEARCH DESK</div><h2>{title}<i>.</i></h2><p>{hint}</p></div>
        <svg aria-hidden="true" viewBox="0 0 200 122" className="orbit" data-busy={loading}>
          <g className="orbit-lines">
          {Array.from({length:18},(_,i)=><ellipse key={i} cx="100" cy="61" rx="84" ry="26" transform={`rotate(${i*4-34} 100 61)`} fill="none" stroke="#2349bf" strokeWidth=".85"/>)}
          </g>
          <circle cx="100" cy="61" r="11" fill="#fe6538"/>
        </svg>
      </div>
      <Tabs.Root value={mode} onValueChange={handleModeChange} className="paper">
        <Tabs.List className="modes" aria-label="Research mode">
          {modes.map(([key,label,Icon])=><Tabs.Trigger key={key} value={key} disabled={pending}><Icon size={17}/>{label}</Tabs.Trigger>)}
        </Tabs.List>
        <Tabs.Content key={mode} value={mode}>
          <form onSubmit={mode==="documents"?handleAskDocument:handleResearch}>
            {mode!=="web" && <div className="attach">
              <label className="pick"><Paperclip size={16}/>{selectedFile ? "Replace PDF" : mode==="agent" ? "Attach PDF (optional)" : "Choose PDF"}
                <input type="file" className="sr-only" disabled={pending} accept="application/pdf,.pdf" onChange={e=>{const file=e.target.files?.[0];if(file) choose(file);e.target.value=""}}/>
              </label>
              {selectedFile ? <><span className="truncate max-w-48">{selectedFile.name}</span>
                {documentId ? <strong>Indexed</strong> : <button type="button" onClick={handleUpload} disabled={pending}>{uploadLoading?"Indexing...":"Process PDF"}</button>}
                <button type="button" aria-label="Remove PDF" disabled={pending} onClick={()=>choose(null)}><X size={18}/></button></> : <span>Up to 10 MB</span>}
            </div>}
            <textarea aria-label="Research question" id="question" required maxLength={2000} value={question} disabled={pending}
              placeholder={mode==="documents"?"What should I look for in the PDF?":"What do you want to find out?"}
              onChange={e=>setQuestion(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form.requestSubmit()}}}/>
            <div className="controls"><span>{question.length} / 2000</span>
              <button type="submit" disabled={pending||!question.trim()||(mode!=="web"&&!!selectedFile&&!documentId)||(mode==="documents"&&!documentId)}>
                {loading ? <><LoaderCircle className="animate-spin" size={17}/>Working...</> : <>{mode==="agent"?"Run Agent":mode==="web"?"Run Research":"Ask PDF"}<ArrowRight size={17}/></>}
              </button>
            </div>
          </form>
        </Tabs.Content>
      </Tabs.Root>
      {!hasResult && !pending && <div className="starts">
        <h3>Try a question</h3>
        {examples[mode].map(item=><button type="button" key={item} onClick={()=>{setQuestion(item);document.getElementById("question").focus()}}>{item}<ArrowUpRight size={16}/></button>)}
      </div>}
    </section>
  );
}
