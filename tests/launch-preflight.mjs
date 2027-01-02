import {readFileSync, existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {siteLinks, verifiedHttps, testimonialEmail, testimonialEmailApproved} from "../src/site-config.js";
import {photoVariants, previewPhotoOmissions} from "../src/photo-variants.js";
import {launchPages,htmlEscape as esc} from "./launch-pages.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const dist=resolve(process.env.TEST_DIST || resolve(root,"dist-production"));
const inputsOnly=process.env.LAUNCH_INPUTS_ONLY==="1";
const read=p=>readFileSync(p,"utf8");
const hash=p=>createHash("sha256").update(readFileSync(p)).digest("hex");
const old=JSON.parse(read(resolve(root,"tests/preview-photo-hashes.json")).replace(/^\uFEFF/,""));
const failures=[];
const require=(ok,message)=>{if(!ok)failures.push(message);};
let receipt={};
if(process.argv[2]) {
  try { receipt=JSON.parse(read(resolve(process.argv[2])).replace(/^\uFEFF/,"")); if(!receipt || typeof receipt!=="object" || Array.isArray(receipt))throw Error("Receipt must be an object."); }
  catch { receipt={}; failures.push("Could not read the private launch receipt JSON."); }
} else failures.push("No private launch receipt supplied.");
const canonical=verifiedHttps(receipt.canonical);
const validCanonical=canonical && receipt.canonical===canonical && canonical.endsWith("/") && !new URL(canonical).search && !new URL(canonical).hash;
require(validCanonical,"Confirm exact HTTPS canonical URL ending in / on the approved commercial host or final domain.");
for(const [role,files] of Object.entries(photoVariants)){
  const entry=receipt.photos?.[role];
  const omitted=previewPhotoOmissions.includes(role);
  if(omitted){
    require(["resort","alaska"].includes(role) && entry?.suppliedBy==="Dalena Taylor" && entry?.textOnlyApproved===true && entry?.originalSha256==null && entry?.variants==null,role+": missing explicit owner approval for text-only presentation; supply approved role photo or approve omission.");
    for(const name of files){
      require(!existsSync(resolve(root,"public/assets",name)),name+": an omitted role must have no source photograph.");
      if(!inputsOnly)require(!existsSync(resolve(dist,"assets",name)),name+": an omitted role must have no built photograph.");
    }
    continue;
  }
  require(entry?.textOnlyApproved!==true,role+": photographed role cannot use text-only receipt.");
  require(entry?.originalSha256!=="47cbbabb8f99670173b2b27e13ecbec9a6e9795e2324c63965ae12c11d84ac2a",role+": rejected cruise photo original.");
  require(entry?.suppliedBy==="Dalena Taylor" && entry?.permissionConfirmed===true && /^[a-f0-9]{64}$/.test(entry?.originalSha256||""),role+": missing Dalena original/permission receipt.");
  for(const name of files) {
    const source=resolve(root,"public/assets",name),built=resolve(dist,"assets",name);
    if(!existsSync(source)||(!inputsOnly&&!existsSync(built))){failures.push(name+": required source or built file missing.");continue;}
    const digest=hash(source);
    require(![...Object.values(old),"6de6f0de8205c41388e19830054d338afbf78e5e9c00dd69b00f28efc869d7e5","c404acbdac1f7d742a1b46f11b7be699d76e9cb6812412fda742ebb8862debb4"].includes(digest),name+": unchanged preview image.");
    require(entry?.variants?.[name]===digest,name+": source bytes differ from approved receipt.");
    if(!inputsOnly)require(hash(built)===digest,name+": built image bytes differ from approved source.");
  }
}
const activeFiles=new Set(Object.values(photoVariants).flat());
for(const name of Object.keys(old).filter(name=>!activeFiles.has(name))){
  require(!existsSync(resolve(root,"public/assets",name)),name+": obsolete preview file remains in source.");
  if(!inputsOnly)require(!existsSync(resolve(dist,"assets",name)),name+": obsolete preview file remains in built output.");
}
const requiredLinks=["testimonialForm","inquiryForm","cruiseInquiryForm","resortInquiryForm","alaskaInquiryForm","hawaiiInquiryForm","ritzCarltonYachtCollection"];
const optionalLinks=new Set(["cruiseGuide","amaWaterways"]);
for(const key of new Set([...requiredLinks,...optionalLinks,...Object.keys(siteLinks)])) {
  if(key==="testimonialForm" && siteLinks[key]===null){
    const entry=receipt.links?.testimonialEmail;
    require(testimonialEmailApproved===true && entry?.address===decodeURIComponent(new URL(testimonialEmail).pathname) && entry?.ownerVerified===true && entry?.readOnlyChecked===true,"Testimonial: missing exact owner-approved email destination or verified HTTPS submission form.");
    require(receipt.links?.testimonialForm==null,"Testimonial: stale form receipt while email is configured.");
    continue;
  }
  if(key==="testimonialForm")require(receipt.links?.testimonialEmail==null && testimonialEmailApproved===false,"Testimonial: remove stale email approval when using a form.");
  if(optionalLinks.has(key) && siteLinks[key]===null){
    require(receipt.links?.[key]==null,key+": optional resource is hidden; remove stale or mismatched approval receipt.");
    continue;
  }
  const url=verifiedHttps(siteLinks[key]);
  require(url && receipt.links?.[key]?.url===url && receipt.links[key]?.ownerVerified===true && receipt.links[key]?.readOnlyChecked===true,key+": missing or unverified exact HTTPS destination and read-only functional check.");
}
if(!inputsOnly){
  for(const page of launchPages){
    const file=resolve(dist,page.path,"index.html"),label=page.path||"homepage";
    if(!existsSync(file)){failures.push(label+": production HTML missing.");continue;}
    const html=read(file);
    const tags=[...html.matchAll(/<(?:meta|link)\b[^>]*>/gi)].map(m=>Object.fromEntries([...m[0].matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map(a=>[a[1].toLowerCase(),a[3]])));
    const meta=k=>tags.find(t=>t.name===k||t.property===k)?.content;
    const url=validCanonical?esc(canonical+page.path):null;
    const image=validCanonical && page.image?esc(canonical+"assets/"+page.image):null;
    require(tags.filter(t=>t.name==="robots").length===1 && meta("robots")==="index, follow" && !tags.some(t=>/^(robots|googlebot|bingbot)$/i.test(t.name||"") && /noindex|nofollow/i.test(t.content||"")),label+": built production page has incorrect robots policy.");
    require(url && tags.filter(t=>t.rel==="canonical").length===1 && tags.find(t=>t.rel==="canonical")?.href===url,label+": built canonical must match exact route URL.");
    require(url && meta("og:url")===url,label+": built Open Graph URL must match canonical.");
    for(const [key,value] of Object.entries({"og:type":"website","og:title":page.title,"og:description":page.description,"twitter:card":page.image?"summary_large_image":"summary","twitter:title":page.title,"twitter:description":page.description}))require(meta(key)===esc(value),label+": incorrect "+key+".");
    for(const key of ["og:image","twitter:image"]){
      if(page.image)require(image && meta(key)===image && existsSync(resolve(dist,"assets",page.image)),label+": "+key+" must match the approved category/hero image.");
      else require(!tags.some(t=>t.name===key||t.property===key),label+": explicitly approved text-only route must omit "+key+".");
    }
  }
  const errorPage=resolve(dist,"404.html");
  const errorHtml=existsSync(errorPage)?read(errorPage):"";
  const base=validCanonical?new URL(canonical).pathname:null;
  require(base && errorHtml.includes('<meta name="robots" content="noindex, nofollow">') && errorHtml.includes('id="recovery-home" href="'+esc(base)+'"') && errorHtml.includes('href="'+esc(base)+'assets/favicon-48.png"') && errorHtml.includes('src="'+esc(base)+'assets/taylord-logo-144.webp"') && errorHtml.includes('url("'+esc(base)+'assets/montserrat-latin.woff2")'),"Branded 404 must remain non-indexable with recovery and assets on exact production base.");
  const sitemap=existsSync(resolve(dist,"sitemap.xml"))?read(resolve(dist,"sitemap.xml")):"";
  const locs=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  require(validCanonical && JSON.stringify(locs)===JSON.stringify(launchPages.map(page=>esc(canonical+page.path))),"Built sitemap must list precisely the nine canonical route URLs.");
  if(validCanonical && new URL(canonical).pathname==="/"){
    const robots=existsSync(resolve(dist,"robots.txt"))?read(resolve(dist,"robots.txt")):"";
    require(robots.includes("Sitemap: "+canonical+"sitemap.xml") && !/^\s*Disallow:\s*\/\s*$/im.test(robots),"Root robots.txt must permit crawling and point to canonical sitemap.");
  }
}
if(failures.length){
  console.error("NOT READY FOR PRODUCTION ("+failures.length+" checks):\n- "+failures.join("\n- "));
  process.exitCode=1;
} else console.log(inputsOnly?"Approved photo and link input receipts match source.":"Static nine-page production preflight passed: approved photo bytes, link receipts, canonical/share metadata and sitemap. Browser, accessibility, live HTTPS and final owner release checks remain required.");
