import {readFileSync,writeFileSync,existsSync,lstatSync,realpathSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {build} from "vite";
import {verifiedHttps} from "../src/site-config.js";
import {launchPages,htmlEscape as esc} from "./launch-pages.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const receiptPath=process.argv[2]&&resolve(process.argv[2]);
if(!receiptPath) {
  console.error("Usage: node tests/prepare-production.mjs /private/launch-receipt.json");
  process.exit(1);
}
const out=resolve(root,"dist-production");
if(existsSync(out) && (!lstatSync(out).isDirectory() || lstatSync(out).isSymbolicLink() || realpathSync(out)!==resolve(realpathSync(root),"dist-production")))throw Error("Refusing to replace an output directory outside the checkout.");
const verify=inputsOnly=>spawnSync(process.execPath,[resolve(root,"tests/launch-preflight.mjs"),receiptPath],{
  cwd:root,stdio:"inherit",env:{...process.env,TEST_DIST:out,LAUNCH_INPUTS_ONLY:inputsOnly?"1":"0"}
}).status===0;
if(!verify(true))process.exit(1);
const receipt=JSON.parse(readFileSync(receiptPath,"utf8").replace(/^\uFEFF/,""));
const canonical=verifiedHttps(receipt.canonical);
await build({root,build:{outDir:out,emptyOutDir:true}});
const recoveryFile=resolve(out,"404.html");
const recoveryPreview=readFileSync(recoveryFile,"utf8");
const previewBase="/taylord-freedom-travels-site/";
if(!recoveryPreview.includes('id="recovery-home" href="'+previewBase+'"'))throw Error("Expected preview 404 recovery path missing.");
const previews=launchPages.map(page=>({page,file:resolve(out,page.path,"index.html"),html:readFileSync(resolve(out,page.path,"index.html"),"utf8")}));
if(previews.some(p=>!p.html.includes('<meta name="robots" content="noindex, nofollow">')))throw Error("Expected preview noindex tag missing; refusing to prepare indexable artifact.");
try{
  writeFileSync(recoveryFile,recoveryPreview.replaceAll(previewBase,new URL(canonical).pathname));
  for(const {page,file,html} of previews){
    const url=canonical+page.path;
    const image=page.image ? canonical+"assets/"+page.image : null;
    const metadata=[
      '<link rel="canonical" href="'+esc(url)+'">',
      ...Object.entries({"og:type":"website","og:url":url,"og:title":page.title,"og:description":page.description,...(image?{"og:image":image}:{})})
        .map(([k,v])=>'<meta property="'+k+'" content="'+esc(v)+'">'),
      ...Object.entries({"twitter:card":image?"summary_large_image":"summary","twitter:title":page.title,"twitter:description":page.description,...(image?{"twitter:image":image}:{})})
        .map(([k,v])=>'<meta name="'+k+'" content="'+esc(v)+'">')
    ].join("\n");
    writeFileSync(file,html.replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow">\n'+metadata));
  }
  writeFileSync(resolve(out,"sitemap.xml"),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+launchPages.map(page=>"<url><loc>"+esc(canonical+page.path)+"</loc></url>").join("")+'</urlset>\n');
  if(new URL(canonical).pathname==="/")writeFileSync(resolve(out,"robots.txt"),"User-agent: *\nAllow: /\nSitemap: "+canonical+"sitemap.xml\n");
  if(!verify(false))throw Error("Production artifact failed verification.");
  // Prove configured links work and omitted optional resources really are absent
  // in the candidate's rendered UI before declaring this artifact ready.
  const smoke=spawnSync(process.execPath,[resolve(root,"tests/browser-smoke.cjs")],{
    cwd:root,stdio:"inherit",env:{...process.env,TEST_DIST:out,TEST_BASE_PATH:new URL(canonical).pathname,CRM_TEST_URL:"",LAUNCH_INPUTS_ONLY:"0"}
  });
  if(smoke.status!==0)throw Error("Production browser verification failed; refusing indexable artifact.");
} catch(error){
  for(const {file,html} of previews)writeFileSync(file,html); // failed candidate stays non-indexable
  writeFileSync(recoveryFile,recoveryPreview);
  throw error;
}
console.log("Prepared separate nine-page dist-production directory after static and browser verification. Nothing deployed. Preview dist/ is unchanged.");
