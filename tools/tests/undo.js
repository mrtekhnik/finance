// Отмена по шагам: каждое действие — один шаг, возврат в точности к прежним данным (и порядку), автосохранения шагом не становятся
const {chromium}=require('playwright'),path=require('path'),os=require('os'),fs=require('fs');
const F='file://'+path.resolve(process.argv[2]||path.join(__dirname,'../../index.html')),OUT=path.join(os.tmpdir(),'finance-tests');fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch(),errs=[];let n=0,bad=0;const ck=(t,g,e)=>{n++;if(JSON.stringify(g)!==JSON.stringify(e)){bad++;console.log('FAIL',t,JSON.stringify(g).slice(0,400),'ждали',JSON.stringify(e).slice(0,400))}};
const mk=async(w,fs_,t)=>{const c=await b.newContext({viewport:{width:w,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:2,timezoneId:'Europe/Kiev'});await c.clock.install({time:new Date('2027-01-01T12:00:00+02:00')});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/net::|Failed to load/.test(m.text()))errs.push(m.text())});p.on('dialog',d=>d.accept('Новое имя'));await p.route(/^https?:/,r=>r.abort());await p.goto(F);await p.clock.runFor(1000);
await p.evaluate(()=>{replaceDataFrom({accounts:[{id:'a1',bank:'Monobank',type:'Карта',currency:'UAH',amount:41000,name:'Чёрная'},{id:'a2',bank:'ПУМБ',type:'Депозит',currency:'UAH',amount:50000,name:'Вклад',rate:15.5,dateStart:'2026-10-01',dateEnd:'2027-04-02',capitalization:false,topUps:[]},{id:'a3',bank:'Наличные',type:'Наличные',currency:'USD',amount:700,name:''}],banks:["Monobank","ПУМБ","ПриватБанк","Наличные"],rates:{USD:{buy:44.5,sell:45},EUR:{buy:51,sell:51.8}},goals:[{id:'g1',name:'Отпуск',target:100000,currency:'UAH',current:0},{id:'g2',name:'Ноутбук',target:50000,currency:'UAH',current:0}],history:[{month:'2026-11',totalUAH:120000},{month:'2026-12',totalUAH:140000},{month:'2027-01',totalUAH:140000}],log:[],ops:[{id:'o1',type:'exp',amount:500,cat:'Продукты',date:'2026-12-03',comment:'x'},{id:'o2',type:'inc',amount:30000,cat:'Зарплата',date:'2026-12-05',comment:''}],recurring:[{id:'r1',type:'exp',amount:200,cat:'Связь',freq:'month',startDate:'2026-12-31',comment:'',active:true,auto:false,handled:{}}],opCats:{exp:['Продукты','Связь','Дом'],inc:['Зарплата']},budgets:{on:true,limits:{'Связь':300}},cashback:[{id:'c1',bank:'ПУМБ',name:'Кафе',pct:5,note:''}],cbCats:['Кафе','Такси'],cashbackMonth:'2026-12',memos:[{id:'m1',text:'Раз',startDate:'2027-01-01'},{id:'m2',text:'Каждый',startDate:'2026-12-31',freq:'month'}],settings:{}})});
await p.evaluate(([f,t])=>{DATA.settings.theme=t;applySettings();document.documentElement.style.setProperty('--fs',f);renderHome()},[fs_,t]);await p.clock.runFor(300);return p};
const p=await mk(393,1,'light');
const snap=()=>p.evaluate(()=>{const d=deepCopy(DATA);delete d.settings;return stableStr(d)});
const cnt=()=>p.evaluate(()=>undoStack.length);
const ev={preventDefault(){}};
const acts=[
['добавить счёт','openAddSheet();fBank.value="ПриватБанк";fType.value="Карта";fAmount.value=10;submitAccount(E)','Добавлен счёт'],
['изменить счёт','editAccount("a1");fAmount.value=42000;submitAccount(E)','Изменён счёт'],
['удалить счёт из середины','deleteAccount("a2",true)','Удалён счёт'],
['добавить операцию','showScreen("ops");opType="exp";opCat="Дом";opAmount.value=77;opDate.value="2027-01-01";submitOp()','Добавлена операция'],
['изменить операцию','opType="exp";editingOpId="o1";opCat="Дом";opAmount.value=501;opDate.value="2026-12-03";submitOp()','Изменена операция'],
['перевод','openTransferSheet();tFrom.value="a1";tTo.value="a2";tOut.value=100;try{tIn.value=100}catch(e){};await submitTransfer(E)','Перевод'],
['удалить операцию','deleteOp("o1")','Удалена операция: Продукты'],
['удалить цель','deleteGoal("g1")','Удалена цель: Отпуск'],
['добавить категорию','setCatTab("exp");newCatName.value="Спорт";addCategory()','Добавлена категория: Спорт'],
['убрать категорию с бюджетом','setCatTab("exp");removeCategory(1)','Удалена категория: Связь'],
['лимит бюджета','setBudgetLimit("Дом",900)','Изменены бюджеты'],
['добавить банк','newBankName.value="Новый";addBank()','Добавлен банк: Новый'],
['переставить банк','moveBank(0,1)','Порядок банков'],
['убрать банк','removeBankAt(2)','Удалён банк: ПриватБанк'],
['кешбек удалить','deleteCashback("c1")','Удалён кешбек: Кафе'],
['категория кешбека','newCbCat.value="Кино";addCbCat()','Добавлена категория: Кино'],
['переименовать категорию кешбека','renameCbCat(1)',null],
['месяц кешбека','setCbMonth("2026-10")','Месяц кешбека'],
['удалить месяц истории','deleteHistoryEntry("2026-12")','Удалён месяц'],
['изменить месяц истории','openHistEdit("2026-11");heMonth.value="2026-10";heAmount.value=5;saveHistEdit(E)','Изменён месяц'],
['курсы','renderRates();rateUSDBuy.value=40;rateUSDSell.value=41;saveRates()','Изменены курсы'],
['налог','depCalcTax.value=19;onDepCalcTaxChanged()','Изменены пороги'],
['внести регулярную','recEnter("r1","2026-12-31")',null],
['пропустить регулярную','recSkip("r1","2026-12-31")','Изменена регулярная'],
['удалить регулярную','openRecSheet("r1");deleteRec()','Удалена регулярная операция: Связь'],
['напоминание добавить','openMemo();memoText.value="Три";saveMemo(E)','Добавлено напоминание: Три'],
['напоминание готово','doneMemo("m1")','Сделано: Раз'],
['напоминание повтор','doneMemo("m2")','Сделано: Каждый'],
['напоминание удалить','openMemo("m1");deleteMemo()','Удалено напоминание: Раз'],
];
const run=async c=>{await p.evaluate(async c=>{const E={preventDefault(){}};const r=eval('(async()=>{'+c+'})()');if(r&&r.then)await r},c);await p.clock.runFor(700)};
const PL=/^(изменить счёт|удалить|убрать|перевод|кешбек удалить|пропустить|напоминание (готово|повтор|удалить))/;   // где плашка появляется сразу
const s0=await snap();
// по одному: шаг ровно один, возврат точный
for(const [t,c,l] of acts){await run(c);const s1=await snap();if(s1===s0){ck(t+': данные изменились',false,true);continue}ck(t+': один шаг',await cnt(),1);ck(t+': плашка',await p.locator('#toastUndoBtn').isVisible(),PL.test(t));const lb=await p.evaluate(()=>undoLabel(undoStack[0]));if(l)ck(t+': подпись',lb.startsWith(l),true),lb.startsWith(l)||console.log('   ',lb);await p.evaluate(()=>runUndo());await p.clock.runFor(300);const s2=await snap();ck(t+': возврат',s2===s0,true);if(s2!==s0){const i=[...s0].findIndex((c,i)=>c!==s2[i]);console.log('   ',s0.slice(i-60,i+120),'\n   ',s2.slice(i-60,i+120))}ck(t+': шагов нет',await cnt(),0);await p.evaluate(()=>{document.querySelectorAll('.overlay').forEach(o=>o.hidden=true);undoStack=[];renderUndoBtn()});await p.clock.runFor(900)}
// подряд и назад, каждое состояние
const seq=acts.filter(a=>!/повтор|удалить регулярную|пропустить|переименовать|напоминание удалить|налог/.test(a[0]));const st=[s0],done=[];for(const q of seq){const c0=await cnt();await run(q[1]);const x=await snap(),ch=x!==st[st.length-1];ck('цепочка, шаг: '+q[0],await cnt()-c0,ch?1:0);if(ch){st.push(x);done.push(q)}}
ck('цепочка длинная',done.length>=20,true);ck('счётчик в шапке',await p.locator('#undoBtn b').innerText(),String(done.length));
await p.screenshot({path:OUT+'/undo_many.png'});
for(let i=done.length-1;i>=0;i--){await p.evaluate(()=>runUndo());await p.clock.runFor(50);ck('назад: '+done[i][0],await snap()===st[i],true)}
// 30 шагов
for(let i=0;i<34;i++)await run(`setBudgetLimit("Дом",${100+i})`);ck('не больше 30',await cnt(),30);for(let i=0;i<30;i++)await p.evaluate(()=>runUndo());ck('самый старый',await p.evaluate(()=>DATA.budgets.limits['Дом']),103);
// первое нажатие показывает, второе отменяет
await p.evaluate(()=>document.querySelectorAll('.overlay').forEach(o=>o.hidden=true));await run('setBudgetLimit("Дом",500)');ck('без плашки',await p.locator('#toastUndoBtn').isHidden(),true);await p.locator('#undoBtn').tap();ck('показ',[await p.locator('#toastText').innerText(),await p.evaluate(()=>DATA.budgets.limits['Дом'])],['Изменены бюджеты',500]);await p.locator('#undoBtn').tap();ck('отмена вторым',await p.evaluate(()=>DATA.budgets.limits['Дом']),103);ck('кнопка скрыта',await p.locator('#undoBtn').isHidden(),true);
// сами — не шаги
await run('DATA.rates.USD.buy=33;saveAs(1)');ck('автокурс — не шаг',await cnt(),0);await run('setSetting("fontScale","normal")');ck('вид — не шаг',await cnt(),0);
// отмена не трогает автокурс
await run('deleteGoal("g2")');await run('DATA.rates.USD.buy=34;saveAs(1)');await p.evaluate(()=>runUndo());ck('автокурс цел, цель вернулась',await p.evaluate(()=>[DATA.rates.USD.buy,DATA.goals.map(g=>g.id)]),[34,['g1','g2']]);
await run('renderRates();rateUSDBuy.value=30;rateUSDSell.value=31;saveRates()');await run('DATA.rates.USD.buy=35;saveAs(1)');await p.evaluate(()=>runUndo());ck('свежий автокурс не затёрт',[await p.evaluate(()=>DATA.rates.USD.buy),await p.locator('#toastText').innerText()],[35,'Уже изменено, отменять нечего']);
// набор числа — один шаг
await run('depCalcTax.value=1;onDepCalcTaxChanged()');await run('depCalcTax.value=18;onDepCalcTaxChanged()');ck('набор налога — один шаг',await cnt(),1);await p.evaluate(()=>runUndo());
// синхронизация: только отправка — шаги целы, пришло новое — стёрты
await run('deleteGoal("g1")');await run('syncApplyData(syncBuildData(syncCurrentF(),DATA))');ck('отправка: шаг цел',await cnt(),1);await run('var F=syncCurrentF();F["op:zz"]={id:"zz",type:"exp",amount:1,cat:"Дом",date:"2027-01-01",comment:""};syncApplyData(syncBuildData(F,DATA))');ck('получено: шаги стёрты',await cnt(),0);
// восстановление из копии: отменяется целиком, старые шаги стёрты
await run('deleteOp("o2")');const before=await snap();await run('lsSet(PRE_IMPORT_KEY,JSON.stringify({ts:new Date().toISOString(),data:DATA}));replaceDataFrom({accounts:[],banks:["X"],rates:{USD:1,EUR:1}});toastWithUndo("Данные восстановлены","Отменить",function(){ rollbackImport(true); })');ck('после копии один шаг',await cnt(),1);await p.evaluate(()=>runUndo());await p.clock.runFor(300);ck('копия отменена',[await snap()===before,await cnt()],[true,0]);
// перезапуск
await run('deleteGoal("g2")');await p.reload();await p.clock.runFor(1000);ck('после перезапуска пусто',[await cnt(),await p.locator('#undoBtn').isHidden()],[0,true]);
for(const [k,w,f,t] of [['l',393,1,'light'],['d',393,1,'dark'],['b',360,1.3,'light']]){const q=await mk(w,f,t);await q.evaluate(()=>deleteGoal("g1"));await q.clock.runFor(200);await q.evaluate(()=>deleteOp("o1"));await q.clock.runFor(200);await q.evaluate(()=>setBudgetLimit("Дом",5));await q.clock.runFor(200);await q.locator('#undoBtn').tap();await q.clock.runFor(400);ck('ширина '+k,await q.evaluate(()=>{const r=toast.call?document.querySelector('.toast').getBoundingClientRect():0,h=topbarTitle.getBoundingClientRect(),u=undoBtn.getBoundingClientRect();return [document.documentElement.scrollWidth-innerWidth,r.right<=innerWidth,h.right<=u.left+1]}),[0,true,true]);ck('плашка не закрывает «+» '+k,await q.evaluate(()=>{const a=document.querySelector('.toast').getBoundingClientRect(),f=[...document.querySelectorAll('button')].find(x=>/fab/.test(x.className+x.id)&&x.offsetHeight);return f?a.bottom<=f.getBoundingClientRect().top:'нет кнопки'}),true);await q.waitForTimeout(300);await q.screenshot({path:`${OUT}/undo_${k}.png`});await q.locator('#toastUndoBtn').tap();await q.clock.runFor(400);await q.waitForTimeout(300);await q.screenshot({path:`${OUT}/undo_${k}2.png`})}
console.log('проверок',n,'bad',bad,'ERRS',errs.slice(0,5));await b.close();process.exit(bad||errs.length?1:0)})()
