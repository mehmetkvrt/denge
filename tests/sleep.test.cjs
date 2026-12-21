const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ctx = vm.createContext({location:{hash:''},window:{addEventListener(){}},document:{getElementById:()=>({addEventListener(){}})}});
vm.runInContext(fs.readFileSync('src/sleep.js','utf8'),ctx);
const parse = data => vm.runInContext('parseSleepImport('+JSON.stringify(JSON.stringify(data))+')',ctx);
test('Uyku aralıkları çakışınca iki kez sayılmaz',()=>{
  const result=parse({format:'rise-life-sleep-v1',samples:[
    {start:'2025-01-01T23:00:00Z',end:'2025-01-02T03:00:00Z'},
    {start:'2025-01-02T02:00:00Z',end:'2025-01-02T06:00:00Z'}
  ]});
  assert.equal(result.minutes,420);
});
test('Geçersiz tarih reddedilir',()=>{
  assert.throws(()=>parse({format:'rise-life-sleep-v1',samples:[{start:'x',end:'y'}]}));
});
test('Pano önceki uyanış gününü reddeder, gece yarısını aşan bugünkü uykuyu kabul eder',()=>{
  ctx.dayKey = d => {
    const date = new Date(d);
    return [date.getFullYear(), date.getMonth()+1, date.getDate()].join('-');
  };
  const now = new Date(2026, 11, 21, 9).getTime();
  const yesterday = {start:new Date(2026,11,20,0).getTime(),end:new Date(2026,11,20,8).getTime()};
  const today = {start:new Date(2026,11,20,23).getTime(),end:new Date(2026,11,21,7).getTime()};
  ctx.now = now;
  ctx.night = yesterday;
  assert.throws(()=>vm.runInContext('checkClipboardSleepDay(night, now)',ctx), /Panodaki uyku/);
  ctx.night = today;
  assert.doesNotThrow(()=>vm.runInContext('checkClipboardSleepDay(night, now)',ctx));
});

test('Pano önizlemesi geçersiz ve büyük metni reddeder',()=>{
  ctx.ready=true;
  ctx.blocked=false;
  for (const raw of ['', 'not json', 'x'.repeat(1000001)])
    assert.throws(()=>vm.runInContext('previewSleepPaste('+JSON.stringify(raw)+')',ctx));
});
test('Saat dilimsiz ve takvimde olmayan tarihler reddedilir',()=>{
  for (const start of ['2025-01-01T23:00:00','2025-02-30T23:00:00Z']) {
    assert.throws(()=>parse({format:'rise-life-sleep-v1',samples:[{start,end:'2025-03-01T06:00:00Z'}]}));
  }
});
test('Otomatik aktarım eksik ve tekrarlanan geceyi korur',()=>{
  ctx.dayKey = () => '2026-12-19';
  ctx.state = {sleepNights:{'2026-12-19':{start:100,end:500,minutes:6}}};
  const canUpdate = night => {
    ctx.night = night;
    return vm.runInContext('canUpdateSleepAutomatically(night)',ctx);
  };
  assert.equal(canUpdate({start:200,end:500,minutes:4}),false);
  assert.equal(canUpdate({start:100,end:500,minutes:6}),false);
  assert.equal(canUpdate({start:90,end:510,minutes:7}),true);
  assert.equal(canUpdate({start:90,end:510,minutes:5}),false);
  ctx.state = {sleepNights:{}};
  assert.equal(canUpdate({start:100,end:500,minutes:6}),true);
});
test('Yedekte otomatik uyku tercihi yalnız boolean kabul eder',()=>{
  const backup = vm.createContext({cents: value => Math.round(value * 100)});
  vm.runInContext(fs.readFileSync('src/backup.js','utf8'),backup);
  assert.doesNotThrow(()=>vm.runInContext('normalize({activities:[],logs:[],autoSleep:false})',backup));
  assert.throws(()=>vm.runInContext('normalize({activities:[],logs:[],autoSleep:"false"})',backup));
});
test('Haftalık özet yalnız son yedi günün kayıtlı gecelerini kullanır',()=>{
  const now = new Date(2026, 11, 19, 12).getTime();
  ctx.now = now;
  ctx.nights = {
    a:{end:now-3600000,minutes:480},
    b:{end:now-86400000,minutes:420},
    old:{end:now-8*86400000,minutes:600},
    future:{end:now+86400000,minutes:500}
  };
  const result = vm.runInContext('sleepWeek(nights, now)',ctx);
  assert.equal(result.rows.length,2);
  assert.equal(result.average,450);
});
