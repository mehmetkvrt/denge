const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function setup() {
  const ctx = vm.createContext({
    structuredClone,
    VERSION: 'test',
    save() {},
    render() {},
    toast() {},
    showTargetPrompt() {},
    showPriceReview() {},
  });
  const run = (s) => vm.runInContext(s, ctx);
  run(`const starterActivities = [
    {id:'book',name:'Kitap okumak',category:'good',type:'minute',price:2,target:150,targetPeriod:'week'},
    {id:'bad',name:'Test gideri',category:'bad',type:'count',price:10},
    {id:'journal',name:'Günlük tutmak',category:'good',type:'once',price:25},
    {id:'game',name:'Oyun oynamak',category:'store',type:'minute',price:5}
  ]`);
  for (const file of ['src/backup.js', 'src/life-review.js', 'src/economy.js', 'app.js']) {
    let code = fs.readFileSync(file, 'utf8');
    if (file === 'app.js') code = code.slice(0, code.indexOf('function toast'));
    run(code);
  }
  run(`const now=Date.now(),book=state.activities[0],game=state.activities[3],journal=state.activities[2]
 function log(a,q=1,id=uid()){return {activityId:a.id,name:a.name,type:a.type,quantity:q,category:a.category,timestamp:now,unitPrice:a.price,amount:a.price*q,id}}
 function add(...entries){state.logs.push(...entries);reindex()}
 reindex()`);
  return run;
}
test('Fiyat sınırı her kuruşta korunur', () => {
  const run = setup();
  assert.equal(run('boundedPrice(.09,.06)'), 0.09);
  assert.ok(
    run(
      `Array.from({length:10000},(_,i)=>i+1).every(n=>[-.08,.08,.06].every(d=>Math.abs(cents(boundedPrice(n/100,d))-n)*100<=8*n))`,
    ),
  );
});
test('İnceleme sıralamadan bağımsız ve haftada bir', () => {
  function trial(reverse) {
    const run = setup();
    run(`const other={...structuredClone(book),id:'b',price:1.51};book.price=1
 state.activities=[book,other];if(${reverse})state.activities.reverse()
 for(const a of state.activities){a.createdAt=now-9*86400000;add(log(a),log(a))}
 reviewPrices()`);
    assert.equal(run('reviewPrices().length'), 0);
    return run('book.price+"|"+other.price');
  }
  assert.equal(trial(true), trial(false));
});
test('Günlük görev tekrar edemez, tekrar seçeneği ayrı', () => {
  const run = setup();
  run('add(log(journal))');
  assert.ok(run('allowed(journal,1)'));
  assert.equal(run('journal.repeatable=true;allowed(journal,1)'), '');
});
test('Borç seçenekleri, birikim ve bekleme süresi', () => {
  const run = setup();
  run('state.debtMode="strict";state.reserve=5;add(log(journal))');
  assert.ok(run('allowed(game,5)'));
  assert.equal(run('allowed(game,4)'), '');
  assert.equal(run('state.debtMode="limited";state.debtLimit=5;allowed(game,5)'), '');
  assert.ok(run('game.cooldown=1;add(log(game));allowed(game,1)'));
});
test('Metin tutarlar normalleşir, geçersiz tarih ve kimlik reddedilir', () => {
  const run = setup();
  run(
    "add({...log(book),amount:'10'},{...log(book),amount:'10'});state=validateBackup(state);reindex()",
  );
  assert.equal(run('economySnapshot().income'), 20);
  assert.throws(() => run('validateBackup({...state,logs:[{...log(book),timestamp:1e16}]})'));
  assert.throws(() => run("validateBackup({...state,logs:[log(book,1,'same'),log(book,1,'same')]})"));
});
test('Hareket güncelleme ve silme eski yedekle geri dönmez', () => {
  const run = setup();
  run(
    "add(log(book,1,'id'));const old=validateBackup(structuredClone(state));mergeBackup({...old,logs:[{...old.logs[0],updatedAt:now+1,amount:5}]})",
  );
  assert.equal(run('state.logs[0].amount'), 5);
  assert.equal(run('removeLogAt(0);mergeBackup(old);state.logs.length'), 0);
});
test('XP fiyatlardan bağımsız ve günlük sınırlı', () => {
  const run = setup();
  assert.equal(run('add(log(book,150),log(book,10));xpTotal()'), 120);
  assert.equal(run('book.price=999;xpTotal()'), 120);
});
test('Coin bakiyesi tam sayı hassasiyetinde', () => {
  const run = setup();
  assert.equal(run('book.price=.1;add(log(book),log(book),log(book));balanceNow()'), 0.3);
});
test('Tam hafta seçimi devam eden haftayı dışarıda tutar', () => {
  const run = setup();
  run('state.fullWeeks=true;book.createdAt=now-40*86400000;add(log(book),log(book));reviewPrices()');
  assert.equal(run('book.price'), 2);
  run(
    'state.activityReviews={};add(...[1,2].map(i=>({...log(book),timestamp:weekStart()-i*86400000})));reviewPrices()',
  );
  assert.equal(run('book.price'), 2.12);
});
test('Hedef ve dönüş bonusu toplamı sınırlıdır', () => {
  const run = setup();
  run('add({...log(book),timestamp:now-8*86400000},{...log(book,5),dailyTarget:5})');
  assert.equal(run('xpTotal()'), 21);
});
test('Kötü alışkanlık bildirimini borç veya miktar sınırı engellemez', () => {
  const run = setup();
  assert.equal(
    run('state.debtMode="strict";state.activities[1].limit=1;allowed(state.activities[1],10)'),
    '',
  );
});
test('Yüzde sekiz sınırını aşan yedek önerisi reddedilir', () => {
  const run = setup();
  assert.throws(() =>
    run("validateBackup({...state,pendingPriceChanges:[{id:'book',date:now,from:1,to:1.09}]})"),
  );
});
test('Hedefini aşmak iyi alışkanlık ödülünü düşürmez', () => {
  const run = setup();
  run(
    'book.createdAt=now-40*86400000;add(log(book,250),log(book,250),...[15,16].map(i=>({...log(book,250),timestamp:now-i*86400000})));reviewPrices()',
  );
  assert.equal(run('book.price'), 2);
});
