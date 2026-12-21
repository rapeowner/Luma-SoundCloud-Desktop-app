(()=>{
if(top!==window||!['soundcloud.com','www.soundcloud.com'].includes(location.hostname))return;
const send=s=>window.ipc.postMessage(s);
function start(){
const bar=document.createElement('div');bar.id='luma-bar';
const icon=d=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
bar.innerHTML='<i class="lu-cloud" aria-hidden="true"></i><b>Luma</b>';
for(const [cmd,name,d] of [['min','Свернуть','M5 12h14'],['max','Развернуть или восстановить','M6 5h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1Z'],['close','Закрыть','M6 6l12 12M6 18L18 6']]){
const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name);b.innerHTML=icon(d);b.onclick=e=>{if(e.isTrusted)send(cmd)};bar.append(b)}
bar.ondblclick=e=>{if(!e.target.closest('button'))send('max')};
let down=false;
bar.onmousedown=e=>{down=e.button===0&&!e.target.closest('button')};
bar.onmousemove=e=>{if(down&&e.buttons===1){down=false;send('drag')}};
document.body.append(bar);send('ready');
for(const dir of ['n','s','e','w','ne','nw','se','sw']){
const el=document.createElement('div');el.style.cssText='position:fixed;z-index:2147483647;cursor:'+dir+'-resize;width:'+(dir.match(/[ew]/)?dir.length*4+'px':'100%')+';height:'+(dir.match(/[ns]/)?dir.length*4+'px':'100%')+';'+(dir.includes('s')?'bottom':'top')+':0;'+(dir.includes('e')?'right':'left')+':0';
el.onmousedown=e=>{if(e.button===0)send(dir)};document.body.append(el)}
function queueStyle(){
const queue=document.querySelector('.playControls .queue');
if(!queue)return;
const badge=document.querySelector('.playbackSoundBadge');
const key=badge?.querySelector('.playbackSoundBadge__showQueue');
if(key){
key.classList.add('lu-queue-key');

const open=queue.classList.contains('m-visible');
key.classList.toggle('lu-open',!!open);
key.setAttribute('aria-expanded',String(open));
key.setAttribute('aria-label',document.documentElement.dataset.lumaLanguage==='en'?'Next up':'Очередь');
}
if(!queue.classList.contains('m-visible') && queue.dataset.luReady) return;
queue.dataset.luReady='1';
const title=badge?.querySelector('.playbackSoundBadge__titleLink')?.pathname;
for(const el of queue.querySelectorAll('.queueItem,.queue__item,.queueItemView')){
el.classList.toggle('lu-current',!!title&&[...el.querySelectorAll('a[href]')].some(a=>a.pathname===title));
}
if(document.documentElement.dataset.lumaLanguage==='en')return;
for(const el of queue.querySelectorAll('.queue__title,.queue__clear,.queueFallback__heading,.queueFallback__subheading,h3,h4')){
if(el.childElementCount)continue;
const label={'Next up':'Очередь','Clear':'Очистить','Autoplay station':'Автовоспроизведение'}[el.textContent.trim()];
if(typeof label==='string')el.textContent=label;
else if(el.matches('.queueFallback__subheading')&&el.textContent.includes('Hear related'))el.textContent='Похожие треки после окончания очереди';
}
}
document.addEventListener('click',e=>{if(e.target.closest?.('.playControls'))requestAnimationFrame(queueStyle)},true);
document.addEventListener('transitionend',e=>{if(e.target.matches?.('.playControls__queue'))queueStyle()},true);
function refresh(){
queueStyle();
const right=document.querySelector('.header__right');
if(right&&!right.querySelector('.luma-colors')){
const b=document.createElement('button');b.className='luma-colors';b.title='Темы Luma';b.setAttribute('aria-label',b.title);b.innerHTML=icon('M12 3a9 9 0 1 0 0 18c4 0-2-6 4-6 8 0 6-12-4-12ZM7 12h.3M10 8h.3M15 8h.3M18 11h.3');
b.onclick=()=>document.dispatchEvent(new Event('luma-colors'));const settings=b.cloneNode(false);settings.className='luma-settings';settings.title='Оформление и Discord';settings.setAttribute('aria-label',settings.title);
settings.innerHTML=icon('M3 7h3m6 0h9M3 17h9m6 0h3M6 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0');
settings.onclick=()=>document.dispatchEvent(new Event('luma-settings'));right.append(b,settings)}
for(const m of document.querySelectorAll('.sidebarModule:not(.lu-stats),.mixedModularHome__item:not(.lu-upload)')){
const side=m.matches('.sidebarModule');
if(!(side?/artist tools|your insights|artist studio|инструменты артиста|ваша статистика/i:/latest upload|advanced insights|последняя загрузка/i).test(m.textContent)&&!m.querySelector('[class*="latestUpload" i],[class*="artistTools" i]'))continue;
m.classList.add(side?'lu-stats':'lu-upload');
for(const x of m.querySelectorAll('div,section,article,a,button')){
if(x.closest('.image,[class*="artwork" i]'))continue;
const c=getComputedStyle(x);
if(c.backgroundImage.includes('gradient')||c.backgroundColor!=='rgba(0, 0, 0, 0)'&&!c.backgroundImage.includes('url(')){
x.classList.add('lu-tile');
if(/view your insights/i.test(x.textContent)&&x.children.length<3&&x.textContent.trim().length<30)x.classList.add('lu-primary')
}}
}}
let wait=false;new MutationObserver(rs=>{if(!wait&&rs.some(r=>r.addedNodes.length&&[...r.addedNodes].some(n=>n.nodeType===1))){wait=true;setTimeout(()=>{wait=false;refresh()},220)}}).observe(document.body,{childList:true,subtree:true});refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();

