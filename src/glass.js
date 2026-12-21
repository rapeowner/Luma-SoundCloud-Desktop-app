(()=>{
if(window.top!==window||!['soundcloud.com','www.soundcloud.com'].includes(location.hostname))return;
const themes=[
 ['Лиловый','#9282fb','#cb687d','#392e73','#19162f','#cfc1ff'],
 ['Лагуна','#25aab0','#4091ff','#145466','#071829','#8ceade'],
 ['Закат','#f68256','#df639f','#843452','#261421','#ffbd9a'],
 ['Хвоя','#71b393','#b1af65','#1d5545','#091c1a','#adeec5'],
 ['Полночь','#486cff','#7363eb','#142f84','#080e22','#aacdff'],
 ['Графит','#888a96','#757584','#383846','#111117','#ededfa']
];
const defaults={theme:0,blur:22,opacity:22,shine:38,curve:26,shade:12,fit:'cover'};
const key='luma.design.v2';
let s={...defaults};
try{Object.assign(s,JSON.parse(localStorage.getItem(key)))}catch{}
const ranges=[['opacity','Плотность',85,'%'],['blur','Размытие',48,' px'],['shine','Блики',100,'%'],['curve','Скругление',40,' px'],['shade','Затемнение',90,'%']];
if(!themes[s.theme]||!Number.isInteger(s.theme))s.theme=0;
for(const [k,,max] of ranges)if(!Number.isInteger(s[k])||s[k]<0||s[k]>max)s[k]=defaults[k];
if(s.fit!=='contain')s.fit='cover';
function scene([,a,b,c,d]){
 return 'radial-gradient(ellipse at 4% 2%,'+a+'a8,transparent 58%),radial-gradient(ellipse at 98% 8%,'+b+'95,transparent 55%),radial-gradient(ellipse at 70% 105%,'+c+',transparent 65%),linear-gradient(125deg,'+d+',#0c0d19)';
}
function store(file){
 return new Promise((ok,fail)=>{
 const open=indexedDB.open('LumaAppearance',1);
 open.onupgradeneeded=()=>open.result.createObjectStore('images');
 open.onerror=()=>fail(open.error);
 open.onsuccess=()=>{
 const db=open.result,tx=db.transaction('images',file===undefined?'readonly':'readwrite'),os=tx.objectStore('images');
 const req=file===undefined?os.get('wall'):file?os.put(file,'wall'):os.delete('wall');
 tx.oncomplete=()=>{db.close();ok(req.result)};
 tx.onabort=()=>{db.close();fail(tx.error)};
 };
 });
}
function start(){
 const bg=document.createElement('div');bg.id='luma-scene';bg.setAttribute('aria-hidden','true');
 const p=document.createElement('dialog');p.id='luma-panel';p.setAttribute('aria-label','Оформление Luma');
 p.innerHTML='<header><div><strong>Оформление</strong><small>Luma &nbsp; / &nbsp; Liquid Glass</small></div><button id="close" aria-label="Закрыть">✕</button></header><div class="row lu-language"><b>Язык</b><div><button lang="ru">Русский</button><button lang="en">English</button></div></div><div class="palettes"></div>'+
 '<section class="wall"><small role="status">Обои · JPG, PNG, WebP или AVIF</small><div class="row"><button id="pick">＋ Свои обои</button><select aria-label="Размер обоев" hidden><option value="cover">Заполнить</option><option value="contain">Целиком</option></select><button id="remove" hidden title="Убрать обои" aria-label="Убрать обои">✕</button></div><input hidden type="file" accept="image/png,image/jpeg,image/webp,image/avif"></section>'+
 ranges.map(([k,label,max])=>'<label>'+label+'<input type="range" id="'+k+'" min="0" max="'+max+'"><output></output></label>').join('')+
 '<footer><button id="reset">Сбросить стекло</button><button class="done">Готово</button></footer>';
 document.body.prepend(bg);document.body.append(p);
 const q=x=>p.querySelector(x),input=q('[type=file]'),note=q('small[role]'),initial=note.textContent;
 let url='',last=-1;
 function paint(){
 const t=themes[s.theme],root=document.documentElement.style;
 const vars={scene:scene(t),accent:t[5],pane:'color-mix(in srgb,'+t[3]+' '+s.opacity+'%, transparent)',blur:s.blur+'px',curve:s.curve+'px',shine:s.shine*.0035,rim:s.shine*.008,shade:s.shade/100,fit:s.fit};
 for(const [k,v] of Object.entries(vars))root.setProperty('--'+k,v);
 if(last!==s.theme){window.ipc?.postMessage('theme:'+s.theme);last=s.theme}
 for(const [k,,,unit] of ranges){const el=q('#'+k);el.value=s[k];el.nextElementSibling.value=s[k]+unit}
 q('select').value=s.fit;
 [...q('.palettes').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===s.theme)));
 try{localStorage.setItem(key,JSON.stringify(s))}catch{note.textContent='Не удалось сохранить настройки'}
 }
 themes.forEach((t,i)=>{
 const b=document.createElement('button');b.textContent=t[0];b.style.background=scene(t);
 b.onclick=()=>{s.theme=i;paint()};q('.palettes').append(b);
 });
 for(const [k] of ranges)q('#'+k).oninput=e=>{s[k]=+e.target.value;paint()};
 q('select').onchange=e=>{s.fit=e.target.value;paint()};
 async function wallpaper(file,save){
 q('#pick').disabled=q('#remove').disabled=true;
 let tmp='';
 try{
 const img=new Image();
 if(file){
 if(!['image/jpeg','image/webp','image/avif','image/png'].includes(file.type))throw Error();
 tmp=URL.createObjectURL(file);img.alt='';img.src=tmp;await img.decode();
 }
 if(save)await store(file);
 bg.replaceChildren(...(file?[img]:[]));
 if(url)URL.revokeObjectURL(url);
 url=tmp;tmp='';
 document.documentElement.style.setProperty('--queue-wall',url?'url("'+url+'")':'none');
 note.textContent=file?'Оригинал · '+img.naturalWidth+' × '+img.naturalHeight:initial;
 q('#remove').hidden=q('select').hidden=!file;
 q('#pick').textContent=file?'Заменить':'＋ Свои обои';
 }catch{if(tmp)URL.revokeObjectURL(tmp);note.textContent='Не удалось загрузить обои. Выберите другой файл.'}
 finally{q('#pick').disabled=q('#remove').disabled=false}
 }
 q('#pick').onclick=()=>input.click();
 input.onchange=()=>{const f=input.files[0];input.value='';if(f)wallpaper(f,true)};
 q('#remove').onclick=()=>wallpaper(null,true);
 q('#reset').onclick=()=>{s={...defaults,theme:s.theme,fit:s.fit};paint()};
 q('.done').onclick=q('#close').onclick=()=>p.close();
 p.addEventListener('click',e=>{if(e.target===p&&!p.matches(':hover'))p.close()});
 p.addEventListener('keydown',e=>e.stopPropagation());
 const more=document.createElement('button');more.textContent='Стекло и обои';more.onclick=()=>compact(false);q('footer').prepend(more);
function compact(on){p.classList.toggle('quick',on);more.hidden=!on;q('strong').textContent=on?'Темы':'Оформление'}
document.addEventListener('luma-colors',()=>{compact(true);p.showModal()});
function toggle(){compact(false);p.open?p.close():p.showModal()}
 document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.code==='Comma'){e.preventDefault();toggle()}},true);
 document.addEventListener('luma-settings',()=>{compact(false);p.showModal();p.scrollTop=0});
 paint();
 q('#pick').disabled=true;
 store().then(f=>wallpaper(f,false)).catch(()=>{q('#pick').disabled=false;note.textContent='Хранилище обоев недоступно'});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
