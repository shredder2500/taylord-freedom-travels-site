"use strict";
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const {spawn} = require("node:child_process");
const assert = require("node:assert/strict");
const root = process.env.TEST_DIST ? path.resolve(process.env.TEST_DIST) : path.resolve(__dirname,"../dist");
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
    async function pointer(sel,scroll=true) {
      // A clipboard fallback or dialog focus restore can scroll the screen asynchronously.
      // Measure the real pointer target only when it is in the viewport.
      const point=await until(async()=>{
        if(scroll) await ev("document.querySelector("+JSON.stringify(sel)+").scrollIntoView({block:'center',behavior:'instant'})");
        await sleep(80);
        return ev("(()=>{const e=document.querySelector("+JSON.stringify(sel)+"),r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return x>=0&&y>=0&&x<innerWidth&&y<innerHeight?{x,y}:null})()");
      },"pointer target visible: "+sel);
      assert(point.x>=0&&point.y>=0);
      await call("Input.dispatchMouseEvent",{type:"mousePressed",x:point.x,y:point.y,button:"left",clickCount:1});
      await call("Input.dispatchMouseEvent",{type:"mouseReleased",x:point.x,y:point.y,button:"left",clickCount:1});
    }
    async function tap(sel) {
      const p=await until(()=>ev("(async()=>{const e=document.querySelector("+JSON.stringify(sel)+");if(!e)return null;e.scrollIntoView({block:'center',behavior:'instant'});const frame=()=>new Promise(r=>requestAnimationFrame(r));const point=()=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);return x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&e.contains(hit)?{x,y,hit}:null};await frame();const a=point();await frame();const b=point();return a&&b&&a.x===b.x&&a.y===b.y&&a.hit===b.hit?{x:b.x,y:b.y}:null})()"),"stable touch target visible: "+sel);
      await call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[p]});
      await call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    }
    async function shortlistWitness(action, name) {
      const state=(count,ids,pressed)=>until(()=>ev("document.querySelector('#saved-count').textContent==="+JSON.stringify(String(count))+" && document.querySelector('.shortlist-filter').getAttribute('aria-pressed')==="+JSON.stringify(String(pressed))+" && JSON.stringify([...document.querySelectorAll('.destination:not([hidden])')].map(c=>c.dataset.id))==="+JSON.stringify(JSON.stringify(ids))),"shortlist state: "+name+" count "+count+" filter "+pressed);
      const all=["ocean","river","yacht","resort","couples"];
      await action(".shortlist-filter");await state(0,[],true);
      assert(await ev("document.querySelector('.shortlist-empty').textContent.includes('No saved ideas yet') && document.querySelector('.discovery-actions p').textContent.includes('empty')"));
      await action(".shortlist-empty button");await state(0,all,false);
      await action('[data-id="ocean"] .save');await state(1,all,false);
      await action(".shortlist-filter");await state(1,["ocean"],true);
      assert(await ev("document.querySelector('[data-compare]').disabled && !document.querySelector('[data-share]').disabled"));
      assert(await ev("document.querySelector('.discovery-actions p').textContent.includes('remove')"));
      await shot(name+"-one-saved");
      await action(".shortlist-filter");await state(1,all,false);
      await action('[data-id="river"] .save');await state(2,all,false);
      await action(".shortlist-view");await state(2,["ocean","river"],true);
      assert(await ev("!document.querySelector('[data-compare]').disabled && !document.querySelector('[data-share]').disabled"));
      await shot(name+"-two-saved");
      await call("Page.reload");await ready();await state(2,all,false);
      await action(".shortlist-filter");await state(2,["ocean","river"],true);
      await action('[data-id="ocean"] .save');await state(1,["river"],true);
      assert(await ev("document.activeElement.matches('.shortlist-filter')"));
      await action('[data-id="river"] .save');await state(0,[],true);
      assert(await ev("document.activeElement.matches('.shortlist-filter') && document.querySelector('[data-compare]').disabled && document.querySelector('[data-share]').disabled"));
      await shot(name+"-empty");
      await action(".shortlist-empty button");await state(0,all,false);
    }
    const quoteMetrics=()=>ev("(()=>{const p=document.querySelector('#planner').getBoundingClientRect(),f=document.querySelector('#trip-form').getBoundingClientRect(),b=document.querySelector('#trip-form button[type=submit]').getBoundingClientRect();return {viewport:innerHeight,paperHeight:p.height,formHeight:f.height,submitTop:b.top,submitBottom:b.bottom,moreExpanded:document.querySelector('#quote-more-summary').getAttribute('aria-expanded')}})()");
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
    const {siteLinks, verifiedHttps}=await import("../src/site-config.js");
    const expected=process.env.CRM_TEST_URL || verifiedHttps(siteLinks.inquiryForm);
    const heroEmail=expected ? ".hero .quote-email-fallback" : ".hero .primary";
    const detailEmail=expected ? "#detail-plan-email" : "#detail-plan";
    assert.deepEqual(await ev("[...document.querySelectorAll('a')].filter(a=>a.getAttribute('href')?.startsWith('#')&&!document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a=>a.hash)"),[],"Internal anchors resolve");
    if (expected) {
      const directSelectors=[".hero .primary","header .nav-cta",".advisor .primary",".process-heading a.text-link",".closing .primary"];
      for(const selector of directSelectors){
        const action=await ev("(()=>{const a=document.querySelector("+JSON.stringify(selector)+");return {tag:a.tagName,href:a.href,target:a.target,rel:a.rel}})()");
        assert.equal(action.tag,"A");assert.equal(action.href,expected);assert.equal(action.target,"_blank");assert(action.rel.includes("noopener"));
      }
      // Behave like a real click while preventing any external navigation or disclosure.
      await ev("document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&a.href==="+JSON.stringify(expected)+"){window.__crmClick={href:a.href,trusted:e.isTrusted};e.preventDefault();e.stopImmediatePropagation();}},true)");
      await pointer(".hero .primary");
      await until(()=>ev("window.__crmClick?.trusted===true && window.__crmClick.href==="+JSON.stringify(expected)),"trusted direct CRM link click intercepted");
      assert(await ev("!document.querySelector('[role=dialog]')"));
      await click(".hero .quote-email-fallback");
      await until(()=>ev("Boolean(document.querySelector('#planner[role=dialog]'))"),"email fallback explicitly opens local planner");
      await click("#trip-form button[type=submit]");
      await until(()=>ev("!document.querySelector('#trip-result').hidden"),"email fallback still prepares draft");
      assert((await ev("document.querySelector('#email-draft').getAttribute('href')")).startsWith("mailto:"));
      await click("#planner .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"email planner closed");
      await pointer('[data-id="river"] .card-photo img');await until(()=>ev("Boolean(document.querySelector('#detail-title'))"),"detail opens");
      assert.equal(await ev("document.querySelector('#detail-plan').href"),expected);
      assert(await ev("Boolean(document.querySelector('#detail-plan-email'))"));
      await click("#detail .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"detail closed");
      await pointer('[data-id="ocean"] .save');await pointer('[data-id="river"] .save');await click("[data-compare]");
      await until(()=>ev("document.querySelectorAll('#comparison .comparison-card').length===2"),"comparison");
      assert(await ev("[...document.querySelectorAll('#comparison .comparison-card a')].every(a=>a.href==="+JSON.stringify(expected)+")"));
      assert.deepEqual(exceptions,[]);assert.deepEqual(badResponses,[]);
      await click("#comparison .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"comparison closes");
      await ev("localStorage.clear()");await call("Page.reload");await ready();
      console.log("Verified exact CRM links and intercepted trusted click without external navigation.");
    }
    const desktop=await dims();
    assert(await ev("getComputedStyle(document.querySelector('.hero')).gridTemplateColumns.split(' ').length===2 && parseFloat(getComputedStyle(document.querySelector('#hero-title')).fontSize)<=60 && document.querySelector('.hero-image').getBoundingClientRect().left>document.querySelector('.hero-copy').getBoundingClientRect().right"));
    assert(await ev("document.querySelectorAll('.process-steps li').length===3 && [...document.querySelectorAll('.process-steps li')].every(li=>li.getBoundingClientRect().height>60)"));
    assert(await ev("[...document.querySelectorAll('.save')].every(b=>b.getBoundingClientRect().width>=44&&b.getBoundingClientRect().height>=44)"));
    const desktopCategoryY=await ev("({section:document.querySelector('#discover').getBoundingClientRect().top+scrollY,firstCard:document.querySelector('.destination').getBoundingClientRect().top+scrollY})");assert(desktopCategoryY.firstCard<820);
    assert(await ev("document.querySelector('.hero-image img').currentSrc.endsWith('.webp') && document.querySelector('.brand-logo').currentSrc.endsWith('.webp')"));
    assert(await ev("(()=>{const preload=document.querySelector('link[rel=preload][as=image]'),img=document.querySelector('.hero-image img'),urls=img.srcset.split(',').map(s=>new URL(s.trim().split(/\\s+/)[0],document.baseURI).href),entries=performance.getEntriesByType('resource').filter(e=>urls.includes(e.name));return preload.getAttribute('imagesrcset')===img.getAttribute('srcset')&&preload.getAttribute('imagesizes')===img.getAttribute('sizes')&&entries.length===1&&entries[0].name===img.currentSrc})()"));
    assert(await ev("document.querySelectorAll('.MuiCard-root.destination').length===5 && document.querySelectorAll('.MuiToggleButton-root').length===4 && document.querySelectorAll('.MuiAccordionSummary-root').length>0"));
    await ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].focus()");
    await press("Enter","Enter",13);
    await until(()=>ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].getAttribute('aria-expanded')==='true'"),"keyboard accordion expands");
    await press("Enter","Enter",13);
    await until(()=>ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].getAttribute('aria-expanded')==='false'"),"keyboard accordion collapses");
    await ev("window.scrollTo({top:0,behavior:'instant'})");
    assert.equal(desktop.cards.length,5);assert(desktop.cards.every(c=>c.titleSize>c.tagSize&&c.imageHeight<=221));assert(desktop.scrollWidth<=desktop.width);assert(desktop.font.includes("Montserrat")&&desktop.loaded);
    await shot("desktop-home");
    await shortlistWitness(pointer,"desktop-shortlist");
    await ev("document.querySelector('.shortlist-filter').focus()");await press("Enter","Enter",13);
    await until(()=>ev("document.querySelector('.shortlist-filter').getAttribute('aria-pressed')==='true' && Boolean(document.querySelector('.shortlist-empty'))"),"keyboard opens shortlist");
    await press("Enter","Enter",13);await until(()=>ev("document.querySelector('.shortlist-filter').getAttribute('aria-pressed')==='false'"),"keyboard returns to all trips");
    await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(350);
    await shot("desktop-categories");
    await click('[data-filter="cruise"]');assert.equal((await dims()).cards.length,3);
    await click('[data-filter="resort"]');assert.equal((await dims()).cards[0].title,"All-inclusive resorts");
    await click('[data-filter="couples"]');assert.equal((await dims()).cards[0].title,"Couples’ trips");
    await click('[data-filter="all"]');assert.equal((await dims()).cards.length,5);
    assert(await ev("document.querySelector('[data-compare]').disabled && document.querySelector('[data-share]').disabled && document.querySelector('#share-output').hidden"));
    await pointer('[data-id="ocean"] .card-photo img');
    await until(()=>ev("document.querySelector('#detail-title').textContent==='Ocean cruises'"),"pointer on category photo opens details");
    await click('#detail .close');await until(()=>ev("!document.querySelector('[role=dialog]')"),"photo detail closes");
    await pointer('[data-id="river"] h3');
    await until(()=>ev("document.querySelector('#detail-title').textContent==='River cruises'"),"pointer on category title opens details");
    await press("Escape","Escape",27);await until(()=>ev("!document.querySelector('[role=dialog]')"),"title detail closes");
    await pointer('[data-id="river"] .save');
    await until(()=>ev("document.querySelector('#saved-count').textContent==='1' && !document.querySelector('[role=dialog]')"),"favorite independent of stretched card action");
    assert(await ev("document.querySelector('[data-compare]').disabled && !document.querySelector('[data-share]').disabled"));
    await click('[data-share]');await until(()=>ev("!document.querySelector('#share-output').hidden && document.querySelector('#share-text').value.includes('River cruises')"),"one saved idea can be shared");
    await click('#copy-share');await until(()=>ev("document.querySelector('#copy-share').textContent!=='Copy shortlist'"),"copy action feedback");
    await pointer('[data-id="ocean"] .save');
    await until(()=>ev("!document.querySelector('[data-compare]').disabled && document.querySelector('#copy-share').textContent==='Copy shortlist' && document.querySelector('#share-text').value.includes('Ocean cruises')"),"two saved ideas can be compared and copy feedback resets");
    await click('[data-compare]');
    await until(()=>ev("document.querySelectorAll('#comparison .comparison-card').length===2 && document.querySelector('#comparison-copy').textContent.includes('River cruises') && document.querySelector('.comparison-card dl').textContent.includes('Typical pace')"),"useful two-item comparison");
    await click('#comparison .close');await until(()=>ev("!document.querySelector('[role=dialog]')"),"comparison closes");
    await click('[data-share]');await until(()=>ev("document.activeElement.id==='share-text'"),"repeat share action focuses textarea");
    await pointer('[data-id="ocean"] .save');
    await until(()=>ev("document.querySelector('[data-compare]').disabled && !document.querySelector('[data-share]').disabled && !document.querySelector('#share-text').value.includes('Ocean cruises')"),"removing one updates share");
    await pointer('[data-id="river"] .save');
    await until(()=>ev("document.querySelector('#share-output').hidden && document.querySelector('[data-compare]').disabled && document.querySelector('[data-share]').disabled"),"removing last closes share and disables actions");
    await pointer('[data-id="river"] .save');
    await until(()=>ev("document.querySelector('#saved-count').textContent==='1'"),"restore a favorite for quote");
    await call("Page.reload");await ready();assert.equal(await ev("document.querySelector('[data-id=river] .save').getAttribute('aria-pressed')"),"true");
    await click(heroEmail);await until(()=>ev("document.querySelector('#trip-form').elements.style.value==='Open to ideas'"),"default quote style");
    await until(()=>ev("!document.querySelector('#quote-occasion')"),"optional detail controls collapsed");
    const desktopQuote=await quoteMetrics();assert(desktopQuote.formHeight<760);await shot("desktop-planner");
    await click("#trip-form button[type=submit]");
    await until(()=>ev("!document.querySelector('#trip-result').hidden"),"undecided desktop traveler can preview without destination");
    assert(decodeURIComponent(await ev("document.querySelector('#email-draft').getAttribute('href')")).includes("Open to suggestions"));
    await click("#planner .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"closes open-to-ideas quote");
    await ev("document.querySelector('[data-detail=river]').focus()");await press("Enter","Enter",13);await until(()=>ev("document.activeElement.id==='detail-title'"),"keyboard trip action opens dialog and heading focus");
    await press("Escape","Escape",27);
    await until(()=>ev("!document.querySelector('[role=dialog]') && document.activeElement.matches('[data-detail=river]')"),"Escape restores focus to trip opener");
    await click('[data-detail="river"]');
    await until(()=>ev("document.querySelector('#detail-plan').getBoundingClientRect().bottom<=document.querySelector('#detail').getBoundingClientRect().bottom"),"detail quote action visible without scroll");
    await click(detailEmail);assert.equal(await ev("document.querySelector('#trip-form').elements.style.value"),"River cruise");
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
    await click("#quote-more-summary");await until(()=>ev("document.querySelector('#quote-budget') && document.querySelector('#quote-more-summary').getAttribute('aria-expanded')==='true'"),"optional details expand");
    await ev("document.querySelector('#quote-budget').focus()");await call("Input.insertText",{text:"4000 USD"});
    await ev("document.querySelector('#quote-occasion').focus()");await call("Input.insertText",{text:"Anniversary"});
    await click("[name=includeSaved]");
    await click("#quote-more-summary");await until(()=>ev("!document.querySelector('#quote-budget')"),"optional controls unmount when collapsed");
    await click("#quote-more-summary");await until(()=>ev("document.querySelector('#quote-budget')?.value==='4000 USD' && document.querySelector('#quote-occasion').value==='Anniversary' && document.querySelector('[name=includeSaved]').checked"),"optional detail values retained");
    await click("#quote-more-summary");await until(()=>ev("!document.querySelector('#quote-budget')"),"collapse before preview");
    await click("#trip-form button[type=submit]");
    await until(()=>ev("!document.querySelector('#trip-result').hidden"),"quote preview visible");
    assert(await ev("!document.querySelector('#trip-result').hidden"));
    const draft=await ev("document.querySelector('#email-draft').getAttribute('href')");
    assert(draft.startsWith("mailto:dalena@taylordfreedomtravels.com?subject="));
    assert(decodeURIComponent(draft).includes("Rhine & Moselle")&&decodeURIComponent(draft).includes("Saved ideas: River cruises")&&decodeURIComponent(draft).includes("4000 USD")&&decodeURIComponent(draft).includes("Anniversary"));
    assert.deepEqual(await ev("Object.keys(localStorage).sort()"),["tft-saved-categories-v1"]);
    await click('#edit-quote');assert(await ev("!document.querySelector('#trip-form').hidden"));
    await click('#planner .close');await until(()=>ev("!document.querySelector('[role=dialog]')"),"dialog closes");
    await metrics(390,844,true);await call("Page.reload");await ready();const mobile=await dims();
    const mobileCategoryY=await ev("({section:document.querySelector('#discover').getBoundingClientRect().top+scrollY,firstCard:document.querySelector('.destination').getBoundingClientRect().top+scrollY})");assert(mobileCategoryY.section<844);
    // The configured direct CRM includes an additional 44px email alternative. Keep the stricter preview bound and require the first trip to remain within the 844px mobile viewport in CRM mode.
    assert(mobileCategoryY.firstCard<=(expected ? 844 : 820));
    assert(await ev("document.querySelector('[data-id=couples]').getBoundingClientRect().width > document.querySelector('[data-id=ocean]').getBoundingClientRect().width*1.8 && document.querySelector('[data-id=couples] .card-copy').getBoundingClientRect().left>document.querySelector('[data-id=couples] .card-photo').getBoundingClientRect().left"));
    assert(await ev("[...document.querySelectorAll('.save')].every(b=>b.getBoundingClientRect().width>=44&&b.getBoundingClientRect().height>=44)"));
    assert.equal(mobile.cards.length,5);assert(mobile.scrollWidth<=mobile.width);assert(mobile.cards.every(c=>c.imageHeight<=161&&c.titleSize>c.tagSize));assert(new Set(mobile.cards.map(c=>Math.round(c.top))).size>=3);
    await ev("window.scrollTo({top:0,behavior:\"instant\"})");await sleep(150);await shot("mobile-home");
    await click(".menu");assert.equal(await ev("document.querySelector('.menu').getAttribute('aria-expanded')"),"true");
    await click('nav a[href="#discover"]');assert.equal(await ev("document.querySelector('.menu').getAttribute('aria-expanded')"),"false");
    await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(350);await shot("mobile-categories");
    await pointer('[data-id="couples"] h3');await until(()=>ev("Boolean(document.querySelector('#detail-title'))"),"mobile title opens details");await click(detailEmail);assert.equal(await ev("document.querySelector('#trip-form').elements.style.value"),"Couples’ escape");await shot("mobile-planner");
    await until(()=>ev("document.activeElement.id==='plan-title'"),"planner title focus");
    const mobileQuote=await quoteMetrics();assert(mobileQuote.formHeight<760);assert(mobileQuote.submitBottom<=844);assert.equal(mobileQuote.moreExpanded,"false");
    await shot("mobile-planner");
    await click("#quote-more-summary");await until(()=>ev("Boolean(document.querySelector('#quote-budget'))"),"mobile extra details expand");
    await until(()=>ev("(()=>{const p=document.querySelector('#planner');return p.scrollHeight-p.clientHeight>100&&document.querySelector('#quote-more-summary').getAttribute('aria-expanded')==='true'})()"),"optional details finish expanding to scrollable height");
    await until(async()=>{
      await ev("document.querySelector('#planner').scrollTop=document.querySelector('#planner').scrollHeight");
      await sleep(100);
      return ev("(()=>{const p=document.querySelector('#planner').getBoundingClientRect(),c=document.querySelector('#planner .close').getBoundingClientRect();return c.top>=p.top&&c.bottom<=p.bottom&&c.height>=44&&document.querySelector('#planner').scrollTop>50})()");
    },"scrolled dialog close remains inside paper");
    assert(await ev("(()=>{const p=document.querySelector('#planner').getBoundingClientRect(),c=document.querySelector('#planner .close').getBoundingClientRect();return c.top>=p.top&&c.bottom<=p.bottom&&c.height>=44&&document.querySelector('#planner').scrollTop>50})()"));
    await shot("mobile-planner-sticky-close");
    await pointer("#planner .close",false);await until(()=>ev("!document.querySelector('[role=dialog]')"),"scrolled close is clickable");
    await click(heroEmail);await until(()=>ev("document.querySelector('#trip-form').elements.style.value==='Open to ideas'"),"mobile quote defaults to ideas");
    await click("#trip-form button[type=submit]");await until(()=>ev("!document.querySelector('#trip-result').hidden"),"undecided mobile traveler can preview");
    assert(decodeURIComponent(await ev("document.querySelector('#email-draft').getAttribute('href')")).includes("Open to suggestions"));
    await click("#planner .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"mobile quote closes");
    await metrics(320,720,true);await sleep(150);const narrow=await dims();assert(narrow.scrollWidth<=narrow.width);assert.equal(narrow.cards.length,5);await ev("window.scrollTo({top:0,behavior:'instant'})");await sleep(150);await shot("narrow-home");await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("narrow-categories");
    await pointer('[data-id="ocean"] .card-photo img');await until(()=>ev("document.querySelector('#detail-title').textContent==='Ocean cruises'"),"narrow photo opens dialog");await click("#detail .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"narrow detail closes");
    await click(heroEmail);await until(()=>ev("Boolean(document.querySelector('#planner'))"),"narrow quote opens");
    const narrowQuote=await quoteMetrics();assert(narrowQuote.formHeight<760);await shot("narrow-planner");
    await pointer("#trip-form button[type=submit]");await until(()=>ev("!document.querySelector('#trip-result').hidden"),"narrow draft reachable with real pointer");await click("#planner .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"narrow quote closes");
    // Wait for the closing transition and restored opener before changing viewport.
    await until(()=>ev("document.activeElement.matches("+JSON.stringify(heroEmail)+")"),"narrow quote focus restored to opener");
    await metrics(390,844,true);
    await call("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:1});
    await until(()=>ev("(async()=>{const frame=()=>new Promise(r=>requestAnimationFrame(r));const state=()=>[innerWidth,innerHeight,visualViewport.width,visualViewport.height,scrollX,scrollY].join(',');await frame();const a=state();await frame();return innerWidth===390&&innerHeight===844&&a===state()})()"),"mobile viewport settled before clearing saved idea");
    // Remove the existing saved river via one real touch before fresh touch tests.
    await tap('[data-id="river"] .save');
    await until(()=>ev("document.querySelector('#saved-count').textContent==='0'"),"clear existing saved idea by touch");
    await shortlistWitness(tap,"mobile-shortlist");
    await metrics(320,720,true);
    await shortlistWitness(tap,"narrow-shortlist");
    assert((await dims()).scrollWidth<=320);
    await call("Emulation.setTouchEmulationEnabled",{enabled:false});
    await ev("document.querySelector('#advisor').scrollIntoView({behavior:'instant'})");
    await until(()=>ev("[...document.images].every(i=>i.complete&&i.naturalWidth>0)"),"all optimized and illustrated images load");
    const resourceUrls=[siteLinks.cruiseGuide,siteLinks.amaWaterways,siteLinks.ritzCarltonYachtCollection].map(verifiedHttps);
    const actualResources=await ev("[...document.querySelectorAll('.resource-card')].map(c=>({href:c.querySelector('a')?.href||null,placeholder:Boolean(c.querySelector('.resource-unavailable')),safe:!c.querySelector('a')||(c.querySelector('a').target==='_blank'&&c.querySelector('a').rel.includes('noopener'))}))");
    assert.deepEqual(actualResources,resourceUrls.map(href=>({href,placeholder:!href,safe:true})));
    assert(await ev("document.querySelector('.resource-grid').textContent.includes('AmaWaterways') && document.querySelector('.resource-grid').textContent.includes('The Ritz-Carlton Yacht Collection')"));
    assert(await ev("[...document.querySelectorAll('.card-photo img')].every(i=>/card-(480|800)\\.webp$/.test(i.currentSrc)&&i.alt.length>12)"));
    await ev("document.querySelector('.resources').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("narrow-resources");
    const expectedRobots=fs.readFileSync(path.resolve(root,"index.html"),"utf8").match(/<meta name="robots" content="([^"]+)"/)?.[1] || null;
    if (fs.readFileSync(path.resolve(__dirname,"../src/content.jsx"),"utf8").includes("Unsplash License")) {
      await click("footer .coastal-summary");
      await until(()=>ev("document.querySelector('footer .coastal-summary').getAttribute('aria-expanded')==='true' && document.querySelectorAll('.photo-credits a').length===5"),"visible source credits");
    }
    await metrics(1440,900);await ev("document.querySelector('.resources').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("desktop-resources");
    assert.equal(await ev("document.querySelector('meta[name=robots]')?.content || null"),expectedRobots);
    assert(await ev("document.querySelector('footer .disclosure').textContent.includes('ST46588') && !document.querySelector('#privacy').textContent.includes('GitHub Pages') && !document.querySelector('#privacy').textContent.includes('Logo and portrait') && document.querySelector('#privacy').textContent.includes('personalized quote')"));
    assert.deepEqual(exceptions,[]);assert.deepEqual(badResponses,[]);
    console.log(JSON.stringify({url,desktop,mobile,desktopCategoryY,mobileCategoryY,desktopQuote,mobileQuote,narrowQuote,narrowWidth:narrow.width,quoteDraftVerified:true,keyboardVerified:true,invalidFieldsRejected:true,openToIdeasVerified:true,contactFallbackVerified:true,placeholderLinksSafe:true,photoCreditsVerified:true,editorialLayoutVerified:true,visitorActionsVerified:true,heroPreloadVerified:true,saveFilterCompareShareVerified:true,errors:exceptions,badResponses},null,2));
  } finally {
    if(ws)ws.close();
    child.kill();
    if(local)local.server.close();
    await sleep(350);
    await fsp.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150}).catch(()=>{});
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
