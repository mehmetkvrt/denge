// Local Chrome/Edge smoke test using Node's built-in WebSocket.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const timed = (promise, label, ms=8000) => {
  let timer;
  return Promise.race([promise, new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error(label+' zaman aşımı')),ms);
  })]).finally(()=>clearTimeout(timer));
};
const candidates = [
  process.env.CHROME_PATH,
  path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
].filter(Boolean);
const chrome = candidates.find(p => fs.existsSync(p));
if (!chrome) throw Error('Chrome veya Edge bulunamadı. CHROME_PATH ayarla.');
const root = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const relative = name === '/' ? 'index.html' : name.slice(1);
  if (!/^(src\/)?[\w.-]+$/.test(relative)) return res.writeHead(404).end();
  const file = path.join(root, relative);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  const types = {'.js':'text/javascript','.html':'text/html','.css':'text/css',
    '.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
async function main() {
  const tmp = path.resolve(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(tmp, 'rise-smoke-'));
  let browser, socket;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = spawn(chrome, ['--headless=new','--disable-gpu','--no-first-run',
      '--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,
      'about:blank'], {stdio:'ignore', windowsHide:true});
    let port;
    for (let i=0; i<150; i++) {
      try { port = fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]; break; }
      catch { await wait(100); }
    }
    if (!port) throw Error('Tarayıcı başlatılamadı.');
    const tabs = await (await fetch('http://127.0.0.1:'+port+'/json/list',
      {signal:AbortSignal.timeout(5000)})).json();
    socket = new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
    await timed(new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;}),'WebSocket');
    let id=0;
    const pending=new Map(), errors=[];
    socket.onmessage = event => {
      const msg=JSON.parse(event.data);
      if (msg.method==='Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text);
      if (msg.id && pending.has(msg.id)) {
        const {resolve,reject}=pending.get(msg.id); pending.delete(msg.id);
        if (msg.error) reject(Error(msg.error.message)); else resolve(msg.result);
      }
    };
    const send=(method,params={})=>timed(new Promise((resolve,reject)=>{
      const key=++id; pending.set(key,{resolve,reject}); socket.send(JSON.stringify({id:key,method,params}));
    }),method);
    const evaluate=async expression=>{
      const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if(result.exceptionDetails) throw Error(result.exceptionDetails.text);
      return result.result.value;
    };
    await send('Runtime.enable');
    await send('Page.enable');
    const url='http://127.0.0.1:'+server.address().port;
    await send('Page.navigate',{url});
    async function until(expression) {
      for(let i=0;i<150;i++) {
        try { if(await evaluate(expression)) return; } catch {}
        await wait(100);
      }
      throw Error('Zaman aşımı: '+expression);
    }
    await until("typeof ready !== 'undefined' && ready && !blocked");
    if (process.env.RISE_SCREENSHOT) {
      const shot = await send('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(process.env.RISE_SCREENSHOT,Buffer.from(shot.data,'base64'));
    }
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await evaluate("document.querySelector('[data-tab=stats]').click()");
    await until("!!document.querySelector('#showObservation')");
    await evaluate("document.getElementById('showObservation').click()");
    await until("state.showObservation && !!document.querySelector('.observation')");
    await evaluate("document.getElementById('showObservation').click()");
    await evaluate("document.querySelector('[data-tab=activities]').click()");
    await until("!!document.querySelector('[data-rest-day]')");
    await evaluate("document.querySelector('[data-rest-day]').click()");
    await until("Object.values(state.restDays || {}).some(x=>x>0)");
    await evaluate("openRecord(state.activities.find(a=>a.category==='good' && a.type==='minute' && !a.archived).id)");
    await until("!!document.querySelector('[data-quantity]')");
    await evaluate("document.querySelector('[data-quantity=\"15\"]').click()");
    assert.equal(await evaluate("document.getElementById('recordQty').value"),'15');
    await evaluate("document.getElementById('recordDialog').close()");
    assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"),true);
    for (const tab of ['activities','store','todo','stats','home']) {
      await evaluate("document.querySelector('[data-tab="+tab+"]').click()");
      await until("document.querySelector('.page.active')?.dataset.page === '"+tab+"'");
    }
    await evaluate("document.querySelector('[data-tab=home]').click(); document.getElementById('addSmokePack').click(); document.getElementById('addSmokePack').click()");
    await until("document.getElementById('smokeCount').textContent.includes('40 adet')");
    assert.equal(await evaluate("balanceNow()"),0);
    await evaluate("document.querySelector('[data-tab=todo]').click()");
    const reward = await evaluate("state.activities.find(a=>a.id===document.querySelector('#todoList [data-todo-done]').dataset.todoDone).price");
    await evaluate("document.querySelector('#todoList [data-todo-done]').click()");
    await until("balanceNow() === " + reward);
    await evaluate("document.getElementById('autoSleep').checked=true; document.getElementById('autoSleep').dispatchEvent(new Event('change'))");
    const end = Date.now()-3600000, start=end-7*3600000;
    const sample = (a,b)=>({format:'rise-life-sleep-v1',samples:[{
      start:new Date(a).toISOString(),end:new Date(b).toISOString()
    }]});
    const fragment = data => 'sleep='+encodeURIComponent(JSON.stringify(data));
    await evaluate('location.hash='+JSON.stringify(fragment(sample(start,end))));
    await until("Object.values(state.sleepNights || {})[0]?.minutes === 420");
    await evaluate('location.hash='+JSON.stringify(fragment(sample(start+3600000,end))));
    await until("location.hash === ''");
    assert.equal(await evaluate("Object.values(state.sleepNights)[0].minutes"),420);
    await wait(800);
    await send('Page.reload');
    await until("typeof ready !== 'undefined' && ready && Object.values(state.sleepNights || {})[0]?.minutes === 420");
    assert.equal(await evaluate("balanceNow()"),reward);
    await evaluate("document.querySelector('[data-tab=stats]').click()");
    await until("document.getElementById('sleepWeekSummary').textContent.includes('7 sa 0 dk')");
    assert.equal(await evaluate("document.getElementById('sleepWeekRows').children.length"),1);
    await evaluate(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      readText:async()=>${JSON.stringify(JSON.stringify(sample(start,end)))}
    }}); document.getElementById('pasteSleep').click()`);
    await until("document.getElementById('sleepDialog').open");
    await evaluate("document.getElementById('cancelSleep').click(); Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>{throw Error('denied')}}}); document.getElementById('pasteSleep').click()");
    await until("!document.getElementById('sleepPasteFallback').hidden");
    // Corrupt only this disposable profile's primary metadata.
    await evaluate(`new Promise((resolve,reject)=>{
      const tx=db.transaction('state','readwrite'), store=tx.objectStore('state');
      const read=store.get('meta');
      read.onsuccess=()=>store.put({...read.result,hash:0},'meta');
      tx.oncomplete=()=>resolve(true); tx.onabort=()=>reject(tx.error);
    })`);
    await send('Page.reload');
    await until("typeof ready !== 'undefined' && ready && !blocked && balanceNow() === " + reward);
    assert.equal(await evaluate("Object.values(state.sleepNights)[0].minutes"),420);
    assert.deepEqual(errors,[]);
    console.log('Yerel tarayıcı, kayıtlar, uyku aktarımı ve bozuk kopyadan kurtarma geçti.');
  } finally {
    socket?.close();
    if (browser) { browser.kill(); await wait(700); }
    server.close();
    const resolved=path.resolve(profile);
    if (path.dirname(resolved)===tmp && path.basename(resolved).startsWith('rise-smoke-'))
      try { fs.rmSync(resolved,{recursive:true,force:true,maxRetries:4,retryDelay:200}); } catch {}
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
