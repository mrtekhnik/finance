// Свои напоминания: даты, повторы, «Готово»/«Вернуть», бот, синхронизация, копия, вид
const {chromium}=require('playwright');const path=require('path'),os=require('os'),fs=require('fs');
const F=path.resolve(process.argv[2]||path.join(__dirname,'../../index.html')),OUT=path.join(os.tmpdir(),'finance-tests');fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();const errs=[];let bad=0,n=0;const ck=(t,g,e)=>{n++;const ok=JSON.stringify(g)===JSON.stringify(e);if(!ok){bad++;console.log('FAIL',t,JSON.stringify(g)+' ждали '+JSON.stringify(e))}};
const mk=async(w,fs,t)=>{const c=await b.newContext({viewport:{width:w,height:850},isMobile:true,hasTouch:true,deviceScaleFactor:2,timezoneId:'Europe/Kiev'});await c.clock.install({time:new Date('2026-12-28T12:00:00+02:00')});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.route(/^https?:/,r=>r.abort());await p.goto('file://'+F);await p.clock.runFor(1000);await p.evaluate(([fs,t])=>{DATA.settings.theme=t;applySettings();document.documentElement.style.setProperty('--fs',fs);renderHome();showScreen('home')},[fs,t]);return p};
const p=await mk(393,1,'light');
const add=async(o)=>{await p.evaluate(o=>{openMemo(o.id);for(const k in o)if(k!=='id'){const e=document.getElementById(k);e.type==='checkbox'?e.checked=o[k]:e.value=o[k]}},o);await p.locator('#memoOverlay button[type=submit]').click();await p.clock.runFor(100)};
await add({memoText:'Продлить карту',memoDate:'2026-12-30',memoBefore:'3'});await add({memoText:'Проверить тарифы',memoDate:'2026-12-31',memoFreq:'month',memoTime:'10:30'});await add({memoText:'Личное',memoDate:'2026-12-20',memoFreq:'week',memoTg:false});
const st=()=>p.evaluate(()=>memoSorted().map(e=>e.x.text+' '+e.d));
ck('порядок',await st(),['Личное 2026-12-20','Продлить карту 2026-12-30','Проверить тарифы 2026-12-31']);
ck('главная',await p.evaluate(()=>[...document.querySelectorAll('#memoHome .reminder-text')].map(e=>e.innerText.replace('\n',' | '))),['Личное | 20.12.2026 · просрочено','Продлить карту | 30.12.2026']);
const bot=()=>p.evaluate(()=>remBuild().filter(x=>x.id.includes('memo')).map(x=>[x.text,x.due,x.remindFrom,x.time||'',x.kind,/^finance:memo:[^:]+:\d{4}-\d\d-\d\d$/.test(x.id)].join(' ')).sort());
ck('бот',await bot(),['Проверить тарифы 2026-12-31 2026-12-31 10:30 task true','Проверить тарифы 2027-01-31 2027-01-31 10:30 task true','Продлить карту 2026-12-30 2026-12-27  task true']);
await p.locator('#memoHome button').first().tap();ck('готово неделя',(await st()).includes('Личное 2027-01-03'),true);await p.evaluate(()=>runUndo());ck('вернуть',(await st())[0],'Личное 2026-12-20');
const id=n=>p.evaluate(n=>DATA.memos.find(x=>x.text===n).id,n);
const tid=await id('Проверить тарифы');await p.evaluate(i=>doneMemo(i),tid);await p.evaluate(i=>doneMemo(i),tid);ck('31→28',(await st()).find(x=>/тариф/.test(x)),'Проверить тарифы 2027-02-28');
await add({id:tid,memoText:'Проверить тарифы банка'});await p.evaluate(i=>doneMemo(i),tid);ck('31 сохранилось',(await st()).find(x=>/тариф/.test(x)),'Проверить тарифы банка 2027-03-31');
await add({id:tid,memoDate:'2027-01-05'});ck('новая дата',(await st()).find(x=>/тариф/.test(x)),'Проверить тарифы банка 2027-01-05');
const k=await id('Продлить карту');await p.evaluate(i=>doneMemo(i),k);ck('разовое ушло',[(await st()).length,(await bot()).some(x=>/карту/.test(x))],[2,false]);await p.evaluate(()=>runUndo());ck('вернулось',(await st()).length,3);
await p.evaluate(i=>{openMemo(i);deleteMemo()},k);ck('удалено',(await st()).length,2);await p.evaluate(()=>runUndo());ck('возвращено',(await st()).length,3);
ck('синхр. туда-обратно',await p.evaluate(()=>{const a=stableStr(DATA.memos);syncApplyData(syncBuildData(syncCurrentF(),DATA));return a===stableStr(DATA.memos)}),true);
ck('слияние',await p.evaluate(()=>{const L=syncCollect(),R=deepCopy(L);R['memo:zz']={d:{id:'zz',text:'С ПК',startDate:'2027-02-02'},m:1,fp:'x'};const P=syncParseRemote({items:R}).items;return syncMerge(L,P,{},{},{},[]).down}),['memo:zz']);
ck('удаление с другого устройства',await p.evaluate(()=>{const L=syncCollect(),R=deepCopy(L),k=Object.keys(L).find(x=>x.startsWith('memo:'));const B=deepCopy(L);delete R[k];const pg={};pg[k]=Date.now();return syncMerge(L,R,B,pg,{},[]).delLocal[0]===k}),true);
ck('копия',await p.evaluate(()=>{const c=JSON.parse(JSON.stringify(DATA));replaceDataFrom(c);const n=DATA.memos.length;delete c.memos;replaceDataFrom(c);return [n,DATA.memos.length]}),[3,0]);
ck('мусор',await p.evaluate(()=>normalizeMemos([null,{id:'a'},{id:'b',text:' x ',startDate:'2026-01-01',time:'25:00',freq:'?',before:5}]).map(x=>[x.id,x.text,x.time,x.freq,x.before,x.tg])),[['b','x','','once',0,true]]);
ck('HTML',await p.evaluate(()=>{DATA.memos=normalizeMemos([{id:'h',text:'<img src=x onerror=alert(1)>',startDate:'2026-12-28'}]);renderMemos();return document.querySelectorAll('#memoList img,#memoHome img').length}),0);
await p.evaluate(()=>{DATA.memos=normalizeMemos([1,2,3,4,5].map(i=>({id:'m'+i,text:'Н'+i,startDate:'2026-12-28'})));saveData();renderHome()});ck('ещё',await p.evaluate(()=>memoHome.lastChild.innerText.replace(/\s+/g,' ').trim()),'🔔 Ещё напоминаний: 2');
await p.evaluate(()=>openMemosCard());await p.clock.runFor(300);ck('переход к списку',await p.locator('#memoList').isVisible(),true);
await p.reload();await p.clock.runFor(1000);ck('перезапуск',await p.evaluate(()=>DATA.memos.length),5);
await p.evaluate(()=>openMemo('m1'));await p.clock.runFor(600);await p.keyboard.press('Escape');await p.clock.runFor(600);ck('Esc',await p.evaluate(()=>memoOverlay.hidden),true);
for(const [n,w,fs,t] of [['l',393,1,'light'],['b',360,1.3,'light'],['d',393,1,'dark']]){const q=await mk(w,fs,t);
await q.evaluate(()=>{DATA.accounts=[{id:'a1',bank:'A',type:'Карта',currency:'UAH',amount:41000,name:''}];DATA.memos=normalizeMemos([{id:'1',text:'Продлить карту в отделении',startDate:'2026-12-30',before:3},{id:'2',text:'Проверить тарифы банков',startDate:'2026-12-28',time:'19:00',freq:'month'},{id:'3',text:'Декларация',startDate:'2027-04-15',freq:'year',before:14,tg:false}]);uiPrefs.svcOpen.memos=true;renderHome();showScreen('home');updateSvcSummaries()});await q.clock.runFor(300);
await q.screenshot({path:`${OUT}/m_${n}_home.png`,clip:{x:0,y:0,width:w,height:430}});await q.evaluate(()=>{showScreen('rates');applySvc()});await q.clock.runFor(300);await q.locator('[data-svc=memos]').screenshot({path:`${OUT}/m_${n}_card.png`});
await q.evaluate(()=>openMemo('2'));await q.clock.runFor(400);await q.locator('#memoOverlay .sheet-panel').screenshot({path:`${OUT}/m_${n}_form.png`});
ck('ширина '+n,await q.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('#memoOverlay *')].filter(e=>e.getBoundingClientRect().right>innerWidth).length]),[0,0]);}
console.log('проверок',n,'bad',bad,'ERRS',errs);await b.close();process.exit(bad||errs.length?1:0)})()
