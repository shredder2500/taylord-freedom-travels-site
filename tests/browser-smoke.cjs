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
  const prefix=process.env.TEST_BASE_PATH||"/";
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,"http://localhost");
    const pathname=decodeURIComponent(url.pathname); if(!pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
    let rel=pathname.slice(prefix.length); if(!rel||rel.endsWith("/"))rel+="index.html";
    const file=path.resolve(root,rel);
    if (!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {res.writeHead(404,{"Content-Type":"text/html; charset=utf-8"});const fallback=path.resolve(root,"404.html");if(fs.existsSync(fallback))fs.createReadStream(fallback).pipe(res);else res.end();return;}
    res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  return {server,url:"http://127.0.0.1:"+server.address().port+prefix};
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
    const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const sid=++id;pending.set(sid,{resolve,reject});ws.send(JSON.stringify({id:sid,method,params,...(sessionId?{sessionId}:{})}));});
    async function ev(expression){
      const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
      if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
      return r.result.value;
    }
    const press=async (key,code,vk,modifiers=0)=>{await call("Input.dispatchKeyEvent",{type:"keyDown",key,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,modifiers,...(key==="Enter"?{text:"\r",unmodifiedText:"\r"}:{})});await call("Input.dispatchKeyEvent",{type:"keyUp",key,code,windowsVirtualKeyCode:vk,nativeVirtualKeyCode:vk,modifiers});};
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
    async function tap(sel,hitSelector=sel) {
      const p=await until(()=>ev("(async()=>{const e=document.querySelector("+JSON.stringify(sel)+");const target=document.querySelector("+JSON.stringify(hitSelector)+");if(!e||!target)return null;e.scrollIntoView({block:'center',behavior:'instant'});const frame=()=>new Promise(r=>requestAnimationFrame(r));const point=()=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);return x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&target.contains(hit)?{x,y,hit}:null};await frame();const a=point();await frame();const b=point();return a&&b&&a.x===b.x&&a.y===b.y&&a.hit===b.hit?{x:b.x,y:b.y}:null})()"),"stable touch target visible: "+sel);
      await call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[p]});
      await call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    }
    async function shortlistWitness(action, name) {
      const state=(count,ids,pressed)=>until(()=>ev("document.querySelector('#saved-count').textContent==="+JSON.stringify(String(count))+" && document.querySelector('.shortlist-filter').getAttribute('aria-pressed')==="+JSON.stringify(String(pressed))+" && JSON.stringify([...document.querySelectorAll('.destination:not([hidden])')].map(c=>c.dataset.id))==="+JSON.stringify(JSON.stringify(ids))),"shortlist state: "+name+" count "+count+" filter "+pressed);
      const all=["ocean","river","yacht","resort","couples","hawaii","alaska","europe"];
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
    const verifyModalPrimaryRing=async()=>{await press("Tab","Tab",9);await ev("document.querySelector('#trip-form button[type=submit]').focus()");await until(()=>ev("(()=>{const e=document.querySelector('#trip-form button[type=submit]'),s=getComputedStyle(e),r=e.getBoundingClientRect(),b=document.querySelector('#planner .dialog-body').getBoundingClientRect(),d=parseFloat(s.outlineOffset)+parseFloat(s.outlineWidth),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return e===document.activeElement&&e.matches(':focus-visible')&&s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=3&&s.outlineColor==='rgb(255, 255, 255)'&&d<0&&r.left-d>=b.left&&r.right+d<=b.right&&r.top-d>=b.top&&r.bottom+d<=b.bottom&&(hit===e||e.contains(hit))&&document.querySelector('#planner .dialog-body').scrollWidth<=document.querySelector('#planner .dialog-body').clientWidth+1})()"),"modal primary focus ring completely visible and center hittable");};
    const quoteMetrics=()=>ev("(()=>{const p=document.querySelector('#planner').getBoundingClientRect(),f=document.querySelector('#trip-form').getBoundingClientRect(),b=document.querySelector('#trip-form button[type=submit]').getBoundingClientRect();return {viewport:innerHeight,paperHeight:p.height,formHeight:f.height,submitTop:b.top,submitBottom:b.bottom,moreExpanded:document.querySelector('#quote-more-summary').getAttribute('aria-expanded')}})()");
    const ready=()=>until(()=>ev("document.readyState==='complete' && document.querySelectorAll('.destination').length===8 && document.fonts.status==='loaded'"),"document and Montserrat loaded");
    const {servicePath,serviceRoutes}=await import("../src/service-routes.js");
    const expectedRobots=fs.readFileSync(path.resolve(root,"index.html"),"utf8").match(/<meta name="robots" content="([^"]+)"/)?.[1];
    const {trips}=await import("../src/trips.js");
    const {siteLinks, socialLinks, inquiryFor, verifiedHttps, testimonialEmail}=await import("../src/site-config.js");
    const {photoVariants,previewPhotoOmissions}=await import("../src/photo-variants.js");
    async function verifyExternalClick(selector,expectedHref) {
      await ev("window.__verifiedExternalClick=null;document.addEventListener('click',e=>{const a=e.target.closest('a');if(a?.href==="+JSON.stringify(expectedHref)+"){window.__verifiedExternalClick={href:a.href,trusted:e.isTrusted};e.preventDefault();e.stopImmediatePropagation();}},{capture:true,once:true})");
      await pointer(selector);
      await until(()=>ev("window.__verifiedExternalClick?.trusted===true && window.__verifiedExternalClick.href==="+JSON.stringify(expectedHref)),"trusted external link click intercepted: "+selector);
    }
    const serviceReady=async id=>{
      const expected=new URL(servicePath(id),url).href;
      await until(()=>ev("location.href==="+JSON.stringify(expected)+" && document.readyState==='complete' && document.querySelector('#service-title')?.textContent==="+JSON.stringify(trips[id].name)+" && document.fonts.status==='loaded'"),"service page loaded: "+id);
      const mediaCheck=previewPhotoOmissions.includes(id)?"!document.querySelector('.service-image')":"Boolean(document.querySelector('.service-image img')?.complete && document.querySelector('.service-image img').naturalWidth>0)";
      await until(()=>ev("document.querySelectorAll('h1').length===1 && !document.querySelector('[role=dialog]') && document.querySelectorAll('.service-planning-grid section').length===3 && "+mediaCheck+" && document.documentElement.scrollWidth<=innerWidth"),"service content and responsive media ready");
      const crm=inquiryFor(id);
      if(crm) {
        assert.equal(await ev("document.querySelector('#detail-plan').href"),crm);
        assert.equal(await ev("document.querySelector('header .nav-cta').href"),crm);
        assert(await ev("document.querySelector('#detail-plan').target==='_blank' && document.querySelector('#detail-plan').rel.includes('noopener') && Boolean(document.querySelector('#detail-plan-email'))"));
      }
      const supplier=id==="yacht"?verifiedHttps(siteLinks.ritzCarltonYachtCollection):id==="river"?verifiedHttps(siteLinks.amaWaterways):null;
      assert.equal(await ev("document.querySelector('.service-supplier a')?.href||null"),supplier);
      if(supplier===null)assert(await ev("!document.querySelector('.service-supplier') && !/link coming soon/i.test(document.body.innerText)"),"unconfigured supplier section must be completely absent");
      if(!previewPhotoOmissions.includes(id)){const asset=await ev("new URL(document.querySelector('.service-image img').currentSrc).pathname.split('/').pop()");assert(photoVariants[id].includes(asset));}
      else assert(await ev("!document.querySelector('.service-image')"));
      assert(await ev("document.title.includes("+JSON.stringify(trips[id].name)+") && Boolean(document.querySelector('footer a[href^=mailto]')) && document.querySelector('.service-contact a').getAttribute('href')==='tel:+16562253636' && document.querySelector('.service-contact').textContent.includes('Prefer a phone call?') && !document.querySelector('.service-contact a[href^=mailto]')"));
      assert(await ev("document.querySelector('.service-breadcrumb a').getBoundingClientRect().height>=44 && document.querySelector('.service-breadcrumb').getBoundingClientRect().top<innerHeight"));
      assert(await ev("(()=>{const heart=document.querySelector('.service-heading .service-save'),r=heart.getBoundingClientRect();return heart.tagName==='BUTTON' && heart.hasAttribute('aria-pressed') && Boolean(heart.getAttribute('aria-label')) && r.width>=44 && r.height>=44 && r.right<=innerWidth && !heart.closest('.service-actions') && !document.querySelector('.service-actions .shortlist-filter')})()"),"service heart is separate from primary actions, labeled and at least 44px");
      assert(await ev("![...document.querySelectorAll('.service-page')].some(e=>e.textContent.includes('Example concept'))"));
    };
    const backHome=async()=>{
      const history=await call("Page.getNavigationHistory");
      await call("Page.navigateToHistoryEntry",{entryId:history.entries[history.currentIndex-1].id});
      await ready();
    };
    const metrics=(width,height,mobile=false)=>call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
    const plannerFocus=()=>ev("(()=>{const a=document.activeElement,b=document.querySelector('#planner .dialog-body'),r=a.getBoundingClientRect(),v=b.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {id:a.id,name:a.name,text:a.getAttribute('aria-label')||a.textContent?.trim().slice(0,90),role:a.getAttribute('role')||a.tagName,contained:Boolean(a.closest('#planner')),inside:a.closest('.dialog-toolbar')!==null||((r.top+r.bottom)/2>=v.top-1&&(r.top+r.bottom)/2<=v.bottom+1),hittable:Boolean(a===hit||a.contains(hit)||a.closest('label')?.contains(hit)),rect:[r.top,r.bottom],body:[v.top,v.bottom],scrollTop:b.scrollTop,hitTarget:hit?.id||hit?.getAttribute('aria-label')||hit?.tagName||null}})()");
    async function rapidOptionalKeyboard(width) {
      const expectFocus=async(selector,motion,stage)=>{
        const focus=await plannerFocus();
        assert(await ev("document.activeElement.matches("+JSON.stringify(selector)+")")&&focus.contained&&focus.inside&&focus.hittable,JSON.stringify({width,motion,stage,...focus}));
      };
      for(const motion of ["no-preference","reduce"]){
        await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:motion}]});
        await ev("document.querySelector('#quote-more-summary').focus()");
        await press("Enter","Enter",13);await press("Tab","Tab",9);
        await expectFocus("#quote-occasion",motion,"immediate open and Tab");
        await call("Input.insertText",{text:"Keyboard witness"});
        await ev("document.querySelector('#quote-more-summary').focus()");
        await press("Enter","Enter",13);await press("Tab","Tab",9);
        await expectFocus("#trip-form button[type=submit]",motion,"immediate collapse and Tab");
        await until(()=>ev("!document.querySelector('#quote-occasion')"),"collapsed fields removed");
        await ev("document.querySelector('#quote-more-summary').focus()");
        await press("Enter","Enter",13);await press("Tab","Tab",9);
        await expectFocus("#quote-occasion",motion,"immediate reopen and Tab");
        assert.equal(await ev("document.querySelector('#quote-occasion').value"),"Keyboard witness");
        await ev("document.querySelector('#quote-occasion').select()");await press("Backspace","Backspace",8);
        assert.equal(await ev("document.querySelector('#quote-occasion').value"),"");
        await ev("document.querySelector('#quote-more-summary').focus()");
        await press("Enter","Enter",13);await press("Tab","Tab",9,8);
        await expectFocus("#quote-email",motion,"immediate collapse and Shift+Tab");
        await until(()=>ev("!document.querySelector('#quote-occasion')"),"collapsed fields removed after reverse Tab");
        console.log("Rapid optional open/collapse/reopen keyboard, "+width+"px "+motion+": visible forward and reverse targets, preserved then cleared field value.");
      }
      await call("Emulation.setEmulatedMedia",{features:[]});
    }
    const dims=()=>ev("({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,grid:getComputedStyle(document.querySelector('.destinations')).gridTemplateColumns,overflow:getComputedStyle(document.querySelector('.destinations')).overflowX,cards:[...document.querySelectorAll('.destination:not([hidden])')].map(c=>({title:c.querySelector('h3').textContent,titleSize:parseFloat(getComputedStyle(c.querySelector('h3')).fontSize),tagSize:parseFloat(getComputedStyle(c.querySelector('.card-description')).fontSize),imageHeight:c.querySelector('.card-photo').getBoundingClientRect().height,top:c.getBoundingClientRect().top})),font:getComputedStyle(document.body).fontFamily,loaded:document.fonts.check('700 22px Montserrat'),portrait:document.querySelector('.advisor-portrait img').complete})");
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
    await call("Network.setBlockedURLs",{urls:["*/assets/main-*.js"]});
    await call("Page.navigate",{url});
    await until(()=>ev("document.readyState==='complete' && Boolean(document.querySelector('.contact-fallback a[href^=mailto]'))"),"bundle-load failure contact fallback");
    assert(await ev("!document.querySelector('.destination')"));
    await call("Network.setBlockedURLs",{urls:[]});
    await metrics(1440,900);await call("Page.navigate",{url});await ready();
    await until(()=>ev("[...document.images].filter(i=>i.loading!=='lazy').every(i=>i.complete && i.naturalWidth>0)"),"hero and brand image loaded");
    const expected=process.env.CRM_TEST_URL||verifiedHttps(siteLinks.inquiryForm);
    const heroEmail=expected?".hero .quote-email-fallback":".hero .primary";
    const detailEmail=expected?"#detail-plan-email":"#detail-plan";
    if (expected) {
      const directSelectors=[".hero .primary","header .nav-cta",".advisor .primary",".closing .primary"];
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
      await pointer('[data-id="river"] .card-photo img');await serviceReady("river");
      assert.equal(await ev("document.querySelector('#detail-plan').href"),inquiryFor("river"));
      assert(await ev("Boolean(document.querySelector('#detail-plan-email'))"));
      await backHome();
      await pointer('[data-id="ocean"] .save');await pointer('[data-id="river"] .save');await click("[data-compare]");
      await until(()=>ev("document.querySelectorAll('#comparison .comparison-card').length===2"),"comparison");
      assert(await ev("[...document.querySelectorAll('#comparison .comparison-card a')].every(a=>a.href==="+JSON.stringify(inquiryFor("river"))+")"));
      assert.deepEqual(exceptions,[]);assert.deepEqual(badResponses,[]);
      await click("#comparison .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"comparison closes");
      await ev("localStorage.clear()");await call("Page.reload");await ready();
      console.log("Verified exact direct CRM destination; external navigation prevented.");
    }
    const desktop=await dims();
    assert(await ev("getComputedStyle(document.querySelector('.hero')).gridTemplateColumns.split(' ').length===2 && parseFloat(getComputedStyle(document.querySelector('#hero-title')).fontSize)<=60 && document.querySelector('.hero-image').getBoundingClientRect().left>document.querySelector('.hero-copy').getBoundingClientRect().right"));
    assert(await ev("document.querySelectorAll('.process-steps li').length===3 && [...document.querySelectorAll('.process-steps li')].every(li=>li.getBoundingClientRect().height>60)"));
    assert(await ev("[...document.querySelectorAll('.save')].every(b=>b.getBoundingClientRect().width>=44&&b.getBoundingClientRect().height>=44)"));
    const desktopCategoryY=await ev("({section:document.querySelector('#discover').getBoundingClientRect().top+scrollY,firstCard:document.querySelector('.destination').getBoundingClientRect().top+scrollY})");assert(desktopCategoryY.firstCard<820);
    assert(await ev("document.querySelector('.hero-image img').currentSrc.endsWith('.webp') && document.querySelector('.brand-logo').currentSrc.endsWith('.webp')"));
    assert(await ev("(()=>{const preload=document.querySelector('link[rel=preload][as=image]'),img=document.querySelector('.hero-image img'),entries=performance.getEntriesByType('resource').filter(e=>e.name.includes('/beach-'));return preload.getAttribute('imagesrcset')===img.getAttribute('srcset')&&preload.getAttribute('imagesizes')===img.getAttribute('sizes')&&entries.length===1&&entries[0].name===img.currentSrc})()"));
    assert(await ev("document.querySelectorAll('.MuiCard-root.destination').length===8  && document.querySelectorAll('.MuiAccordionSummary-root').length>0"));
    await ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].focus()");
    await press("Enter","Enter",13);
    await until(()=>ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].getAttribute('aria-expanded')==='true'"),"keyboard accordion expands");
    await press("Enter","Enter",13);
    await until(()=>ev("document.querySelectorAll('.MuiAccordionSummary-root')[1].getAttribute('aria-expanded')==='false'"),"keyboard accordion collapses");
    await ev("window.scrollTo({top:0,behavior:'instant'})");
    assert.equal(desktop.cards.length,8);assert(desktop.cards.every(c=>c.titleSize>c.tagSize&&c.imageHeight<=221));assert(desktop.scrollWidth<=desktop.width);assert(desktop.font.includes("Montserrat")&&desktop.loaded);
    await shot("desktop-home");
    await shortlistWitness(pointer,"desktop-shortlist");
    await ev("document.querySelector('.shortlist-filter').focus()");await press("Enter","Enter",13);
    await until(()=>ev("document.querySelector('.shortlist-filter').getAttribute('aria-pressed')==='true' && Boolean(document.querySelector('.shortlist-empty'))"),"keyboard opens shortlist");
    await press("Enter","Enter",13);await until(()=>ev("document.querySelector('.shortlist-filter').getAttribute('aria-pressed')==='false'"),"keyboard returns to all trips");
    await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(350);
    await shot("desktop-categories");
    assert.equal((await dims()).cards.length,8);
    assert(await ev("document.querySelector('[data-compare]').disabled && document.querySelector('[data-share]').disabled && document.querySelector('#share-output').hidden"));
    await ev("window.addEventListener('pageshow',e=>window.__homeBackPersisted=e.persisted)");
    await pointer('[data-id="ocean"] .card-photo img');await serviceReady("ocean");await shot("service-ocean-desktop");
    await pointer(".service-heading .service-save");await until(()=>ev("document.querySelector('.service-heading .service-save').getAttribute('aria-pressed')==='true'"),"service save toggles");await shot("service-ocean-saved-desktop");
    await backHome();
    await until(()=>ev("document.querySelector('#saved-count').textContent==='1' && document.querySelector('[data-id=ocean] .save').getAttribute('aria-pressed')==='true'"),"native Back restores service save on home");
    const homeBackPersisted=await ev("window.__homeBackPersisted===true");
    const history=await call("Page.getNavigationHistory");
    await call("Page.navigateToHistoryEntry",{entryId:history.entries[history.currentIndex+1].id});await serviceReady("ocean");
    await until(()=>ev("document.querySelector('.service-heading .service-save').getAttribute('aria-pressed')==='true'"),"native Forward preserves service save");
    await pointer(".service-heading .service-save");await until(()=>ev("document.querySelector('.service-heading .service-save').getAttribute('aria-pressed')==='false'"),"service removal toggles");
    await backHome();await until(()=>ev("document.querySelector('#saved-count').textContent==='0' && document.querySelector('[data-id=ocean] .save').getAttribute('aria-pressed')==='false'"),"second native Back restores removal on home");
    // A second actual Chrome tab changes localStorage through its visible heart;
    // the original home tab receives the storage event rather than reloading.
    const {targetId:secondTab}=await call("Target.createTarget",{url:new URL(servicePath("river"),url).href});
    try{
      const {sessionId:secondSession}=await call("Target.attachToTarget",{targetId:secondTab,flatten:true});
      const secondEv=async expression=>(await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true},secondSession)).result.value;
      await until(()=>secondEv("document.querySelector('#service-title')?.textContent==='River cruises'"),"second service tab loaded");
      const point=await secondEv("(()=>{const e=document.querySelector('.service-heading .service-save');e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
      await call("Input.dispatchMouseEvent",{type:"mousePressed",...point,button:"left",clickCount:1},secondSession);
      await call("Input.dispatchMouseEvent",{type:"mouseReleased",...point,button:"left",clickCount:1},secondSession);
      await until(()=>secondEv("document.querySelector('.service-heading .service-save').getAttribute('aria-pressed')==='true'"),"second tab saved River");
      await until(()=>ev("document.querySelector('#saved-count').textContent==='1' && document.querySelector('[data-id=river] .save').getAttribute('aria-pressed')==='true'"),"home updates from second tab storage event");
      await call("Target.activateTarget",{targetId:pages.find(p=>p.type==="page").id});
      await pointer('[data-id="ocean"] .save');
      await until(()=>ev("document.querySelector('#saved-count').textContent==='2' && JSON.parse(localStorage.getItem('tft-saved-categories-v1')).includes('river')"),"first tab write keeps latest second-tab save");
      await pointer('[data-id="ocean"] .save');await pointer('[data-id="river"] .save');
      await until(()=>ev("document.querySelector('#saved-count').textContent==='0'"),"remove temporary cross-tab saves");
      await until(()=>secondEv("document.querySelector('.service-heading .service-save').getAttribute('aria-pressed')==='false'"),"second tab receives removal");
    } finally {await call("Target.closeTarget",{targetId:secondTab});}
    await pointer('[data-id="river"] h3');await serviceReady("river");await backHome();
    // Every public route is a static HTML file, directly openable and refreshable.
    for(const id of Object.keys(serviceRoutes)){
      await call("Page.navigate",{url:new URL(servicePath(id),url).href});await serviceReady(id);
      await call("Page.reload");await serviceReady(id);
      if(inquiryFor(id))await verifyExternalClick("#detail-plan",inquiryFor(id));
      if(id==="yacht" && verifiedHttps(siteLinks.ritzCarltonYachtCollection))await verifyExternalClick(".service-supplier a",verifiedHttps(siteLinks.ritzCarltonYachtCollection));
      assert.equal(await ev("document.querySelector('meta[name=robots]').content"),expectedRobots);
      await shot("service-direct-"+id);
    }
    await pointer(".service-breadcrumb a");await ready();
    await pointer('[data-id="river"] .save');
    await until(()=>ev("document.querySelector('#saved-count').textContent==='1' && !document.querySelector('[role=dialog]')"),"favorite independent of stretched card action");
    assert(await ev("document.querySelector('[data-compare]').disabled && !document.querySelector('[data-share]').disabled"));
    await click('[data-share]');await until(()=>ev("!document.querySelector('#share-output').hidden && document.querySelector('#share-text').value.includes('River cruises')"),"one saved idea can be shared");
    assert((await ev("document.querySelector('#share-text').value")).includes(new URL(servicePath("river"),url).href));
    await click('#copy-share');await until(()=>ev("document.querySelector('#copy-share').textContent!=='Copy shortlist'"),"copy action feedback");
    await pointer('[data-id="ocean"] .save');
    await until(()=>ev("!document.querySelector('[data-compare]').disabled && document.querySelector('#copy-share').textContent==='Copy shortlist' && document.querySelector('#share-text').value.includes('Ocean cruises')"),"two saved ideas can be compared and copy feedback resets");
    await click('[data-compare]');
    await until(()=>ev("document.querySelectorAll('#comparison .comparison-card').length===2 && document.querySelector('#comparison-copy').textContent.includes('River cruises') && document.querySelector('.comparison-card dl').textContent.includes('Ship and itinerary')"),"useful two-item comparison");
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
    await until(()=>ev("document.activeElement===document.querySelector('#plan-title')"),"desktop quote title focus before rapid keyboard");
    const desktopQuote=await quoteMetrics();assert(desktopQuote.formHeight<760);await shot("desktop-planner");await rapidOptionalKeyboard(1440);
    await click("#trip-form button[type=submit]");
    await until(()=>ev("!document.querySelector('#trip-result').hidden"),"undecided desktop traveler can preview without destination");
    assert(decodeURIComponent(await ev("document.querySelector('#email-draft').getAttribute('href')")).includes("Open to suggestions"));
    await click("#planner .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"closes open-to-ideas quote");
    await until(()=>ev("document.activeElement.matches("+JSON.stringify(heroEmail)+")"),"homepage planning opener restored before keyboard navigation");
    await ev("document.querySelector('[data-detail=river]').focus()");await press("Enter","Enter",13);await serviceReady("river");
    await until(()=>ev("document.querySelector('#detail-plan').getBoundingClientRect().bottom<=innerHeight"),"service quote action visible without scroll");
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
    // Ordinary clipboard action must announce from the visible accessibility tree
    // inside the MUI modal, not only from its aria-hidden background root.
    await pointer("#copy-quote");
    const copyStatus=await until(()=>ev("(()=>{const local=document.querySelector('#dialog-status'),global=document.querySelector('#site-status');return local?.textContent && /^(Copied to clipboard|Text selected)/.test(local.textContent) && local.closest('[role=dialog]') && !local.closest('[aria-hidden=true]') && global.textContent==='' && local.getAttribute('aria-live')==='polite' ? local.textContent : false})()"),"quote copy announced within active dialog");
    const dom=await call("DOM.getDocument");
    const statusSelector=await call("DOM.querySelector",{nodeId:dom.root.nodeId,selector:"#dialog-status"});
    const statusNode=await call("DOM.describeNode",{nodeId:statusSelector.nodeId});
    const ax=await call("Accessibility.getPartialAXTree",{backendNodeId:statusNode.node.backendNodeId,fetchRelatives:true});
    const axStatus=ax.nodes.find(n=>n.backendDOMNodeId===statusNode.node.backendNodeId);
    assert(axStatus && !axStatus.ignored && axStatus.role.value==="status" && axStatus.properties.some(p=>p.name==="live"&&p.value.value==="polite"),"active dialog status exposed to accessibility API");
    assert(ax.nodes.some(n=>!n.ignored&&n.role.value==="StaticText"&&n.name.value===copyStatus),"actual copied or selected text present in AX tree");
    console.log("Verified active dialog clipboard status in Chrome AX:",copyStatus);
    assert.deepEqual(await ev("Object.keys(localStorage).sort()"),["tft-saved-categories-v1"]);
    await click('#edit-quote');assert(await ev("!document.querySelector('#trip-form').hidden"));
    await click('#planner .close');await until(()=>ev("!document.querySelector('[role=dialog]')"),"dialog closes");
    await backHome();await metrics(390,844,true);await call("Page.reload");await ready();const mobile=await dims();
    const mobileCategoryY=await ev("({section:document.querySelector('#discover').getBoundingClientRect().top+scrollY,firstCard:document.querySelector('.destination').getBoundingClientRect().top+scrollY})");assert(mobileCategoryY.section<844);assert(mobileCategoryY.firstCard<=820);
    const mobileFirstTitleY=await ev("document.querySelector('.destination h3').getBoundingClientRect().top+scrollY");assert(mobileFirstTitleY<=844);assert(await ev("document.querySelector('.destination h3').getBoundingClientRect().bottom+scrollY<=844"));
    assert(await ev("document.querySelector('[data-id=couples]').getBoundingClientRect().width > document.querySelector('[data-id=ocean]').getBoundingClientRect().width*1.8 && document.querySelector('[data-id=couples] .card-copy').getBoundingClientRect().left>document.querySelector('[data-id=couples] .card-photo').getBoundingClientRect().left"));
    assert(await ev("[...document.querySelectorAll('.save')].every(b=>b.getBoundingClientRect().width>=44&&b.getBoundingClientRect().height>=44)"));
    assert.equal(mobile.cards.length,8);assert(mobile.scrollWidth<=mobile.width);assert(mobile.cards.every(c=>c.imageHeight<=161&&c.titleSize>c.tagSize));assert(new Set(mobile.cards.map(c=>Math.round(c.top))).size>=3);
    await ev("window.scrollTo({top:0,behavior:\"instant\"})");await sleep(150);await shot("mobile-home");
    assert(await ev("document.querySelector('footer .footer-top > a.text-link').getBoundingClientRect().height>=44 && [...document.querySelectorAll('footer .footer-contact a')].every(a=>a.getBoundingClientRect().height>=44) && !/maximum-scale|user-scalable/i.test(document.querySelector('meta[name=viewport]').content)"));
    await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});assert(await ev("getComputedStyle(document.documentElement).scrollBehavior==='auto' && parseFloat(getComputedStyle(document.querySelector('.primary')).transitionDuration)===0"));await call("Emulation.setEmulatedMedia",{features:[]});
    const menuClosedGlyph=await ev("document.querySelector('.menu span').textContent");
    await click(".menu");assert.equal(await ev("document.querySelector('.menu').getAttribute('aria-expanded')"),"true");assert.notEqual(await ev("document.querySelector('.menu span').textContent"),menuClosedGlyph);
    await pointer("header .brand");await until(()=>ev("location.hash==='#home' && document.querySelector('.menu').getAttribute('aria-expanded')==='false'"),"brand closes mobile nav");await click(".menu");
    await click('nav a[href="#discover"]');assert.equal(await ev("document.querySelector('.menu').getAttribute('aria-expanded')"),"false");
    await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(350);await shot("mobile-categories");
    await pointer('[data-id="couples"] h3');await serviceReady("couples");await shot("service-couples-mobile");await click(detailEmail);assert.equal(await ev("document.querySelector('#trip-form').elements.style.value"),"Couples’ escape");await shot("mobile-planner");
    await until(()=>ev("document.activeElement.id==='plan-title'"),"planner title focus");
    const mobileQuote=await quoteMetrics();assert(mobileQuote.formHeight<760);assert(mobileQuote.submitBottom<=844);assert.equal(mobileQuote.moreExpanded,"false");
    await shot("mobile-planner");
    await verifyModalPrimaryRing();await shot("mobile-planner-focus-ring");
    await click("#quote-more-summary");await until(()=>ev("Boolean(document.querySelector('#quote-budget'))"),"mobile extra details expand");
    await until(()=>ev("(()=>{const p=document.querySelector('#planner .dialog-body');return p.scrollHeight-p.clientHeight>100&&document.querySelector('#quote-more-summary').getAttribute('aria-expanded')==='true'})()"),"optional details finish expanding to scrollable height");
    await until(async()=>{
      await ev("document.querySelector('#planner .dialog-body').scrollTop=document.querySelector('#planner .dialog-body').scrollHeight");
      await sleep(100);
      return ev("(()=>{const p=document.querySelector('#planner').getBoundingClientRect(),c=document.querySelector('#planner .close').getBoundingClientRect(),b=document.querySelector('#planner .dialog-body').getBoundingClientRect();return c.top>=p.top&&c.bottom<=b.top&&c.height>=44&&document.querySelector('#planner .dialog-body').scrollTop>50})()");
    },"scrolled dialog close remains inside paper");
    assert(await ev("(()=>{const p=document.querySelector('#planner').getBoundingClientRect(),c=document.querySelector('#planner .close').getBoundingClientRect(),b=document.querySelector('#planner .dialog-body').getBoundingClientRect();return c.top>=p.top&&c.bottom<=b.top&&c.height>=44&&document.querySelector('#planner .dialog-body').scrollTop>50})()"));
    assert(await ev("[...document.querySelectorAll('#trip-form input:not([type=checkbox]):not([type=hidden]), #trip-form select, #trip-form textarea:not([aria-hidden=true])')].every(e=>parseFloat(getComputedStyle(e).fontSize)>=16) && document.querySelector('#trip-form input[type=email]').spellcheck===false && document.querySelector('#trip-form input[type=email]').autocomplete==='email' && document.querySelector('#trip-form input[name=name]').autocomplete==='name' && document.querySelector('#trip-form input[name=destination]').autocomplete==='off' && getComputedStyle(document.querySelector('#planner .dialog-body')).overscrollBehaviorY==='contain' && getComputedStyle(document.documentElement).overscrollBehaviorY==='auto'"));
    assert(await ev("document.querySelector('#trip-form .check-label').getBoundingClientRect().height>=44"));
    await shot("mobile-planner-sticky-close");
    await pointer("#planner .close",false);await until(()=>ev("!document.querySelector('[role=dialog]')"),"scrolled close is clickable");await backHome();
    await click(heroEmail);await until(()=>ev("document.querySelector('#trip-form').elements.style.value==='Open to ideas'"),"mobile quote defaults to ideas");await until(()=>ev("document.activeElement===document.querySelector('#plan-title')"),"mobile quote title focus");await rapidOptionalKeyboard(390);
    await click("#trip-form button[type=submit]");await until(()=>ev("!document.querySelector('#trip-result').hidden"),"undecided mobile traveler can preview");
    assert(decodeURIComponent(await ev("document.querySelector('#email-draft').getAttribute('href')")).includes("Open to suggestions"));
    await click("#planner .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"mobile quote closes");
    await metrics(320,720,true);await sleep(150);const narrow=await dims();assert(narrow.scrollWidth<=narrow.width);assert.equal(narrow.cards.length,8);await ev("window.scrollTo({top:0,behavior:'instant'})");await sleep(150);await shot("narrow-home");await ev("document.querySelector('#discover').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("narrow-categories");
    await call("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:1});await tap('[data-id="ocean"] .card-photo img','[data-detail="ocean"]');await serviceReady("ocean");await shot("service-ocean-narrow");await tap(".service-heading .service-save");await until(()=>ev("document.querySelector('.service-save').getAttribute('aria-pressed')==='true'"),"narrow service heart saves");await shot("service-ocean-saved-narrow");await tap(".service-heading .service-save");await until(()=>ev("document.querySelector('.service-save').getAttribute('aria-pressed')==='false'"),"narrow service heart removes");await tap(".service-breadcrumb a");await ready();await call("Emulation.setTouchEmulationEnabled",{enabled:false});
    await click(heroEmail);await until(()=>ev("document.activeElement===document.querySelector('#plan-title') && Boolean(document.querySelector('#planner'))"),"narrow quote opens and intended title receives focus");
    const narrowQuote=await quoteMetrics();assert(narrowQuote.formHeight<760);await shot("narrow-planner");await verifyModalPrimaryRing();await shot("narrow-planner-focus-ring");await rapidOptionalKeyboard(320);
    const narrowFocus=()=>ev("(()=>{const a=document.activeElement,b=document.querySelector('#planner .dialog-body'),r=a.getBoundingClientRect(),v=b.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {id:a.id,name:a.name,text:a.getAttribute('aria-label')||a.textContent?.trim().slice(0,90),role:a.getAttribute('role')||a.tagName,contained:Boolean(a.closest('#planner')),inside:a.closest('.dialog-toolbar')!==null||((r.top+r.bottom)/2>=v.top-1&&(r.top+r.bottom)/2<=v.bottom+1),hittable:Boolean(a===hit||a.contains(hit)||a.closest('label')?.contains(hit)),label:a.tagName,rect:[r.top,r.bottom],body:[v.top,v.bottom],scrollTop:b.scrollTop,hitTarget:hit?.id||hit?.getAttribute('aria-label')||hit?.tagName||null}})()");
    for(const motion of ["no-preference","reduce"]){
      await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:motion}]});
      await pointer("#quote-more-summary");
      assert(await ev("document.activeElement===document.querySelector('#quote-more-summary')"),"optional summary receives focus");
      // One immediate native Tab after opening: do not wait out an animation
      // that could expose visually collapsed but focusable form controls.
      await press("Tab","Tab",9);const first=await narrowFocus();assert(first.name==="occasion"&&first.contained&&first.inside&&first.hittable,JSON.stringify({motion,first}));
      await until(()=>ev("(async()=>{const p=document.querySelector('#quote-more-content'),c=p?.closest('.MuiCollapse-root');if(!c||document.querySelector('#quote-more-summary').getAttribute('aria-expanded')!=='true')return false;const height=()=>c.getBoundingClientRect().height;const frame=()=>new Promise(requestAnimationFrame);const a=height();await frame();const b=height();await frame();return a>0&&Math.abs(a-b)<.5&&Math.abs(b-height())<.5&&height()>=c.scrollHeight-2&&getComputedStyle(c).transitionDuration==='0s'&&!c.getAnimations({subtree:true}).some(x=>x.playState==='running')})()"),"optional panel fully expanded with no height transition: "+motion);
      await ev("document.querySelector('#quote-style').focus()");
      const narrowFocused=[];for(let i=0;i<15;i++){await press("Tab","Tab",9);const focus=await narrowFocus();assert(focus.contained&&focus.inside&&focus.hittable,JSON.stringify({motion,tab:i,focus}));narrowFocused.push(focus.name||focus.id)}
      assert(narrowFocused.includes("priorities"));await pointer("#quote-more-summary");await until(()=>ev("!document.querySelector('#quote-priorities')"),"optional details collapsed: "+motion);
      console.log("Optional planner rapid keyboard traversal: "+motion+", first visible target "+first.name+", all 15 focus centers hit.");
    }
    await call("Emulation.setEmulatedMedia",{features:[]});
    await ev("document.querySelector('#planner .close').focus()");await press("Tab","Tab",9,8);await until(()=>ev("document.activeElement===document.querySelector('#trip-form button[type=submit]')"),"reverse Tab wraps from quote close to last control");const wrappedQuote=await narrowFocus();assert(wrappedQuote.contained&&wrappedQuote.inside&&wrappedQuote.hittable,JSON.stringify(wrappedQuote));await press("Tab","Tab",9);await until(()=>ev("document.activeElement===document.querySelector('#planner .close')"),"forward Tab wraps to quote close");await press("Escape","Escape",27);await until(()=>ev("!document.querySelector('[role=dialog]') && document.activeElement.matches("+JSON.stringify(heroEmail)+")"),"Escape closes quote and restores opener");await pointer(heroEmail);await until(()=>ev("document.activeElement===document.querySelector('#plan-title')"),"reopened quote title focus");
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
    const resourceLinks=Object.fromEntries(["cruiseGuide"].flatMap(k=>verifiedHttps(siteLinks[k])?[[k,verifiedHttps(siteLinks[k])]]:[]));
    assert.deepEqual(await ev("Object.fromEntries([...document.querySelectorAll('.resource-card')].map(c=>[c.dataset.resource,c.querySelector('a').href]))"),resourceLinks);
    assert(await ev("!document.querySelector('.resource-unavailable') && !/link coming soon/i.test(document.body.innerText) && document.querySelectorAll('.resources > .resource-links a').length===2"));
    if(siteLinks.cruiseGuide===null)assert(await ev("!document.querySelector('.resource-grid') && !document.querySelector('[data-resource=cruiseGuide]')"),"unconfigured cruise guide section must be completely absent");
    const actualPhotoFiles=await ev("Object.fromEntries([...document.querySelectorAll('.destination .card-photo img')].map(i=>[i.closest('.destination').dataset.id,new URL(i.currentSrc).pathname.split('/').pop()]))");
    for(const [id,file] of Object.entries(actualPhotoFiles))assert(photoVariants[id].includes(file));
    assert(await ev("[...document.querySelectorAll('.destination .card-photo img')].every(i=>i.width>0&&i.height>0&&Number(i.getAttribute('width'))>0&&Number(i.getAttribute('height'))>0&&Math.abs(Number(i.getAttribute('width'))/Number(i.getAttribute('height'))-i.naturalWidth/i.naturalHeight)<.01)"));
    assert(await ev("[...document.querySelectorAll('.card-photo img')].every(i=>i.alt.length>12)"));
    assert(await ev("!document.querySelector('.destination-interests')"));
    assert.deepEqual(await ev("Object.fromEntries([...document.querySelectorAll('.contact-links a[target=_blank]')].map(a=>[a.textContent,a.href]))"),Object.fromEntries(Object.entries(socialLinks).map(([name,url])=>[name,verifiedHttps(url)])));
    await ev("document.querySelector('.resources').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("narrow-resources");
    assert(await ev("!document.querySelector('footer .photo-credits') && !document.querySelector('footer a[href*=unsplash]') && document.querySelector('footer .footer-notice').textContent.includes('Photography is for travel inspiration')"));
    await metrics(1440,900);await ev("document.querySelector('.resources').scrollIntoView({behavior:'instant'})");await sleep(150);await shot("desktop-resources");
    assert.equal(await ev("document.querySelector('meta[name=robots]').content"),expectedRobots);
    assert(await ev("document.querySelector('footer .disclosure').textContent.includes('ST46588') && !document.querySelector('#privacy').textContent.includes('GitHub Pages') && !document.querySelector('#privacy').textContent.includes('Logo and portrait') && document.querySelector('.privacy-information').textContent.includes('No inquiry is submitted by this website itself.') && document.querySelector('footer .footer-notice').textContent.includes('personalized quote')"));
    // Two destination services are genuine routes, share the shortlist and use
    // the exact owner-supplied consultation forms. No placeholder photo.
    await call("Page.navigate",{url});await ready();
    assert.deepEqual(await ev("[...document.querySelectorAll('.destination[data-category=destination] h3')].map(e=>e.textContent)"),["Hawaii vacations","Alaska vacations","Europe & Mediterranean"]);
    assert.deepEqual(await ev("[...document.querySelectorAll('.destination .text-only-photo')].map(e=>e.closest('.destination').dataset.id)"),previewPhotoOmissions);
    assert(await ev("document.querySelectorAll('.destination .card-photo img').length===8-"+previewPhotoOmissions.length+" && Boolean(document.querySelector('[data-id=hawaii] img'))"));
    const testimonialHref=verifiedHttps(siteLinks.testimonialForm)||testimonialEmail;
    assert.equal(await ev("document.querySelector('[data-testimonial]').href"),testimonialHref);
    assert(await ev("document.querySelector('#testimonials').textContent.includes('permission to share') && !document.querySelector('#testimonials blockquote')"));
    await verifyExternalClick("[data-testimonial]",testimonialHref);
    assert.equal(inquiryFor("europe"),verifiedHttps(siteLinks.inquiryForm));
    await shot("desktop-testimonials");
    await pointer('[data-id="hawaii"] .save');await until(()=>ev("document.querySelector('#site-status[role=status][aria-live=polite]')?.textContent.includes('Hawaii vacations added') && !document.querySelector('.coastal-snackbar [role=alert]')"),"Hawaii polite notification");
    await pointer('[data-id="alaska"] .save');await until(()=>ev("document.querySelector('#site-status[role=status][aria-live=polite]')?.textContent.includes('Alaska vacations added')"),"repeated save updates polite notification");
    await pointer('[data-id="europe"] .save');await until(()=>ev("document.querySelector('#site-status[role=status][aria-live=polite]')?.textContent.includes('Europe & Mediterranean added')"),"Europe polite notification");
    await until(()=>ev("document.querySelector('#saved-count').textContent==='3'"),"save all three destinations");
    await click('[data-share]');await until(()=>ev("document.querySelector('#share-text').value.includes('Hawaii vacations') && document.querySelector('#share-text').value.includes('Alaska vacations') && document.querySelector('#share-text').value.includes('Europe & Mediterranean')"),"share all three destination URLs");
    const destinationShare=await ev("document.querySelector('#share-text').value");assert(destinationShare.includes(new URL(servicePath("hawaii"),url).href)&&destinationShare.includes(new URL(servicePath("alaska"),url).href)&&destinationShare.includes(new URL(servicePath("europe"),url).href));
    await click('[data-compare]');await until(()=>ev("document.querySelectorAll('#comparison .comparison-card').length===3 && document.querySelector('#comparison-copy').textContent.includes('Hawaii vacations') && document.querySelector('#comparison-copy').textContent.includes('Alaska vacations') && document.querySelector('#comparison-copy').textContent.includes('Europe & Mediterranean')"),"comparison includes destinations");
    await pointer("#comparison .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"close destination comparison");
    await call("Page.reload");await ready();await until(()=>ev("document.querySelector('#saved-count').textContent==='3'"),"destination shortlist persists");
    await pointer(".shortlist-filter");assert.deepEqual(await ev("[...document.querySelectorAll('.destination:not([hidden])')].map(c=>c.dataset.id)"),["hawaii","alaska","europe"]);
    await pointer('[data-id="hawaii"] .save');await pointer('[data-id="alaska"] .save');await pointer('[data-id="europe"] .save');await until(()=>ev("document.querySelector('#saved-count').textContent==='0'"),"remove destinations");
    await click(".shortlist-empty button");
    for(const [w,h,mobile] of [[1440,900,false],[390,844,true],[320,720,true]]){
      await metrics(w,h,mobile);await call("Page.navigate",{url});await ready();
      await ev("document.querySelector('.destination-heading').scrollIntoView({block:'start',behavior:'instant'})");await shot("destination-cards-"+w);
      await ev("document.querySelector('#testimonials').scrollIntoView({block:'center',behavior:'instant'})");await shot("testimonials-"+w);
      for(const id of ["hawaii","alaska","europe"]){
        await call("Page.navigate",{url:new URL(servicePath(id),url).href});await serviceReady(id);assert.equal(await ev("document.querySelector('#detail-plan').href"),inquiryFor(id));await shot(id+"-service-"+w);
      }
    }
    await metrics(1440,900);
    // Real internal navigation audit: every rendered same-origin anchor on all
    // six routes, including fragment targets after React mounts.
    const routeURLs=[url,...Object.keys(serviceRoutes).map(id=>new URL(servicePath(id),url).href)];
    const internalTargets=new Set();
    const renderedRoutes=[];
    const pageReady=()=>until(()=>ev("document.readyState==='complete' && Boolean(document.querySelector('footer')) && document.fonts.status==='loaded'"),"route ready");
    for(const routeURL of routeURLs) {
      await call("Page.navigate",{url:routeURL});await pageReady();
      const found=await ev("[...document.querySelectorAll('a[href]')].filter(a=>a.origin===location.origin).map(a=>a.href)");
      for(const href of found)internalTargets.add(href);
      renderedRoutes.push({route:routeURL,links:found.length});
        assert.equal(await ev("document.querySelector("+JSON.stringify("footer a[href$='#privacy']")+").href"),url+"#privacy");
    }
    const visibleFragment=hash=>until(()=>ev("(()=>{const e=document.getElementById("+JSON.stringify(hash.slice(1))+");if(!e)return false;const r=e.getBoundingClientRect();return document.activeElement===e && r.top>=-1 && r.top<innerHeight && r.bottom>0})()"),"visible focused fragment "+hash);
    for(const href of internalTargets) {
      const parsed=new URL(href);
      assert(routeURLs.includes(parsed.origin+parsed.pathname),"unexpected internal path: "+href);
      await call("Page.navigate",{url:href});await pageReady();
      if(parsed.hash)await visibleFragment(parsed.hash);
    }
    // Footer links use native navigation, not a JS-only simulated click.
    const privacyLink="footer a[href$='#privacy']";
    const privacyReady=async()=>{await pageReady();await visibleFragment("#privacy");assert.equal(await ev("location.href"),url+"#privacy");assert(await ev("document.querySelector('#privacy').matches('h2') && document.querySelector('.privacy-information').textContent.includes('No inquiry is submitted by this website itself.')"));};
    for(const routeURL of routeURLs){
      await call("Page.navigate",{url:routeURL});await pageReady();
      await pointer(privacyLink);await privacyReady();
      await call("Page.reload");await privacyReady();
      if(routeURL!==url){
        const history=await call("Page.getNavigationHistory");await call("Page.navigateToHistoryEntry",{entryId:history.entries[history.currentIndex-1].id});await pageReady();assert.equal(await ev("location.href"),routeURL);
      }
    }
    await metrics(390,844,true);await call("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:1});
    await call("Page.navigate",{url:routeURLs[1]});await pageReady();await tap(privacyLink);await privacyReady();await shot("mobile-privacy");
    await metrics(320,720,true);await call("Page.navigate",{url});await pageReady();await tap(privacyLink);await privacyReady();assert(await ev("document.documentElement.scrollWidth<=320"));await shot("narrow-privacy");
    await call("Emulation.setTouchEmulationEnabled",{enabled:false});await metrics(1440,900);
    await call("Page.navigate",{url:routeURLs[2]});await pageReady();await ev("document.querySelector("+JSON.stringify(privacyLink)+").focus()");await press("Enter","Enter",13);await privacyReady();await shot("desktop-privacy");
    // Privacy link opens the actual saved-only view with native history and keyboard.
    await call("Page.navigate",{url});await ready();await ev("localStorage.clear()");await call("Page.reload");await ready();
    await pointer('[data-id="europe"] .save');await pointer("footer a[href$='#privacy']");await privacyReady();
    await pointer(".privacy-information a[href='#saved-ideas']");await until(()=>ev("location.hash==='#saved-ideas' && document.querySelector('.destinations').dataset.filter==='saved' && document.querySelector('.destination:not([hidden])').dataset.id==='europe' && document.querySelectorAll('.destination:not([hidden])').length===1"),"privacy opens actual saved ideas");
    const savedHistory=await call("Page.getNavigationHistory");await call("Page.navigateToHistoryEntry",{entryId:savedHistory.entries[savedHistory.currentIndex-1].id});await privacyReady();assert(await ev("document.querySelector('.destinations').dataset.filter==='all'"));
    await call("Page.navigate",{url:url+"#saved-ideas"});await until(()=>ev("document.querySelector('.destinations').dataset.filter==='saved' && document.querySelector('#saved-count').textContent==='1'"),"direct saved fragment");
    await pointer('[data-id="europe"] .save');await until(()=>ev("Boolean(document.querySelector('.shortlist-empty')) && document.querySelector('#saved-count').textContent==='0'"),"empty saved view");
    await pointer("footer a[href$='#privacy']");await privacyReady();
    // Native hash navigation can focus the heading before React processes the
    // hashchange and clears the previous saved-only view. Wait for both actual
    // preconditions before moving keyboard focus to the next link.
    await until(()=>ev("document.activeElement===document.querySelector('#privacy') && document.querySelector('.destinations').dataset.filter==='all'"),"privacy navigation settled before keyboard activation");
    await ev("document.querySelector("+JSON.stringify(".privacy-information a[href='#saved-ideas']") + ").focus()");assert(await ev("document.activeElement===document.querySelector("+JSON.stringify(".privacy-information a[href='#saved-ideas']")+")"));await press("Enter","Enter",13);
    await until(()=>ev("location.hash==='#saved-ideas' && Boolean(document.querySelector('.shortlist-empty'))"),"keyboard privacy saved view empty");
    await pointer(".shortlist-empty button");await until(()=>ev("document.querySelector('.destinations').dataset.filter==='all' && document.querySelectorAll('.destination:not([hidden])').length===8"),"browse all after saved fragment");
    // Shared quote action spacing must hold for every actual placement, including
    // a wrapping fallback row, mobile menu and the comparison dialog.
    const quoteSpacing=[];
    const measurePairs=async(scope,expectedCount)=>{
      const pairs=await ev("Array.from(document.querySelectorAll("+JSON.stringify(scope+" .quote-email-fallback")+")).filter(b=>b.getClientRects().length).map(b=>{const p=b.previousElementSibling,a=p.getBoundingClientRect(),r=b.getBoundingClientRect(),dx=Math.max(0,r.left-a.right,a.left-r.right),dy=Math.max(0,r.top-a.bottom,a.top-r.bottom);return {parent:b.parentElement.parentElement.className,gap:Math.hypot(dx,dy),primaryHeight:a.height,emailHeight:r.height,primaryWidth:a.width,emailWidth:r.width,inViewportWidth:a.left>=-1&&r.left>=-1&&a.right<=innerWidth+1&&r.right<=innerWidth+1,grouped:b.parentElement.classList.contains('quote-action-group')}})");
      assert.equal(pairs.length,expectedCount,"all expected visible quote action pairs");
      assert(pairs.every(p=>p.grouped&&p.gap>=12&&p.primaryHeight>=44&&p.emailHeight>=44&&p.primaryWidth>=44&&p.emailWidth>=44&&p.inViewportWidth),JSON.stringify(pairs));
      return pairs;
    };
    for(const width of [1440,390,320]){
      await metrics(width,width===1440?900:width===390?844:720,width!==1440);
      for(const routeURL of routeURLs){
        await call("Page.navigate",{url:routeURL});await pageReady();
        if(width!==1440)await pointer(".menu");
        const tripId=Object.keys(serviceRoutes).find(id=>new URL(servicePath(id),url).href===routeURL);
        const count=inquiryFor(tripId)?(tripId?3:4):0;
        quoteSpacing.push({width,route:routeURL,pairs:await measurePairs("body",count)});
        if(width!==1440)await pointer(".menu");
        if(routeURL===url){
          const approvedBio=[
            "I’m Dalena Taylor, owner and independent travel advisor of Taylor’d Freedom Travels LLC affiliated with Atlas Coast Travel Group. As a wife, mom/grandmother, former nurse and passionate traveler, I bring personalized care, attention to detail, and firsthand travel experience to every vacation I plan.",
            "My travels have taken me throughout Alaska, the Mediterranean, the Caribbean, Hawaii, and the United States. I love discovering new cultures, experiencing local cuisine, and seeking out unique adventures.",
            "I believe every vacation should reflect your interests, travel style, and budget. My goal is to provide exceptional service and thoughtfully curated experiences while helping you explore the world, Taylor’d your way!"
          ];
          await ev("document.querySelector('#advisor').scrollIntoView({block:'start',behavior:'instant'})");
          await until(()=>ev("document.querySelector('.advisor-portrait img').complete && document.querySelector('.advisor-portrait img').naturalWidth>0"),"advisor portrait loaded");
          const bio=await ev("(()=>{const section=document.querySelector('#advisor'),box=section.getBoundingClientRect(),paragraphs=[...section.querySelectorAll('p.advisor-intro')],contact=section.querySelector('#contact').getBoundingClientRect();return {heading:section.querySelector('h2').textContent,paragraphs:paragraphs.map(p=>{const r=p.getBoundingClientRect(),s=getComputedStyle(p);return {text:p.textContent,left:r.left,right:r.right,top:r.top,bottom:r.bottom,font:s.fontFamily,fontSize:parseFloat(s.fontSize),lineHeight:parseFloat(s.lineHeight),overflow:p.scrollWidth>p.clientWidth}}),box:{left:box.left,right:box.right},contactTop:contact.top,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}})()");
          assert.equal(bio.heading,"Meet Dalena Taylor.");
          assert.deepEqual(bio.paragraphs.map(p=>p.text),approvedBio);
          assert(bio.scrollWidth<=width && bio.paragraphs.every((p,i)=>p.left>=bio.box.left&&p.right<=bio.box.right&&!p.overflow&&p.font.includes("Montserrat")&&p.fontSize>13&&p.lineHeight/p.fontSize>=1.5&&(i===0||p.top-bio.paragraphs[i-1].bottom>=8))&&bio.contactTop>=bio.paragraphs.at(-1).bottom,JSON.stringify({width,bio}));
          console.log("Verified exact three-paragraph advisor biography: "+width+"px, "+JSON.stringify(bio.paragraphs.map(p=>({fontSize:p.fontSize,lineHeight:p.lineHeight,height:p.bottom-p.top}))));
          await shot("advisor-bio-"+width);
          await ev("document.querySelector('.advisor .quote-action-group').scrollIntoView({block:'center',behavior:'instant'})");await shot("quote-spacing-advisor-"+width);
          // Clear the isolated browser's test shortlist and save two actual styles.
          await ev("localStorage.clear()");await call("Page.reload");await ready();
          await pointer('[data-id="ocean"] .save');await pointer('[data-id="river"] .save');await click("[data-compare]");
          await until(()=>ev("document.querySelectorAll('#comparison .comparison-card').length===2"),"comparison for quote spacing");
          quoteSpacing.push({width,route:"comparison",pairs:await measurePairs("#comparison",[inquiryFor("ocean"),inquiryFor("river")].filter(Boolean).length)});
          if(width===320){await ev("document.querySelector('#compare-title').focus()");const reached=new Set();for(let i=0;i<7;i++){await press("Tab","Tab",9);const v=await ev("(()=>{const a=document.activeElement,r=a.getBoundingClientRect(),b=document.querySelector('#comparison .dialog-body').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {inside:!!a.closest('#comparison')&&(!!a.closest('.dialog-toolbar')||((r.top+r.bottom)/2>=b.top-1&&(r.top+r.bottom)/2<=b.bottom+1)),hittable:a===hit||a.contains(hit),name:a.getAttribute('aria-label')||a.textContent}})()");assert(v.inside&&v.hittable,JSON.stringify(v));reached.add(v.name)}assert(reached.size>=3,"narrow comparison keyboard reaches close and both action types");}
          if(width===320){await ev("document.querySelector('#comparison .close').focus()");await press("Tab","Tab",9,8);await until(()=>ev("document.activeElement===[...document.querySelectorAll('#comparison .comparison-card .quote-action-group .MuiButton-root')].at(-1)"),"reverse Tab wraps to last comparison control");const last=await ev("(()=>{const a=document.activeElement,r=a.getBoundingClientRect(),b=document.querySelector('#comparison .dialog-body').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {contained:Boolean(a.closest('#comparison')),inside:(r.top+r.bottom)/2>=b.top-1&&(r.top+r.bottom)/2<=b.bottom+1,hittable:a===hit||a.contains(hit),rect:[r.top,r.bottom],body:[b.top,b.bottom]}})()");assert(last.contained&&last.inside&&last.hittable,JSON.stringify(last));await press("Tab","Tab",9);await until(()=>ev("document.activeElement===document.querySelector('#comparison .close')"),"forward Tab wraps to comparison close");await press("Escape","Escape",27);await until(()=>ev("!document.querySelector('[role=dialog]') && document.activeElement.matches('[data-compare]')"),"Escape closes comparison and restores opener");}else{await pointer("#comparison .close");await until(()=>ev("!document.querySelector('[role=dialog]')"),"close comparison");}
          await ev("localStorage.clear()");
        }
      }
    }
    await metrics(1440,900);
    console.log(JSON.stringify({quoteSpacing}));
    // With JS disabled, the actual document still contains meaningful privacy
    // copy and the service fallback link reaches the corresponding home target.
    await call("Emulation.setScriptExecutionDisabled",{value:true});
    for(const routeURL of routeURLs){
      await call("Page.navigate",{url:"about:blank"});await call("Page.navigate",{url:routeURL===url?url+"#privacy":routeURL});
      await until(()=>ev("document.readyState==='complete' && Boolean(document.querySelector('.contact-fallback'))"),"static fallback ready");
      if(routeURL!==url){await pointer(".contact-fallback a[href$='#privacy']");await until(()=>ev("location.href==="+JSON.stringify(url+"#privacy")+" && Boolean(document.querySelector('.contact-fallback #privacy'))"),"no-JS privacy navigation");}
      assert(await ev("(()=>{const e=document.querySelector('.contact-fallback #privacy');const r=e?.getBoundingClientRect();return e?.textContent==='About your information' && r.top>=0 && r.top<innerHeight && e.parentElement.textContent.includes('No inquiry is submitted by this website itself.')})()"));
    }
    await call("Emulation.setScriptExecutionDisabled",{value:false});
    console.log(JSON.stringify({internalLinkAudit:{renderedRoutes,uniqueTargets:[...internalTargets],privacyDirectReloadPointerTouchKeyboardBackAndStaticVerified:true}}));
    // Real pointer hover/pressed and keyboard focus audit on every dark CTA.
    const rgb=c=>c.match(/[\d.]+/g).slice(0,3).map(Number);
    const luminance=c=>rgb(c).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
    const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
    const inspectStyle=sel=>ev("(()=>{const e=document.querySelector("+JSON.stringify(sel)+"),s=getComputedStyle(e),k=e.firstElementChild&&getComputedStyle(e.firstElementChild);return {background:s.backgroundColor,color:s.color,outlineColor:s.outlineColor,outlineWidth:s.outlineWidth,outlineStyle:s.outlineStyle,border:s.borderColor,decoration:s.textDecorationLine,thickness:s.textDecorationThickness,transform:s.transform,boxShadow:s.boxShadow,child:k?{background:k.backgroundColor,color:k.color,boxShadow:k.boxShadow}:null,hover:e.matches(':hover'),active:e.matches(':active'),focus:e.matches(':focus-visible'),parent:e.closest('.closing,.service-next')?getComputedStyle(e.closest('.closing,.service-next')).backgroundColor:null}})()");
    // Chromium can serialize the endpoint of an opaque color transition as
    // rgba(..., 1) before returning to rgb(...). Compare its exact visual value.
    const opaqueColor=s=>typeof s==="string"?s.replace(/rgba\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*1(?:\.0+)?\)/g,"rgb($1, $2, $3)"):s;
    const serializeStyle=v=>JSON.stringify(v,(_key,value)=>opaqueColor(value));
    const changed=(a,b)=>["background","color","border","decoration","thickness","transform","boxShadow","child"].some(k=>serializeStyle(a[k])!==serializeStyle(b[k]));
    assert(!changed({background:"rgba(228, 242, 242, 1)"},{background:"rgb(228, 242, 242)"}));
    assert(changed({background:"rgba(228, 242, 242, 0.99)"},{background:"rgb(228, 242, 242)"}));
    assert(changed({background:"rgba(228, 242, 242, 0)"},{background:"rgb(228, 242, 242)"}));
    assert(changed({background:"rgb(228, 242, 242)"},{background:"rgb(227, 242, 242)"}));
    assert(!changed({child:{boxShadow:"rgba(33, 91, 142, 1) 0px 0px 0px 2px"}},{child:{boxShadow:"rgb(33, 91, 142) 0px 0px 0px 2px"}}));
    const pointerMedia=()=>ev("({hover:matchMedia('(hover:hover)').matches,fine:matchMedia('(pointer:fine)').matches,coarse:matchMedia('(pointer:coarse)').matches,none:matchMedia('(pointer:none)').matches,touch:navigator.maxTouchPoints})");
    // Read actual transition endpoints, not a fixed elapsed delay. A slow
    // compositor can still report fractional color alpha after 220ms.
    const settleTargetStyle=sel=>until(()=>ev("(async()=>{const e=document.querySelector("+JSON.stringify(sel)+");if(!e)return false;const frame=()=>new Promise(requestAnimationFrame),props=['backgroundColor','color','borderColor','textDecorationLine','textDecorationThickness','transform','boxShadow','outlineColor','outlineWidth'];const sample=()=>JSON.stringify([e,e.firstElementChild].filter(Boolean).map(x=>{const s=getComputedStyle(x);return props.map(p=>s[p])}));const busy=()=>e.getAnimations({subtree:true}).some(a=>a.pending||a.playState==='running');await frame();const a=sample();if(busy())return false;await frame();const b=sample();await frame();return !busy()&&a===b&&b===sample()})()"),"settled computed style (no running transition): "+sel,1500);
    const hoverTarget=async sel=>{
      await ev("document.querySelector("+JSON.stringify(sel)+").scrollIntoView({block:'center',behavior:'instant'})");
      await call("Input.dispatchMouseEvent",{type:"mouseMoved",x:2,y:2});await settleTargetStyle(sel);
      const before=await inspectStyle(sel);
      const r=await ev("(()=>{const e=document.querySelector("+JSON.stringify(sel)+"),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);return {x,y,hit:hit?.outerHTML.slice(0,160),containsHit:e.contains(hit)}})()");
      assert(!before.hover&&r.containsHit,JSON.stringify({sel,before,r}));
      await call("Input.dispatchMouseEvent",{type:"mouseMoved",x:r.x,y:r.y});await settleTargetStyle(sel);
      const hover=await inspectStyle(sel),media=await pointerMedia();
      assert(hover.hover,JSON.stringify({sel,media,before,hover,r}));return {before,hover,r:{x:r.x,y:r.y},hit:r.hit,media};
    };
    const pressTarget=async(sel,r)=>{await call("Input.dispatchMouseEvent",{type:"mousePressed",x:r.x,y:r.y,button:"left",clickCount:1});await settleTargetStyle(sel);const active=await inspectStyle(sel);await call("Input.dispatchMouseEvent",{type:"mouseMoved",x:2,y:2,buttons:1});await call("Input.dispatchMouseEvent",{type:"mouseReleased",x:2,y:2,button:"left",clickCount:1});assert(active.active,"pressed "+sel);return active};
    await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});
    const matrix=[];
    await metrics(1440,900);
    for(const routeURL of routeURLs){
      await call("Page.navigate",{url:routeURL});await pageReady();const scope=routeURL===url?".closing":".service-next";
      const selector=scope+" .primary",a=await hoverTarget(selector);assert(changed(a.before,a.hover)&&contrast(a.hover.color,a.hover.background)>=4.5,JSON.stringify(a));
      const active=await pressTarget(selector,a.r);assert(contrast(active.color,active.background)>=4.5,JSON.stringify(active));
      for(const target of [selector,scope+" .quote-email-fallback"]){await press("Tab","Tab",9);await ev("document.querySelector("+JSON.stringify(target)+").focus()");const f=await inspectStyle(target);assert(f.focus&&f.outlineStyle==="solid"&&parseFloat(f.outlineWidth)>=3&&contrast(f.outlineColor,f.parent)>=3,JSON.stringify(f));}
      const fallback=await hoverTarget(scope+" .quote-email-fallback");assert(changed(fallback.before,fallback.hover)&&contrast(fallback.hover.color,fallback.hover.parent)>=4.5,JSON.stringify(fallback));
      matrix.push({route:routeURL,primaryHover:contrast(a.hover.color,a.hover.background),primaryPressed:contrast(active.color,active.background)});
    }
    await call("Page.navigate",{url});await ready();
    // Chrome headless on Linux may expose no fine pointer, even while CDP sets
    // DOM :hover. Test the actual device media contract rather than falsely
    // failing correctly gated touch styling. Always exercise true touch too.
    const stateTargets=[
      ['[data-id="ocean"] .save',false,true],
      ['.guide-faq .coastal-summary',false,true],
      ['.shortlist-filter',true,true],
      ['.hero-actions .quote-email-fallback',true,false],
      ['.contact-links a',false,false],
      ['footer .footer-top > a.text-link',true,false]
    ];
    for(const mode of ["native","touch"]){
      if(mode==="touch")await call("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:1});
      const media=await pointerMedia(),fine=media.hover&&media.fine;
      if(mode==="touch")assert(!fine&&media.touch===1&&media.coarse,JSON.stringify(media));
      for(const [sel,unconditionalHover,pressed] of stateTargets){
        const action=await hoverTarget(sel),detail={mode,sel,media:action.media,hit:action.hit,before:action.before,hover:action.hover};
        assert.deepEqual(action.media,media,JSON.stringify(detail));
        assert.equal(changed(action.before,action.hover),fine||unconditionalHover,JSON.stringify(detail));
        if(pressed||!fine){
          const active=await pressTarget(sel,action.r);
          assert(changed(action.before,active)&&(!pressed||changed(action.hover,active)),JSON.stringify({...detail,active}));
        }
        console.log("Control interaction: "+JSON.stringify({mode,sel,media,hit:action.hit,hoverChanged:changed(action.before,action.hover),pressedChecked:pressed||!fine}));
      }
      await pointer(".shortlist-filter");assert(await ev("document.querySelector('.shortlist-filter').getAttribute('aria-pressed')==='true'"));
      const selected=await hoverTarget(".shortlist-filter");
      assert(selected.before.background!=="rgba(0, 0, 0, 0)"&&selected.hover.background!=="rgba(0, 0, 0, 0)"&&changed(selected.before,selected.hover)===fine,JSON.stringify({mode,selected}));
      await pointer(".shortlist-filter");
      await pointer('[data-id="ocean"] .save');const heart=await hoverTarget('[data-id="ocean"] .save');
      assert.equal(opaqueColor(heart.before.child.background)!==opaqueColor(heart.hover.child.background),fine,JSON.stringify({mode,heart}));
      const heartPressed=await pressTarget('[data-id="ocean"] .save',heart.r);assert(changed(heart.before,heartPressed)&&changed(heart.hover,heartPressed),JSON.stringify({mode,heart,heartPressed}));
      await pointer('[data-id="ocean"] .save');
    }
    // Real mobile touch creates sticky DOM :hover even with hover:none.
    // The saved view and heart must remain visually selected after touch ends.
    await metrics(390,844,true);
    await until(()=>ev("innerWidth===390&&innerHeight===844"),"touch-selected viewport");
    const touchFilter=".shortlist-filter",touchHeart='[data-id="ocean"] .save';
    await tap(touchFilter);
    await until(()=>ev("document.querySelector('.shortlist-filter').getAttribute('aria-pressed')==='true' && !document.querySelector('.shortlist-filter').matches(':active')"),"real touch selects saved view and releases press");
    const touchSelected=await inspectStyle(touchFilter);assert(touchSelected.background!=="rgba(0, 0, 0, 0)",JSON.stringify({touchSelected,media:await pointerMedia()}));
    await tap(touchFilter);await until(()=>ev("document.querySelector('.destinations').dataset.filter==='all'"),"real touch returns to all");
    const touchHeartIdle=await inspectStyle(touchHeart);await tap(touchHeart);
    await until(()=>ev("document.querySelector('[data-id=ocean] .save').getAttribute('aria-pressed')==='true' && !document.querySelector('[data-id=ocean] .save').matches(':active')"),"real touch saves heart and releases press");
    const touchHeartSelected=await inspectStyle(touchHeart);assert(opaqueColor(touchHeartSelected.child.background)!==opaqueColor(touchHeartIdle.child.background),JSON.stringify({touchHeartIdle,touchHeartSelected,media:await pointerMedia()}));
    await tap(touchHeart);await until(()=>ev("document.querySelector('[data-id=ocean] .save').getAttribute('aria-pressed')==='false'"),"real touch clears heart");
    console.log("Real mobile touch selected filter and heart: "+JSON.stringify({media:await pointerMedia(),touchSelected,touchHeartSelected}));
    await metrics(1440,900);
    await call("Emulation.setTouchEmulationEnabled",{enabled:false});
    await pointer(".hero-actions .quote-email-fallback");await until(()=>ev("Boolean(document.querySelector('#planner'))"),"interaction form open");const border=await ev("getComputedStyle(document.querySelector('#planner .MuiOutlinedInput-notchedOutline')).borderColor");assert(contrast(border,"rgb(255,255,255)")>=3&&contrast(border,"rgb(255,248,243)")>=3,"input border contrast");await pointer("#planner .close");
    console.log("Dark CTA interaction contrast: "+JSON.stringify(matrix));
    await call("Emulation.setEmulatedMedia",{features:[]});
    // Deliberate missing path is still HTTP404; branded recovery never pretends success.
    const unknown=new URL("not-a-real-page/deep/",url).href,missing=await fetch(unknown),missingHtml=await missing.text();
    assert.equal(missing.status,404);assert(missingHtml.includes("Page not found")&&missingHtml.includes('noindex, nofollow')&&missingHtml.includes('id="recovery-home"'));
    const homeHref=missingHtml.match(/id="recovery-home" href="([^"]+)"/)?.[1];assert(homeHref);
    if(new URL(homeHref,unknown).href===url){
      await call("Page.navigate",{url:unknown});await until(()=>ev("document.readyState==='complete' && Boolean(document.querySelector('#recovery-home'))"),"branded 404 loaded");
      assert(await ev("document.querySelector('#recovery-home').href=== "+JSON.stringify(url)+" && document.querySelector('h1').textContent.includes('back on course')"));
      await pointer("#recovery-home");await pageReady();assert.equal(await ev("location.href"),url);
      // This one explicit audited 404 is expected; do not permit any other failed resource.
      const expected404=badResponses.indexOf(unknown+" 404");assert(expected404>=0,"browser actually received expected HTTP404");badResponses.splice(expected404,1);
    }else assert(!process.argv[2] && new URL(url).pathname==="/" && homeHref==="/taylord-freedom-travels-site/","unexpected recovery destination");
    assert.deepEqual(exceptions,[]);assert.deepEqual(badResponses,[]);
    console.log(JSON.stringify({url,desktop,mobile,desktopCategoryY,mobileCategoryY,mobileFirstTitleY,desktopQuote,mobileQuote,narrowQuote,narrowWidth:narrow.width,quoteDraftVerified:true,keyboardVerified:true,invalidFieldsRejected:true,openToIdeasVerified:true,contactFallbackVerified:true,serviceRoutesVerified:true,homeBackPersisted,crossTabStorageVerified:true,placeholderLinksSafe:true,photoCreditsVerified:true,editorialLayoutVerified:true,visitorActionsVerified:true,heroPreloadVerified:true,saveFilterCompareShareVerified:true,errors:exceptions,badResponses},null,2));
  } finally {
    if(ws)ws.close();
    child.kill();
    if(local)local.server.close();
    await sleep(350);
    await fsp.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150}).catch(()=>{});
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
