import { useLayoutEffect, useRef, useState } from 'react'
import instrumentSans from '@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff2?inline'

const START = 330
/** Past this a visual is a page of its own, and scrolling it is right. */
const TALLEST = 2400
/** Visuals drawn to fill whatever frame they get have no height of their own to follow. */
const fillsItsFrame = (html: string) =>
  /\d(?:[sld]?vh|vmin|vmax|[sld]?vb)\b|innerHeight|clientHeight|visualViewport|height\s*:\s*100%/i.test(html)

/**
 * Runs inside the sandbox, where the page cannot look. It only reports a height and scales the body.
 * auto: the frame follows the content. fit: the writer chose a size, so the content follows the frame.
 */
const FITTER = (fills: boolean) => `(()=>{
const FILLS=${fills},MOST=${TALLEST},root=document.documentElement;let mode='',over=-1,timer=0;
const later=(ms)=>{clearTimeout(timer);timer=setTimeout(fit,ms)};
const zoom=(z)=>{document.body.style.zoom=Math.abs(z-1)<.004?'':z};
const need=()=>{const b=document.body;let low=b.getBoundingClientRect().bottom+(parseFloat(getComputedStyle(b).marginBottom)||0),n=0;
for(const e of b.querySelectorAll('*')){if(++n>3000)break;if(e.ownerSVGElement)continue;const r=e.getBoundingClientRect();if(r.height&&r.bottom>low)low=r.bottom}
low+=scrollY;return Math.ceil(FILLS||root.scrollHeight>innerHeight?Math.max(root.scrollHeight,low):low)};
const fit=()=>{if(!mode||!document.body)return;zoom(1);
const wide=root.clientWidth,h=innerHeight;let n=need();
let z=root.scrollWidth>wide+1?Math.max(.35,wide/root.scrollWidth):1;
if(mode==='fit'){if(!FILLS||n>h+1)z=Math.max(.3,Math.min(2.5,h/n));zoom(z);
for(let i=0;i<5;i++){const k=Math.min(h/root.scrollHeight,wide/root.scrollWidth);if(k>.995)break;z=Math.max(.3,z*k);zoom(z)}
root.style.overflowY=root.scrollHeight>h+2?'auto':'hidden';return}
if(z<1){zoom(z);n=Math.max(Math.ceil(n*z),root.scrollHeight>h?root.scrollHeight:0)}
root.style.overflowY=n>MOST?'auto':'hidden';
if(FILLS){if(n<=h+1)return;if(over>=0&&n-h>=over-1){if(n-h>40)root.style.overflowY='auto';return}over=n-h}
parent.postMessage({folioHeight:n},'*')};
addEventListener('message',(e)=>{if(e.source!==parent||!e.data||!e.data.folioFrame)return;mode=e.data.folioFrame;over=-1;fit()});
addEventListener('resize',()=>mode==='fit'?fit():later(80));
for(const t of ['click','input','keyup'])addEventListener(t,()=>later(120),true);
addEventListener('load',()=>{parent.postMessage({folioReady:true},'*');new ResizeObserver(()=>later(60)).observe(document.body);document.fonts&&document.fonts.ready.then(()=>later(0));later(400)});
})()`

export function sandboxDocument(html: string) {
  // The iframe has an opaque origin. Generated scripts cannot reach the editor or the network.
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@font-face{font-family:'Instrument Sans';src:url('${instrumentSans}') format('woff2');font-weight:400}html{scrollbar-width:thin}body{font-family:'Instrument Sans',sans-serif}</style><script>${FITTER(fillsItsFrame(html))}</script></head><body>${html}</body></html>`
}

/** Nobody scrolls inside a scroll: the frame takes the height of what was made, or the one the writer chose. */
export default function Frame({
  html,
  title,
  height,
  start = START,
}: {
  html: string
  title: string
  /** Chosen by the writer. The content is scaled to fit it. */
  height?: number
  /** Before the content has answered, and for good when it simply fills its frame. */
  start?: number | string
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [own, setOwn] = useState<number | null>(null)
  const chosen = height !== undefined
  useLayoutEffect(() => setOwn(null), [html])
  // Listening starts before the frame can load, or its first answer could be missed.
  useLayoutEffect(() => {
    const ask = () => frame.current?.contentWindow?.postMessage({ folioFrame: chosen ? 'fit' : 'auto' }, '*')
    const hear = (e: MessageEvent) => {
      if (!e.source || e.source !== frame.current?.contentWindow || !e.data) return
      const { folioReady, folioHeight } = e.data as { folioReady?: unknown; folioHeight?: unknown }
      if (folioReady) return ask()
      const said = Math.ceil(Number(folioHeight))
      if (!chosen && said > 0) setOwn(Math.max(40, Math.min(TALLEST, said)))
    }
    window.addEventListener('message', hear)
    ask()
    return () => window.removeEventListener('message', hear)
  }, [html, chosen])
  return (
    <iframe
      ref={frame}
      className="artifact-frame"
      title={title}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={sandboxDocument(html)}
      style={{ height: height ?? own ?? start }}
    />
  )
}
