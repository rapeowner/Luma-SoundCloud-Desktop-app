(()=>{
if(top!==window||!['soundcloud.com','www.soundcloud.com'].includes(location.hostname))return;
const css=`
html body,html body *:not(input,textarea,[contenteditable]:not([contenteditable=false]),[contenteditable]:not([contenteditable=false]) *){
 -webkit-user-select:none!important;user-select:none!important
}
html body :is(input,textarea,[contenteditable]:not([contenteditable=false]),[contenteditable]:not([contenteditable=false]) *){
 -webkit-user-select:text!important;user-select:text!important
}

html,body,#root,#__next,body>div:has(main),main{background:transparent!important;color-scheme:dark}
*{scrollbar-width:none!important}
*::-webkit-scrollbar{display:none!important;width:0!important}
main{padding-bottom:36px!important;box-sizing:border-box}
`;
const track = `
main{
 --track-radius:var(--curve,28px);
 --inner-radius:calc(var(--track-radius)*.58);
 --track-glass:var(--l-surface,linear-gradient(130deg,#ffffff18,#ffffff06)),color-mix(in srgb,var(--ink,#1d1b28) 51%,transparent);
 --track-edge:rgb(255 255 255 / clamp(.07,calc(var(--rim,.24)*.44),.24));
 --track-light:var(--l-shadow,inset 0 1px #ffffff30,0 8px 24px -12px #08071890);
}
/* Mirror the fixed backdrop so the webview can blur it inside this document. */
body:has(main section h1)::before{
 content:"";position:fixed;inset:var(--track-offset,-106px) 0 auto;height:var(--track-height,100vh);z-index:-1;pointer-events:none;
 background:linear-gradient(rgb(5 6 16 / var(--shade,0)),rgb(5 6 16 / var(--shade,0))),var(--queue-wall,none) center/var(--fit,cover) no-repeat,var(--scene,transparent);
}
main>div:has(>section h1){gap:22px!important;padding-block:4px 18px}
main section:has(h1)~div:has(aside){padding-inline:0!important;gap:22px!important;align-items:flex-start!important}
main :is(section:has(h1),section:first-child:has(canvas),section:has(h1)~div:has(aside)>div){
 background:var(--track-glass)!important;backdrop-filter:blur(var(--blur,22px)) saturate(135%);
 border:1px solid var(--track-edge)!important;border-radius:var(--track-radius)!important;
 box-shadow:var(--track-light)!important;box-sizing:border-box;min-width:0;
}
main section:has(h1){overflow:hidden}
main section:has(h1)~div:has(aside)>div{padding:20px 24px}
main section:has(h1)~div>div:has(aside){padding:14px}
main aside{padding:0!important;background:transparent!important;border:none!important;box-shadow:none!important;min-width:0}
main aside>.MuiStack-root:first-child>.MuiStack-root:has(>hr){
 background:transparent!important;padding:10px 8px 8px!important
}
main aside>.MuiStack-root:first-child>.MuiStack-root:has(>hr) button:not(.MuiButton-contained){border-color:#ffffff30!important}
main aside>.MuiStack-root:first-child>.MuiStack-root:has(>hr) .MuiStack-root>.MuiStack-root>div:last-child,
main aside>.MuiStack-root:first-child>.MuiStack-root>.MuiBox-root .MuiStack-root>:last-child{color:#d0d0dc!important}
main aside>.MuiStack-root:first-child>.MuiStack-root>.MuiBox-root :is(a>.MuiStack-root,.MuiBox-root>.MuiStack-root){
 background:linear-gradient(140deg,#ffffff13,#ffffff05),#19182735!important;
 border-radius:var(--inner-radius)!important;box-shadow:inset 0 0 0 1px #ffffff14
}
main aside hr,main .MuiDivider-root{border-color:#ffffff19!important}
main section li.MuiBox-root:has(>img),main section .MuiSlider-root img,main section .MuiSlider-root .MuiBox-root:has(>img){display:none!important;pointer-events:none!important}
main section:has(h1) h1{color:#fff!important;text-shadow:0 2px 8px #0005}
main section:has(h1) .MuiBox-root>.MuiBox-root:has(>img:not([width="24"]):not([width="32"])):not(li *):not(form *){
 border-radius:var(--inner-radius)!important;overflow:hidden
}
main section:has(h1) .MuiBox-root>.MuiBox-root>img:not(li img):not(form img){border-radius:inherit!important}
main section:has(h1) button,main section:has(h1) input{border-radius:32px!important}
main section:has(h1) button:hover{background-color:color-mix(in srgb,var(--accent,#babaff) 25%,transparent)!important}
main .MuiPaper-root{background-color:#17182c99!important;border-radius:18px!important}
@media(prefers-reduced-motion:no-preference){
 main section:has(h1),main section:has(h1)~div:has(aside)>div{animation:luma-rise .34s cubic-bezier(.18,.8,.2,1)}
 main button,main a,main img{transition:transform .28s cubic-bezier(.18,.8,.2,1),color .2s,background-color .2s!important}
 main button:hover{transform:translateY(-1px)}
 main button:active{transform:scale(.94)}
 @keyframes luma-rise{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}
}
`;
const stats=`
body>div.MuiBox-root{background:transparent!important}
.MuiStack-root>.MuiBox-root:has(svg),.MuiPaper-root.MuiPaper-outlined{background:var(--l-surface),#ffffff09!important;border:1px solid #ffffff16!important;border-radius:14px!important}
.MuiButtonBase-root.MuiButton-root{border-radius:24px!important;border-color:#ffffff30!important}
.MuiButtonBase-root.MuiButton-contained{background:var(--accent)!important;color:#161724!important}
svg :is(path,polyline)[stroke]:not([stroke="none"]){stroke:var(--accent)!important}
@media(prefers-reduced-motion:no-preference){.MuiButtonBase-root,.MuiPaper-root{transition:background-color .25s,transform .28s!important}.MuiButtonBase-root:hover,.MuiPaper-root:hover{transform:translateY(-1px)}}
`;
const seen=new WeakSet();
const resize=new ResizeObserver(sync);
function sync(){
for(const frame of document.querySelectorAll('iframe.webiIframe,iframe.webiEmbeddedModuleIframe')){
if(!seen.has(frame)){seen.add(frame);resize.observe(frame);frame.addEventListener('load',sync)}
const doc=frame.contentDocument;if(!doc?.head)continue;
let sheet=doc.getElementById('lu-frame-css');
const module=frame.matches('.webiEmbeddedModuleIframe');
if(!sheet){
 sheet=doc.createElement('style');sheet.id='lu-frame-css';
 sheet.textContent=':root{}\n'+css+(module?stats:track);
 doc.head.append(sheet)
}
// SoundCloud rewrites the inline styles on its document root during navigation.
const theme=sheet.sheet?.cssRules[0]?.style;if(!theme)continue;
const styles=getComputedStyle(document.documentElement);
function set(name,value){
 if(theme.getPropertyValue(name)!==value)theme.setProperty(name,value)
}
for(const name of ['--accent','--curve','--pane','--shine','--rim','--l-surface','--l-shadow','--l-glint','--ink','--blur','--scene','--queue-wall','--shade','--fit']){
 set(name,styles.getPropertyValue(name).trim())
}
if(!module){
 set('--track-offset',-frame.getBoundingClientRect().top+'px');
 set('--track-height',window.innerHeight+'px')
}
}}
function init(){
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['style']});
new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('iframe')||n.querySelector('iframe')))))sync()}).observe(document.body,{childList:true,subtree:true});
sync();
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})();


