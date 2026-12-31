// «Назад» отдельно и в лаунчере: сначала закрывается окно, потом вкладка; pushState во время «Назад» не вызывается
const {chromium}=require('playwright'),path=require('path'),os=require('os'),fs=require('fs');
const F='file://'+path.resolve(process.argv[2]||path.join(__dirname,'../../index.html')),D=path.join(os.tmpdir(),'finance-tests');fs.mkdirSync(D,{recursive:true});let bad=0;
(async()=>{const b=await chromium.launch();for(const fr of [0,1])for(const [o,f] of [['recOverlay','openRecSheet()'],['memoOverlay','openMemo()']]){
const p=await (await b.newContext({viewport:{width:393,height:850}})).newPage();await p.route(/^https?:/,r=>r.abort());
let t=p;if(fr){fs.writeFileSync(D+'/l.html','<iframe id=f src="'+F+'" style="width:390px;height:800px"></iframe>');await p.goto('file://'+D+'/l.html');await p.waitForTimeout(1500);t=p.frames()[1]}else{await p.goto(F);await p.waitForTimeout(1500)}
await t.evaluate(()=>{window.__b=0;let i=0;const ps=history.pushState;history.pushState=function(){if(i)__b++;return ps.apply(this,arguments)};addEventListener('popstate',()=>{i=1;setTimeout(()=>i=0,0)},true)});
await t.locator('#tabs button, .tabbar button, nav button').nth(3).click();await p.waitForTimeout(500);
if(o==='memoOverlay'){await t.evaluate(()=>{uiPrefs.svcOpen.memos=true;applySvc()});await t.locator('[data-svc=memos] .btn',{hasText:'Добавить'}).click()}else await t.evaluate(f);
await p.waitForTimeout(700);const s1=await t.evaluate(o=>document.getElementById(o).hidden,o);await p.goBack({timeout:2000}).catch(()=>{});await p.waitForTimeout(700);
const s2=await t.evaluate(o=>[document.getElementById(o).hidden,[...document.querySelectorAll('.screen')].find(x=>!x.hidden&&x.offsetHeight)?.id,__b],o);await p.goBack({timeout:2000}).catch(()=>{});await p.waitForTimeout(700);
const s3=await t.evaluate(()=>[...document.querySelectorAll('.screen')].find(x=>!x.hidden&&x.offsetHeight)?.id).catch(()=>'ушли');
const ok=!s1&&s2[0]===true&&s2[1]==='screen-rates'&&s2[2]===0&&s3==='screen-home';if(!ok)bad++;console.log(ok?'ok  ':'FAIL',fr?'в лаунчере':'отдельно',o,s1,s2,s3)}await b.close();process.exit(bad?1:0)})()
