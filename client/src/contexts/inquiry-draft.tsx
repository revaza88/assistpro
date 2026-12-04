import { createContext, useContext, useState, useRef, type ReactNode } from 'react';

type Draft = { name: string; contact: string; message: string; privacy: boolean };
const emptyDraft: Draft = { name: '', contact: '', message: '', privacy: false };
type AttemptToken={key:string;revision:number};
const Context = createContext<{ draft: Draft; update: (patch: Partial<Draft>) => void; clear: () => void; keyFor:(payload:string)=>AttemptToken; complete:(id:number,context:string,token:AttemptToken)=>void; receipt:{id:number;context:string}|null } | null>(null);

// In-memory only: navigating back to edit the selection does not discard the form.
export function InquiryDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState(emptyDraft);
  const [receipt,setReceipt]=useState<{id:number;context:string}|null>(null);
  // Memory only. A failed/lost response can replay after SPA navigation. No
  // transcript/contact/payload is written to localStorage, URL or analytics.
  const attempt=useRef<{payload:string;key:string}|null>(null);
  const revision=useRef(0);
  const clear=()=>{revision.current++;setDraft(emptyDraft);setReceipt(null);attempt.current=null;};
  return <Context.Provider value={{ draft, receipt,update: patch => {revision.current++;setDraft(current => ({ ...current, ...patch }));setReceipt(null);}, clear,
    keyFor:payload=>{if(attempt.current?.payload!==payload)attempt.current={payload,key:crypto.randomUUID()};return {key:attempt.current.key,revision:revision.current};},
    complete:(id,context,token)=>{if(attempt.current?.key!==token.key||revision.current!==token.revision)return;setDraft(emptyDraft);attempt.current=null;setReceipt({id,context});}
  }}>{children}</Context.Provider>;
}

export function useInquiryDraft() {
  const value = useContext(Context);
  if (!value) throw new Error('InquiryDraftProvider is missing');
  return value;
}
