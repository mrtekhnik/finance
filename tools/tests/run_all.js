// Все проверки перед публикацией: node tools/tests/run_all.js  (нужен playwright: npm i -g playwright)
// Данные в тестах выдуманные. Снимки экранов — во временной папке finance-tests.
const {spawnSync,execSync}=require('child_process'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../..'),rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const env=Object.assign({},process.env);if(!env.NODE_PATH)env.NODE_PATH=execSync('npm root -g').toString().trim();
let bad=0;const res=(n,ok,t)=>{if(!ok)bad++;console.log((ok?'ok   ':'FAIL ')+n+(t?' — '+t:''))};
try{for(const m of rd('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);res('синтаксис',true)}catch(e){res('синтаксис',false,e.message)}
const v=[(rd('index.html').match(/APP_VERSION = "([^"]+)"/)||[])[1],(rd('sw.js').match(/VERSION = "([^"]+)"/)||[])[1],JSON.parse(rd('version.json')).version,(rd('ROADMAP.md').match(/версия (\S+)/)||[])[1]];
res('версия одинакова везде',v.every(x=>x&&x===v[0]),v.join(' / '));
for(const f of ['memos.js','undo.js','nav.js','compare.js']){const r=spawnSync(process.execPath,[path.join(__dirname,f)],{env,encoding:'utf8',timeout:240000});res(f,r.status===0,r.status===0?'':(r.stdout+r.stderr).slice(-2500))}
console.log(bad?'\nЕСТЬ ОШИБКИ: '+bad:'\nВсё прошло');process.exit(bad?1:0);
