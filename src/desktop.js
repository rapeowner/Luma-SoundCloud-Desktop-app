// Native SoundCloud navigation and player stay in charge of all account and audio state.
(() => {
  if (window.top !== window || !["soundcloud.com","www.soundcloud.com"].includes(location.hostname)) return;
  const svg = (path, size=18) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg","svg");
    for(const [key,val] of Object.entries({width:size,height:size,viewBox:"0 0 24 24", fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round"}))node.setAttribute(key,val);
    const line=document.createElementNS(node.namespaceURI,"path");
    line.setAttribute("d",path);
    node.append(line);
    return node;
  };
  const labels = new Map([
    ["Home","Главная"],["Feed","Лента"],["Library","Библиотека"],["Sign in","Войти"],["Create account","Регистрация"],["Upload","Загрузить"],
    ["Discover Tracks and Playlists","Музыка и плейлисты"],["Artists to watch out for","Артисты на слуху"],
    ["Curated by SoundCloud","Выбор SoundCloud"],["Filter results","Фильтры"],["Any time","За всё время"],["Any length","Любая длина"],["Filter by tag","По тегам"],["New!","Новинка"],["Charts","Чарты"],["Playlists","Плейлисты"],["Albums","Альбомы"],["Artists","Артисты"],["Tracks","Треки"],["People","Люди"],["Everything","Всё"],
    ["New & hot","Новинки"],["Recently played","Недавно слушали"],["Listening history","История"],["Likes","Понравилось"],
    ["More of what you like","На основе ваших лайков"],["Made for you","Для вас"],["Following","Подписки"],["Your Library","Библиотека"]
  ]);

const pairs='Profile|Профиль;Stations|Станции;Who to follow|Рекомендации;Try Artist Pro|Попробовать Artist Pro;Benefits|Бонусы;Insights|Статистика;Distribute|Дистрибуция;About us|О нас;Legal|Правовая информация;Copyright|Авторские права;Mobile apps|Мобильные приложения;Artist Membership|Для артистов;Newsroom|Новости;Jobs|Вакансии;Developers|Разработчикам;SoundCloud Store|Магазин SoundCloud;Support|Поддержка;Keyboard shortcuts|Горячие клавиши;Subscription|Подписка;Settings|Настройки;Sign out|Выйти;Notifications|Уведомления;View all notifications|Все уведомления;Messages|Сообщения;View all messages|Все сообщения;Back|Назад;Forward|Вперёд;Quick access|Быстрый доступ;Minimize|Свернуть;Maximize or restore|Развернуть или восстановить;Close|Закрыть;Next up|Очередь;Clear|Очистить;Autoplay station|Автовоспроизведение;Hear related tracks based on what’s playing now.|Похожие треки после окончания очереди;Luma themes|Темы Luma;Appearance and Discord|Оформление и Discord;Luma appearance|Оформление Luma;Appearance|Оформление;Themes|Темы;Glass and wallpaper|Стекло и обои;Wallpaper · JPG, PNG, WebP or AVIF|Обои · JPG, PNG, WebP или AVIF;＋ Wallpaper|＋ Свои обои;Wallpaper size|Размер обоев;Fill|Заполнить;Fit|Целиком;Remove wallpaper|Убрать обои;Replace|Заменить;Reset glass|Сбросить стекло;Done|Готово;Opacity|Плотность;Blur|Размытие;Highlights|Блики;Corners|Скругление;Dimming|Затемнение;Lilac|Лиловый;Lagoon|Лагуна;Sunset|Закат;Pine|Хвоя;Midnight|Полночь;Graphite|Графит;Discord activity|Активность в Discord;Show music on Discord|Показывать музыку в Discord;Track, artist, artwork and time|Трек, исполнитель, обложка и время;Off|Выключено;Waiting for playback|Ожидание воспроизведения;Sent without artwork|Discord принял трек без обложки;Open Discord on your computer|Открой Discord на компьютере;Retrying status update…|Не удалось обновить статус. Повторяем…;Connecting to Discord…|Подключаемся к Discord…;Language|Язык;Wallpaper storage unavailable|Хранилище обоев недоступно;Could not save settings|Не удалось сохранить настройки;Could not load wallpaper. Choose another file.|Не удалось загрузить обои. Выберите другой файл.';
for(const pair of pairs.split(';'))labels.set(...pair.split('|'));
const reverse=new Map([...labels].reverse().map(([a,b])=>[b,a]));
const key='luma.language';
let en=localStorage.getItem(key)==='en';
function text(v){
 const t=v.trim(), val=(en?reverse:labels).get(t);
 if(val)return v.replace(t,val);
 for(const [a,b] of [['Original · ','Оригинал · '],['Sent to Discord · ','Discord принял трек · '],['Search results for ','Результаты поиска ']])if(v.startsWith(en?b:a))return (en?a:b)+v.slice((en?b:a).length);
 return v;
}
function translate(el){
 for(const n of el.childNodes)if(n.nodeType===3&&text(n.data)!==n.data)n.data=text(n.data);
 for(const name of ['title','aria-label']){
 const v=el.getAttribute(name);if(v&&text(v)!==v)el.setAttribute(name,text(v))}
}
const ui='.dropdownContent__header,.dropdownContent__header *,.dropdownContent__footerLink,.dropdownContent__footerLink *,#luma-panel,#luma-panel :is(button,b,strong,label,small,option,select,input),#luma-bar button,.luma-history button,.luma-shortcuts :is(h3,a),.luma-settings,.luma-colors,.headerMenu__link,.headerMenu__link span,.queue__title,.queue__clear,.queueFallback__heading,.queueFallback__subheading,.queue h3,.queue h4,.searchTitle__textContent,.lu-queue-key';
function localize(){
 document.querySelectorAll(ui).forEach(translate);
 document.querySelectorAll('.lu-language button').forEach(b=>b.setAttribute('aria-pressed',String(b.lang===(en?'en':'ru'))));
}
function change(lang){
 en=lang==='en';document.documentElement.dataset.lumaLanguage=en?'en':'ru';
 decorate();localize();window.dispatchEvent(new Event('luma-language'));
}
  function decorate() {
    const logo=document.querySelector(".header__left");
    if(logo&&!logo.querySelector(".luma-history")){
      const nav=document.createElement("div");
      nav.className="luma-history";
      for(const [path,name,delta] of [["M15 5l-7 7 7 7","Назад",-1],["M9 5l7 7-7 7","Вперёд",1]]){
        const b=document.createElement("button");b.type="button";b.title=name;b.setAttribute("aria-label",name);
        b.append(svg(path));b.addEventListener("click",()=>history.go(delta));nav.append(b);
      }
      logo.prepend(nav);document.dispatchEvent(new Event("luma-nav"));
    }
    const input=document.querySelector(".headerSearch__input");
    if(input)input.placeholder=en?"Search SoundCloud":"Поиск по SoundCloud";
    document.querySelectorAll(".header__navMenuItem, .header__navMenuItem a, .header__loginMenu .sc-button-label, .uploadButton__title, .modularHomeHeading__title,.mixedSelectionModule__titleText, .searchOptions__filter,.searchOptions__navigation a,.searchOptions__filterCategory-text,.searchOptions__filtersTitle,.playableTile__releaseData,.filterList__itemLink, .collectionTitle").forEach(translate);
    const heading=document.querySelector(".searchTitle__textContent");
    if(!en && heading && heading.childElementCount===0&&heading.textContent.startsWith("Search results for "))heading.textContent=heading.textContent.replace("Search results for ","Результаты поиска ");
    const side=document.querySelector(".streamSidebar");
    if(side && !side.querySelector(".luma-shortcuts") && side.querySelector(".mobileApps") && !side.querySelector(".sidebarModule:not(.mobileApps)")){
      const section=document.createElement("nav");section.className="luma-shortcuts";
      const title=document.createElement("h3");title.textContent="Быстрый доступ";section.append(title);
      for(const [name,url,path] of [
        ["Понравилось","/you/likes","M12 21 3.5 12.5C-2 6 6 0 12 6.5 18 0 26 6 20.5 12.5Z"],
        ["Плейлисты","/you/sets","M3 5h14M3 10h10M3 15h7M18 7v11a3 3 0 1 1-3-3h3M18 7l4 2"],
        ["История","/you/history","M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l3 2"]
      ]){
        const a=document.createElement("a");a.href=url;a.append(svg(path,19),document.createTextNode(name));section.append(a);
      }
      side.prepend(section);
    }
  }
  function start(){
    change(en?'en':'ru');
    document.addEventListener('click',e=>{
      const b=e.target.closest?.('.lu-language button');if(!b)return;
      localStorage.setItem(key,b.lang);change(b.lang);
    });
    window.addEventListener('storage',e=>{if(e.key===key)change(e.newValue)});
    new MutationObserver(rs=>{
      if(rs.some(r=>r.target.closest?.('#luma-panel,.dropdownMenu,.headerMenu,.queue__header,.queueFallback')||[...r.addedNodes].some(n=>n.nodeType===1&&n.matches('.dropdownMenu,.headerMenu,#luma-panel,.luma-settings,.luma-history,.luma-shortcuts,#luma-bar,.queue'))))localize();
    }).observe(document.body,{subtree:true,childList:true});
    let pending=false;
    const obs=new MutationObserver(records=>{
      if(pending||!records.some(r=>Array.from(r.addedNodes).some(el=>el.nodeType===1&&el.matches?.(".header__inner,.header__left,.mixedModularHome__item,.mixedSelectionModule,.l-content,.l-main,.l-sidebar-right,.streamSidebar,.mobileApps,.header,.header__loginMenu,.l-container,.l-fluid-fixed,.modularHomeHeading__title,.header__navMenu,.header__navMenuItem,.l-heading,.l-tabs,.header__middle,.searchOptions,.lazyLoadingList__list,.playControls__wrapper"))))return;
      pending=true;requestAnimationFrame(()=>{pending=false;decorate();});
    });
    obs.observe(document.body,{subtree:true,childList:true});
    window.addEventListener("load",decorate,{once:true});
    setTimeout(decorate,1600);
    setTimeout(decorate,4400);
  }
  document.readyState==="loading"?document.addEventListener("DOMContentLoaded",start,{once:true}):start();
  addEventListener("keydown",ev=>{
    if(ev.ctrlKey && ev.key.toLowerCase()==="k"){
      const search=document.querySelector(".headerSearch__input");
      if(search){ev.preventDefault();search.focus();search.select();}
    }
  },true);
})();

