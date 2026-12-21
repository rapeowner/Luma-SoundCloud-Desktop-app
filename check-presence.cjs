// Run with node check-presence.cjs. No network or Discord account needed.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
let time="0:02",duration="1:04:52";
const src=fs.readFileSync(__dirname+"/src/presence.js","utf8");
const ctx={document:{querySelector:selector=>({innerText:selector.endsWith("Passed")?time:duration})}};
vm.runInNewContext(src.slice(src.indexOf("  function seconds"),src.indexOf("  function readTrack")),ctx);
assert.equal(ctx.seconds("Duration: 1 hour 4 minutes 52 seconds\n1:04:52"),3892);
assert.equal(ctx.seconds("3:05"),185);
assert.equal(ctx.seconds("0:00"),0);
assert.equal(ctx.seconds("live"),null);
const now=1800000000000;
const clock=(k,t)=>Array.from(ctx.timeline(k,now+t));
assert.deepEqual(clock("A",0),[now-2000,now+3890000]);
time="0:03";
assert.deepEqual(clock("A",1100),[now-2000,now+3890000]);
time="1:00:00";
assert.deepEqual(clock("A",1500),[now+1500-3600000,now+1500+292000]);
time="0:00";duration="3:20";
assert.deepEqual(clock("B",2500),[now+2500,now+202500]);
duration="";assert.deepEqual(clock("B",3000),[0,0]);
ctx.URL=URL;
assert.equal(ctx.coverURL("https://i1.sndcdn.com/artworks-foo-t50x50.jpg?sig=example"),"https://i1.sndcdn.com/artworks-foo-t500x500.jpg");
for(const url of ["https://example.com/artworks-foo.jpg","http://i1.sndcdn.com/artworks-foo.jpg","data:bad","https://i1.sndcdn.com/other.jpg"])assert.equal(ctx.coverURL(url),"");
console.log("Passed clocks, seeks, track changes, missing durations, artwork selection and URL checks.");

let playing=false;
const badge={querySelector:s=>s.includes('titleLink')?{pathname:'/a/b',title:'Track',querySelector:()=>null}:s.includes('lightLink')?{innerText:'Artist'}:null,matches:()=>false};
ctx.navigator={};ctx.document.documentElement={dataset:{lumaLanguage:'ru'}};
ctx.document.querySelector=s=>s==='.playbackSoundBadge'?badge:s==='.playControls__play'?{matches:k=>k.startsWith('.playing')&&playing,getAttribute:()=>''}:{innerText:s.endsWith('Passed')?time:duration};
vm.runInNewContext(src.slice(src.indexOf('  function clean'),src.indexOf('  function seconds'))+src.slice(src.indexOf('  function readTrack'),src.indexOf('  function start()')),ctx);
time='0:45';duration='2:30';
assert.equal(ctx.readTrack(),'');
playing=true;assert.ok(JSON.parse(ctx.readTrack())[3]);
playing=false;assert.deepEqual(JSON.parse(ctx.readTrack()),['Track','Artist','',0,0,{path:'/a/b',english:false,paused:true,at:'0:45 / 2:30'}]);
ctx.document.documentElement.dataset.lumaLanguage='en';assert.equal(JSON.parse(ctx.readTrack())[5].english,true);
playing=true;assert.ok(JSON.parse(ctx.readTrack())[4]>Date.now());

