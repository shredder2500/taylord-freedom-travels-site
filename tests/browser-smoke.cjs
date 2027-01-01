"use strict";
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const {spawn} = require("node:child_process");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname,"../dist");
const chrome = process.env.CHROME_PATH || (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "/usr/bin/google-chrome");
const sleep = n => new Promise(r => setTimeout(r,n));
async function until(fn, description, timeout = 12000) {
  const end = Date.now() + timeout;
  let e;
  while (Date.now() < end) {
    try { const value = await fn(); if (value) return value; } catch(err) { e = err; }
    await sleep(100);
  }
  throw new Error(description + (e ? ": " + e.message : ""));
}
const types = {".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".jpg":"image/jpeg",".png":"image/png",".woff2":"font/woff2"};
async function serve() {
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,"http://localhost");
    const rel=decodeURIComponent(url.pathname).replace(/^\/+/,"") || "index.html";
    const file=path.resolve(root,rel);
    if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {res.writeHead(404);res.end();return;}
    res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  return {server,url:"http://127.0.0.1:"+server.address().port+"/"};
}
(async()=>{
  const local=process.argv[2]?null:await serve();
  const url=process.argv[2]||local.url;
  const chromeArgs=process.platform === "linux" && process.getuid?.() === 0 ? ["--no-sandbox"] : [];
  const profile=await fsp.mkdtemp(path.join(os.tmpdir(),"tft-chrome-"));
  const child=spawn(chrome,[...chromeArgs,"--headless=new","--remote-debugging-port=0","--user-data-dir="+profile,"--no-first-run","--no-default-browser-check","--disable-gpu","--disable-background-networking","about:blank"],{stdio:"ignore",windowsHide:true});
  let ws;
  try {
    const port=await until(async()=> (await fsp.readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0], "Chrome debug port");
    const pages=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
    ws=new WebSocket(pages.find(p=>p.type==="page").webSocketDebuggerUrl);
    await new Promise((r,j)=>{ws.addEventListener("open",r,{once:true});ws.addEventListener("error",j,{once:true})});
    let id=0;
    const pending=new Map(), exceptions=[], badResponses=[];
    ws.addEventListener("message",event=>{
      const data=JSON.parse(event.data);
      if(data.id){const entry=pending.get(data.id);if(!entry)return;pending.delete(data.id);data.error?entry.reject(new Error(data.error.message)):entry.resolve(data.result);}
      if(data.method==="Runtime.exceptionThrown")exceptions.push(data.params.exceptionDetails.text);
      if(data.method==="Network.responseReceived" && data.params.response.status>=400 && data.params.response.url.startsWith(url))badResponses.push(data.params.response.url+" "+data.params.response.status);
    });
    const call=(method,params={})=>new Promise((resolve,reject)=>{const sid=++id;pending.set(sid,{resolve,reject});ws.send(JSON.stringify({id:sid,method,params}));});
    async function ev(expression){
      const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
      if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
      return r.result.value;
    }
    const press=async (key,code,vk)=>{await call("Input.dispatchKeyEvent",{type:"keyDown",key,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,...(key==="Enter"?{text:"\r",unmodifiedText:"\r"}:{})});await call("Input.dispatchKeyEvent",{type:"keyUp",key,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk});};
    const click=sel=>ev("document.querySelector("+JSON.stringify(sel)+").click()");
    const ready=()=>until(()=>ev("document.readyState==='complete' && document.querySelectorAll('.destination').length===5 && document.fonts.status==='loaded'"),"document and Montserrat loaded");
    const metrics=(width,height,mobile=false)=>call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
    const dims=()=>ev("({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,grid:getComputedStyle(document.querySelector('.destinations')).gridTemplateColumns,overflow:getComputedStyle(document.querySelector('.destinations')).overflowX,cards:[...document.querySelectorAll('.destination:not([hidden])')].map(c=>({title:c.querySelector('h3').textContent,titleSize:parseFloat(getComputedStyle(c.querySelector('h3')).fontSize),tagSize:parseFloat(getComputedStyle(c.querySelector('.card-description')).fontSize),imageHeight:c.querySelector('img').getBoundingClientRect().height,top:c.getBoundingClientRect().top})),font:getComputedStyle(document.body).fontFamily,loaded:document.fonts.check('700 22px Montserrat'),portrait:document.querySelector('.advisor-portrait img').complete})");
    async function shot(name) {
      const out=process.env.QA_OUTPUT;
      if(!out)return;
      await fsp.mkdir(out,{recursive:true});
      const r=await call("Page.captureScreenshot",{format:"png",fromSurface:true});
      await fsp.writeFile(path.join(out,name+".png"),Buffer.from(r.data,"base64"));
    }
    await call("Page.enable");await call("Runtime.enable");await call("Network.enable");
    await call("Emulation.setScriptExecutionDisabled",{value:true});await call("Page.navigate",{url});await until(()=>ev("document.querySelector('.contact-fallback a[href^=mailto]')&&document.querySelector('.contact-fallback a[href^=tel]')"),"no-JS contact fallback");
    await call("Emulation.setScriptExecutionDisabled",{value:false});
    await call("Network.setBlockedURLs",{urls:["*/assets/index-*.js"]});
    await call("Page.navigate",{url});
    await until(()=>ev("document.readyState==='complete' && Boolean(document.querySelector('.contact-fallback a[href^=mailto]'))"),"bundle-load failure contact fallback");
    assert(await ev("!document.querySelector('.destination')"));
    await call("Network.setBlockedURLs",{urls:[]});
    await metrics(1440,900);await call("Page.navigate",{url});await ready();
    await until(()=>ev("[...document.images].filter(i=>i.loading!=='lazy').every(i=>i.complete && i.naturalWidth>0)"),"hero and brand image loaded");
    const desktop=await dims();
    assert(await ev("getComputedStyle(document.querySelector('.hero')).gridTemplateColumns.split(' ').length===2 && parseFloat(getComputedStyle(document.querySelector('#hero-title')).fontSize)<=60 && document.querySelector('.hero-image').getBoundingClientRect().left>document.querySelector('.hero-copy').getBoundingClientRect().right"));
    assert(await ev("document.querySelectorAll('.process-steps li').length===3 && [...document.querySelectorAll('.process-steps li')].every(li=>li.getBoundingClientRect().height>60)"));
    assert(await ev("[...document.querySelectorAll('.save')].every(b=>b.getBoundingClientRect().width>=44&&b.getBoundingClientRect().height>=44)"));
    const desktopCategoryY=await ev("({section:document.querySelector('#discover').getBoundingClientRect().top+scrollY,firstCard:document.querySelector('.destination').getBoundingClientRect().top+scrollY})");assert(desktopCategoryY.firstCard<820);
    assert(await ev("document.querySelector('.hero-image img').currentSrc.endsWith('.webp') && document.querySelector('.brand-logo').currentSrc.endsWith('.webp')"));
    assert(await ev("document.querySelectorAll('.MuiCard-root.destination').length===5 && document.querySelectorAll('.MuiToggleButton-root').length===4 && document.querySelectorAll('.MuiAccordionSummary-root').length>0"));
    await ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].focus()");
    await press("Enter","Enter",13);
    await until(()=>ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].getAttribute('aria-expanded')==='true'"),"keyboard accordion expands");
    await press("Enter","Enter",13);
    await until(()=>ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].getAttribute('aria-expanded')==='false'"),"keyboard accordion collapses");
    await ev("window.scrollTo({top:0,behavior:'instant'})");
    assert.equal(desktop.cards.length,5);assert(desktop.cards.every(c=>c.titleSize>c.tagSize&&c.imageHeight<=221));assert(desktop.scrollWidth<=desktop.width);assert(desktop.font.includes("Montserrat")&&desktop.loaded);
    await shot("desktop-home");
    await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(350);
    await shot("desktop-categories");
    await click('[data-filter="cruise"]');assert.equal((await dims()).cards.length,3);
    await click('[data-filter="resort"]');assert.equal((await dims()).cards[0].title,"All-inclusives");
    await click('[data-filter="couples"]');assert.equal((await dims()).cards[0].title,"Couples’ trips");
    await click('[data-filter="all"]');assert.equal((await dims()).cards.length,5);
    await click('[data-id="river"] .save');assert.equal(await ev("document.querySelector('#saved-count').textContent"),"1");
    await click('[data-compare]');assert(await ev("Boolean(document.querySelector('#comparison[role=dialog]'))"));assert(await ev("document.querySelector('#comparison-copy').textContent.includes('River cruises') && document.querySelector('.comparison-card dl').textContent.includes('Typical pace')"));
    await click('#comparison .close');await click('[data-share]');assert(await ev("document.querySelector('#share-text').value.includes('River cruises')"));
    await click('#copy-share');
    await until(()=>ev("document.querySelector('#copy-share').textContent!=='Copy shortlist'"),"copy action feedback");
    await click('[data-id="ocean"] .save');
    await until(()=>ev("document.querySelector('#copy-share').textContent==='Copy shortlist' && document.querySelector('#share-text').value.includes('Ocean cruises')"),"changed shortlist resets copy feedback");
    await click('[data-share]');
    await until(()=>ev("document.activeElement.id==='share-text'"),"repeat share action focuses textarea");
    await click('[data-id="ocean"] .save');
    await call("Page.reload");await ready();assert.equal(await ev("document.querySelector('[data-id=river] .save').getAttribute('aria-pressed')"),"true");
    await click(".hero .primary");await until(()=>ev("document.querySelector('#trip-form').elements.style.value==='Open to ideas'"),"default quote style");
    await click("#trip-form button[type=submit]");
    await until(()=>ev("!document.querySelector('#trip-result').hidden"),"undecided desktop traveler can preview without destination");
    assert(decodeURIComponent(await ev("document.querySelector('#email-draft').getAttribute('href')")).includes("Open to suggestions"));
    await click("#planner .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"closes open-to-ideas quote");
    await click('[data-detail="river"]');await until(()=>ev("document.activeElement.id==='detail-title'"),"trip heading focus");
    await press("Escape","Escape",27);
    await until(()=>ev("!document.querySelector('[role=dialog]') && document.activeElement.matches('[data-detail=river]')"),"Escape restores focus to trip opener");
    await click('[data-detail="river"]');
    await click('#detail-plan');assert.equal(await ev("document.querySelector('#trip-form').elements.style.value"),"River cruise");
    assert(await ev("Boolean(document.querySelector('#planner[role=dialog]'))"));
    assert(await ev("document.querySelector('#planner select').getBoundingClientRect().height>=44"));
    for(let i=0;i<20;i++){await press("Tab","Tab",9);assert(await ev("document.querySelector('#planner').contains(document.activeElement)"));}
    await ev("document.querySelector('#quote-destination').focus()");
    await call("Input.insertText",{text:"Rhine & Moselle"});
    await ev("document.querySelector('#quote-name').focus()");
    await call("Input.insertText",{text:"QA sample"});
    await ev("document.querySelector('#quote-email').focus()");
    await call("Input.insertText",{text:"qa@example.invalid"});
    await ev("document.querySelector('#quote-travelers').focus();document.querySelector('#quote-travelers').select()");
    await call("Input.insertText",{text:"99999999999999999999"});
    await click("#trip-form button[type=submit]");
    await until(()=>ev("document.querySelector('#trip-result').hidden && (document.querySelector('#quote-travelers').getAttribute('aria-invalid')==='true'||!document.querySelector('#quote-travelers').validity.valid)"),"unrepresentable traveler count rejected");
    await ev("document.querySelector('#quote-travelers').focus();document.querySelector('#quote-travelers').select()");
    await call("Input.insertText",{text:"2"});
    await click("[name=includeSaved]");
    await click("#trip-form button[type=submit]");
    await until(()=>ev("!document.querySelector('#trip-result').hidden"),"quote preview visible");
    assert(await ev("!document.querySelector('#trip-result').hidden"));
    const draft=await ev("document.querySelector('#email-draft').getAttribute('href')");
    assert(draft.startsWith("mailto:dalena@taylordfreedomtravels.com?subject="));
    assert(decodeURIComponent(draft).includes("Rhine & Moselle")&&decodeURIComponent(draft).includes("Saved ideas: River cruises"));
    assert.deepEqual(await ev("Object.keys(localStorage).sort()"),["tft-saved-categories-v1"]);
    await click('#edit-quote');assert(await ev("!document.querySelector('#trip-form').hidden"));
    await click('#planner .close');await until(()=>ev("!document.querySelector('[role=dialog]')"),"dialog closes");
    await metrics(390,844,true);await call("Page.reload");await ready();const mobile=await dims();
    const mobileCategoryY=await ev("({section:document.querySelector('#discover').getBoundingClientRect().top+scrollY,firstCard:document.querySelector('.destination').getBoundingClientRect().top+scrollY})");assert(mobileCategoryY.section<844);assert(mobileCategoryY.firstCard<=820);
    assert(await ev("document.querySelector('[data-id=couples]').getBoundingClientRect().width > document.querySelector('[data-id=ocean]').getBoundingClientRect().width*1.8 && document.querySelector('[data-id=couples] .card-copy').getBoundingClientRect().left>document.querySelector('[data-id=couples] .card-photo').getBoundingClientRect().left"));
    assert(await ev("[...document.querySelectorAll('.save')].every(b=>b.getBoundingClientRect().width>=44&&b.getBoundingClientRect().height>=44)"));
    assert.equal(mobile.cards.length,5);assert(mobile.scrollWidth<=mobile.width);assert(mobile.cards.every(c=>c.imageHeight<=161&&c.titleSize>c.tagSize));assert(new Set(mobile.cards.map(c=>Math.round(c.top))).size>=3);
    await ev("window.scrollTo({top:0,behavior:\"instant\"})");await sleep(150);await shot("mobile-home");
    await click(".menu");assert.equal(await ev("document.querySelector('.menu').getAttribute('aria-expanded')"),"true");
    await click('nav a[href="#discover"]');assert.equal(await ev("document.querySelector('.menu').getAttribute('aria-expanded')"),"false");
    await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(350);await shot("mobile-categories");
    await click('[data-detail="couples"]');await click('#detail-plan');assert.equal(await ev("document.querySelector('#trip-form').elements.style.value"),"Couples’ escape");await shot("mobile-planner");
    await until(()=>ev("document.activeElement.id==='plan-title'"),"planner title focus");await click('#planner .close');
    await click(".hero .primary");await until(()=>ev("document.querySelector('#trip-form').elements.style.value==='Open to ideas'"),"mobile quote defaults to ideas");
    await click("#trip-form button[type=submit]");await until(()=>ev("!document.querySelector('#trip-result').hidden"),"undecided mobile traveler can preview");
    assert(decodeURIComponent(await ev("document.querySelector('#email-draft').getAttribute('href')")).includes("Open to suggestions"));
    await click("#planner .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"mobile quote closes");
    await metrics(320,720,true);await sleep(150);const narrow=await dims();assert(narrow.scrollWidth<=narrow.width);assert.equal(narrow.cards.length,5);await ev("window.scrollTo({top:0,behavior:'instant'})");await sleep(150);await shot("narrow-home");await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("narrow-categories");
    await ev("document.querySelector('#advisor').scrollIntoView({behavior:'instant'})");
    await until(()=>ev("[...document.images].every(i=>i.complete&&i.naturalWidth>0)"),"all optimized and illustrated images load");
    assert(await ev("document.querySelectorAll('.resource-unavailable').length===3 && !document.querySelector('.resource-card a') && document.querySelector('.resource-grid').textContent.includes('AmaWaterways') && document.querySelector('.resource-grid').textContent.includes('The Ritz-Carlton Yacht Collection')"));
    assert(await ev("[...document.querySelectorAll('.card-photo img')].every(i=>/card-(480|800)\\.webp$/.test(i.currentSrc)&&i.alt.length>12)"));
    await ev("document.querySelector('.resources').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("narrow-resources");
    await click("footer .coastal-summary");
    await until(()=>ev("document.querySelector('footer .coastal-summary').getAttribute('aria-expanded')==='true' && document.querySelectorAll('.photo-credits a').length===5"),"visible source credits");
    await metrics(1440,900);await ev("document.querySelector('.resources').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("desktop-resources");
    assert(await ev("document.querySelector('meta[name=robots]').content.includes('noindex')"));
    assert.deepEqual(exceptions,[]);assert.deepEqual(badResponses,[]);
    console.log(JSON.stringify({url,desktop,mobile,desktopCategoryY,mobileCategoryY,narrowWidth:narrow.width,quoteDraftVerified:true,keyboardVerified:true,invalidFieldsRejected:true,openToIdeasVerified:true,contactFallbackVerified:true,placeholderLinksSafe:true,photoCreditsVerified:true,editorialLayoutVerified:true,saveFilterCompareShareVerified:true,errors:exceptions,badResponses},null,2));
  } finally {
    if(ws)ws.close();
    child.kill();
    if(local)local.server.close();
    await sleep(350);
    await fsp.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150}).catch(()=>{});
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
