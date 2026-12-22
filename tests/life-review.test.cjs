const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ctx = vm.createContext({});
ctx.dayKey = d => new Date(d).toISOString().slice(0,10);
ctx.isSmoking = a => a.name === 'Sigara';
vm.runInContext(fs.readFileSync('src/life-review.js','utf8'),ctx);
const run = s => vm.runInContext(s,ctx);
test('Planlı dinlenme seriyi korur, işaretin kaldırılması yedekte kazanır', () => {
  assert.equal(run("restBetween({'book_2026-12-20':10},'book','2026-12-19','2026-12-21')"),true);
  assert.equal(run("restBetween({},'book','2026-12-19','2026-12-21')"),false);
  assert.equal(run("mergeRestDays({'book_2026-12-20':10},{'book_2026-12-20':-20})['book_2026-12-20']"),-20);
});
test('Eksik uyku günleri sıfır sayılmaz, dönem sınırları ayrıdır', () => {
  const r = run(`weeklyLifeReview([], {'2026-12-21':{minutes:480},'2026-12-14':{minutes:360}}, [], {}, Date.parse('2026-12-21T12:00:00Z'))`);
  assert.equal(r.current.sleepAverage,480);
  assert.equal(r.previous.sleepAverage,360);
  assert.equal(r.current.sleepDays,1);
});
test('Günlük hedefte dinlenme günü çıkarılır, haftalık hedef korunur', () => {
  const r = run(`reviewPeriod([],{},[{id:'a',name:'A',category:'good',target:10,targetPeriod:'day',type:'minute'},{id:'b',name:'B',category:'good',target:30,targetPeriod:'week',type:'minute'}],{'a_2026-12-20':10},'2026-12-21')`);
  assert.equal(r.goals[0].target,60);
  assert.equal(r.goals[1].target,30);
});
test('Fiyat senaryosu geçmiş tutarları değiştirmez ve sigarayı dışlar', () => {
  const r = run(`priceScenario([{activityId:'a',quantity:10,timestamp:10,amount:20}], [{id:'a',name:'A',category:'good',price:2},{id:'s',name:'Sigara',category:'bad',price:0}], [{id:'a',to:2.1},{id:'s',to:1}], 0)`);
  assert.equal(r.length,1);
  assert.ok(Math.abs(r[0].delta-1)<1e-8);
});
test('Uyku gözlemi yetersiz veriyle üretilmez', () => {
  assert.equal(run("sleepActivityObservation([],{'2026-12-21':{minutes:400}},'2026-12-21')"),null);
});
