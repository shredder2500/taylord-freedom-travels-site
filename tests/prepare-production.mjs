import {readFileSync,writeFileSync,existsSync,lstatSync,realpathSync} from "node:fs";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {build} from "vite";
import {verifiedHttps} from "../src/site-config.js";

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
const title="Taylor'd Freedom Travels | Personalized travel. Extraordinary experiences.";
const description="Personalized cruises, couples' escapes and all-inclusive vacations with travel advisor Dalena Taylor.";
const image=canonical+"assets/beach-1440.webp";
const esc=v=>String(v).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const metadata=[
  '<link rel="canonical" href="'+esc(canonical)+'">',
  ...Object.entries({"og:type":"website","og:url":canonical,"og:title":title,"og:description":description,"og:image":image})
    .map(([k,v])=>'<meta property="'+k+'" content="'+esc(v)+'">'),
  ...Object.entries({"twitter:card":"summary_large_image","twitter:title":title,"twitter:description":description,"twitter:image":image})
    .map(([k,v])=>'<meta name="'+k+'" content="'+esc(v)+'">')
].join("\n");
await build({root,build:{outDir:out,emptyOutDir:true}});
const index=resolve(out,"index.html");
const preview=readFileSync(index,"utf8");
if(!preview.includes('<meta name="robots" content="noindex, nofollow">'))throw Error("Expected preview noindex tag missing; refusing to prepare indexable artifact.");
try{
  writeFileSync(index,preview.replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow">\n'+metadata));
  writeFileSync(resolve(out,"sitemap.xml"),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+esc(canonical)+'</loc></url></urlset>\n');
  if(new URL(canonical).pathname==="/")writeFileSync(resolve(out,"robots.txt"),"User-agent: *\nAllow: /\nSitemap: "+canonical+"sitemap.xml\n");
  if(!verify(false))throw Error("Production artifact failed verification.");
} catch(error){
  writeFileSync(index,preview); // failed candidate stays non-indexable
  throw error;
}
console.log("Prepared separate dist-production directory. Nothing deployed. Preview dist/ is unchanged.");
