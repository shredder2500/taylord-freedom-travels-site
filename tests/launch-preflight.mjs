import {readFileSync, existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {siteLinks, verifiedHttps} from "../src/site-config.js";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const dist=resolve(process.env.TEST_DIST || resolve(root,"dist-production"));
const read=p=>readFileSync(p,"utf8");
const hash=p=>createHash("sha256").update(readFileSync(p)).digest("hex");
const old=JSON.parse(read(resolve(root,"tests/preview-photo-hashes.json")).replace(/^\uFEFF/,""));
const roles={hero:"beach-",ocean:"ocean-card-",river:"river-card-",yacht:"yacht-card-",resort:"resort-card-",couples:"couples-card-"};
const failures=[];
const require=(ok,message)=>{if(!ok)failures.push(message);};
let receipt={};
if(process.argv[2]) {
  try { receipt=JSON.parse(read(resolve(process.argv[2])).replace(/^\uFEFF/,"")); if(!receipt || typeof receipt!=="object" || Array.isArray(receipt))throw Error("Receipt must be an object."); }
  catch { receipt={}; failures.push("Could not read the private launch receipt JSON."); }
} else failures.push("No private launch receipt supplied.");
const canonical=verifiedHttps(receipt.canonical);
const validCanonical=canonical && receipt.canonical===canonical && canonical.endsWith("/") && !new URL(canonical).search && !new URL(canonical).hash;
require(validCanonical,"Confirm exact HTTPS canonical URL ending in / (Pages path or final domain).");
const checkPhoto=(role,files)=>{
  const entry=receipt.photos?.[role];
  require(entry?.suppliedBy==="Dalena Taylor" && entry?.permissionConfirmed===true && /^[a-f0-9]{64}$/.test(entry?.originalSha256||""),role+": missing Dalena original/permission receipt.");
  for(const name of files) {
    const source=resolve(root,"public/assets",name),built=resolve(dist,"assets",name);
    if(!existsSync(source)||(!existsSync(built)&&process.env.LAUNCH_INPUTS_ONLY!=="1")){failures.push(name+": required source or built file missing.");continue;}
    const digest=hash(source);
    require(!Object.values(old).includes(digest),name+": unchanged preview image.");
    require(entry?.variants?.[name]===digest,name+": source bytes differ from approved receipt.");
    if(process.env.LAUNCH_INPUTS_ONLY!=="1")require(hash(built)===digest,name+": built image bytes differ from approved source.");
  }
};
for(const [role,prefix] of Object.entries(roles))checkPhoto(role,Object.keys(old).filter(n=>n.startsWith(prefix)));
for(const key of Object.keys(siteLinks)) {
  const url=verifiedHttps(siteLinks[key]);
  require(url && receipt.links?.[key]?.url===url && receipt.links[key]?.ownerVerified===true && receipt.links[key]?.readOnlyChecked===true,key+": missing or unverified exact HTTPS destination and read-only functional check.");
}
if (process.env.LAUNCH_INPUTS_ONLY !== "1") {
if(!existsSync(resolve(dist,"index.html"))) failures.push("Production index.html missing; run the production preparation command first.");
else {
  const html=read(resolve(dist,"index.html"));
  const tags=[...html.matchAll(/<(?:meta|link)\b[^>]*>/gi)].map(m=>Object.fromEntries([...m[0].matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)].map(a=>[a[1].toLowerCase(),a[2]])));
  const meta=k=>tags.find(t=>t.name===k||t.property===k)?.content;
  require(tags.filter(t=>t.name==="robots").length===1 && meta("robots")==="index, follow" && !tags.some(t=>/^(robots|googlebot|bingbot)$/i.test(t.name||"") && /noindex|nofollow/i.test(t.content||"")),"Built production page still carries preview robots restriction.");
  require(validCanonical && tags.filter(t=>t.rel==="canonical").length===1 && tags.find(t=>t.rel==="canonical")?.href===canonical,"Built canonical tag must match exact launch URL.");
  require(validCanonical && meta("og:url")===canonical,"Built Open Graph URL must match canonical.");
  for(const k of ["og:title","og:description","og:type","twitter:card","twitter:title","twitter:description","og:image","twitter:image"])require(Boolean(meta(k)),k+": missing built sharing metadata.");
  if(validCanonical)for(const k of ["og:image","twitter:image"]){
    const image=meta(k);
    let name;
    try {if(image?.startsWith(canonical+"assets/")) name=new URL(image).pathname.split("/").pop();}catch{}
    require(name && image===canonical+"assets/"+name && /^beach-(640|960|1440|1800)\.webp$/.test(name) && existsSync(resolve(dist,"assets",name)),k+": use an absolute canonical URL to an approved built hero variant.");
  }
  const sitemap=existsSync(resolve(dist,"sitemap.xml"))?read(resolve(dist,"sitemap.xml")):"";
  require(validCanonical && sitemap.includes("<loc>"+canonical+"</loc>"),"Built sitemap must list the exact canonical URL.");
  if(validCanonical && new URL(canonical).pathname==="/") {
    const robots=existsSync(resolve(dist,"robots.txt"))?read(resolve(dist,"robots.txt")):"";
    require(robots.includes("Sitemap: "+canonical+"sitemap.xml") && !/^\s*Disallow:\s*\/\s*$/im.test(robots),"Root robots.txt must permit crawling and point to canonical sitemap.");
  }
}
}
if(failures.length){
  console.error("NOT READY FOR PRODUCTION ("+failures.length+" checks):\n- "+failures.join("\n- "));
  process.exitCode=1;
} else console.log(process.env.LAUNCH_INPUTS_ONLY==="1"?"Approved photo and link input receipts match source.":"Static production preflight passed: approved photo bytes, link receipts, metadata and sitemap. Browser, accessibility, live HTTPS and final owner release checks remain required.");
