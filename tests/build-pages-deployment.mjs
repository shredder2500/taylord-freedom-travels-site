import {appendFileSync,existsSync,lstatSync,readFileSync,realpathSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from "node:fs";
import {resolve,dirname,join} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {build} from "vite";
import {launchPages} from "./launch-pages.mjs";
import {selectPagesMode,validateReleaseReceipt,previewBasePath} from "./pages-deployment-mode.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const choice=selectPagesMode({
  baseUrl:process.env.PAGES_BASE_URL||"",basePath:process.env.PAGES_BASE_PATH||"",
  cname:process.env.PAGES_CNAME||"",httpsEnforced:process.env.PAGES_HTTPS_ENFORCED||"",
  releaseReady:process.env.PAGES_RELEASE_READY||""
});
const output=resolve(root,choice.artifact);
if(existsSync(output)&&(!lstatSync(output).isDirectory()||lstatSync(output).isSymbolicLink()||realpathSync(output)!==resolve(realpathSync(root),choice.artifact)))throw Error("Refusing to replace a Pages artifact outside the checkout.");
const childEnv={...process.env};
delete childEnv.PAGES_RELEASE_RECEIPT;
function run(script,args,env={}){
  const result=spawnSync(process.execPath,[resolve(root,script),...args],{
    cwd:root,stdio:"inherit",env:{...childEnv,...env}
  });
  if(result.status!==0)throw Error("Pages validation failed; refusing artifact upload.");
}
if(choice.mode==="production"){
  const receipt=validateReleaseReceipt(process.env.PAGES_RELEASE_RECEIPT);
  // Only the existing real owner-approval preflight can prepare an indexable
  // artifact. The secret is never committed, printed or passed to child env.
  const dir=mkdtempSync(join(tmpdir(),"tft-pages-receipt-"));
  const file=join(dir,"receipt.json");
  try{
    writeFileSync(file,JSON.stringify(receipt),{mode:0o600,flag:"wx"});
    run("tests/prepare-production.mjs",[file],{TEST_DIST:output,TEST_BASE_PATH:"/",CRM_TEST_URL:""});
  }finally{if(existsSync(file))unlinkSync(file);rmdirSync(dir)}
}else{
  await build({root,build:{outDir:output,emptyOutDir:true}});
  const errorPage=resolve(output,"404.html");
  const html=readFileSync(errorPage,"utf8");
  if(!html.includes('id="recovery-home" href="'+previewBasePath+'/"')||!html.includes('noindex, nofollow'))throw Error("Expected noindex preview 404 missing.");
  if(choice.mode==="root-review")writeFileSync(errorPage,html.replaceAll(previewBasePath+"/","/"));
  for(const {path} of launchPages){
    const page=readFileSync(resolve(output,path,"index.html"),"utf8");
    if(!page.includes('<meta name="robots" content="noindex, nofollow">')||page.includes('<link rel="canonical"'))throw Error("Review artifact must remain non-indexable.");
  }
  run("tests/browser-smoke.cjs",[],{TEST_DIST:output,TEST_BASE_PATH:choice.serveBase,CRM_TEST_URL:""});
}
console.log("Validated Pages "+choice.mode+" artifact "+choice.artifact+". No deployment performed by this script.");
if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,"artifact_path="+choice.artifact+"\nmode="+choice.mode+"\n");
