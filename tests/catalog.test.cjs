const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function setup() {
  const ctx = vm.createContext({ structuredClone, VERSION:'test' });
  const run = (s) => vm.runInContext(s, ctx);
  for (const file of ['src/catalog.js','src/backup.js','src/economy.js','app.js']) {
    let code = fs.readFileSync(file,'utf8');
    if (file === 'app.js') code = code.slice(0,code.indexOf('function toast'));
    run(code);
  }
  return run;
}
test('Kod kataloğu iyi alışkanlıkları ve ücretsiz sigarayı içerir', () => {
  const run = setup();
  assert.ok(run("starterActivities.filter(a=>a.category==='good').length >= 15"));
  assert.equal(run("state.activities.find(isSmoking).price"),0);
  assert.equal(run("state.activities.filter(a=>a.category==='bad' && !isSmoking(a)).length"),0);
});
test('Eski kötü alışkanlıklar arşivlenir ve geçmiş tutarlar korunur', () => {
  const run = setup();
  run(`state.activities = [
    {id:'old',name:'Sigara içmek',category:'bad',type:'count',price:5},
    {id:'other',name:'Cips',category:'bad',type:'once',price:30}
  ]; state.logs = [{id:'log',activityId:'old',category:'bad',type:'count',quantity:2,amount:10,timestamp:Date.now()}]; reindex();`);
  assert.equal(run('balanceNow()'),-10);
  assert.equal(run('applyCatalog(state)'),true);
  assert.equal(run("state.activities.find(a=>a.id==='other').archived"),true);
  assert.equal(run("state.activities.find(isSmoking).price"),0);
  assert.equal(run('applyCatalog(state)'),false);
  run(`const smoke = state.activities.find(isSmoking);
    state.logs.push({id:'pack',activityId:smoke.id,category:'bad',type:'count',quantity:20,amount:0,timestamp:Date.now()}); reindex();`);
  assert.equal(run('balanceNow()'),-10);
  assert.equal(run('state.logs.filter(l=>l.activityId===smoke.id).reduce((n,l)=>n+l.quantity,0)'),22);
  assert.equal(run('validateBackup(structuredClone(state)).activities.find(isSmoking).price'),0);
});

test('custom good habits survive catalog migration', () => {
  const run = setup();
  run(`state.activities = [
    {id:'active',name:'Custom active',category:'good',type:'once',price:7},
    {id:'auto',name:'Custom auto',category:'good',type:'once',price:8,archived:true,catalogArchived:true},
    {id:'manual',name:'Custom manual',category:'good',type:'once',price:9,archived:true}
  ]; state.logs = [{id:'log',activityId:'auto',category:'good',type:'once',quantity:1,amount:8,timestamp:Date.now()}]; reindex();`);
  assert.equal(run('applyCatalog(state)'),true);
  assert.equal(run("!!state.activities.find(a=>a.id==='active').archived"),false);
  assert.equal(run("!!state.activities.find(a=>a.id==='auto').archived"),false);
  assert.equal(run("!!state.activities.find(a=>a.id==='auto').catalogArchived"),false);
  assert.equal(run("!!state.activities.find(a=>a.id==='manual').archived"),true);
  assert.equal(run("state.logs.find(l=>l.id==='log').amount"),8);
  assert.equal(run('applyCatalog(state)'),false);
});
