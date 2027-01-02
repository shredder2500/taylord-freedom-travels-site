import test from "node:test";
import assert from "node:assert/strict";
import { selectPagesMode, validateReleaseReceipt, canonical, previewBaseUrl, previewBasePath, ownerHost } from "./pages-deployment-mode.mjs";

const project={baseUrl:previewBaseUrl,basePath:previewBasePath,cname:"",httpsEnforced:"true",releaseReady:""};
const root={baseUrl:canonical.slice(0,-1),basePath:"",cname:ownerHost,httpsEnforced:"true",releaseReady:"false"};
test("existing project URL is always the noindex review artifact",()=>{
  assert.deepEqual(selectPagesMode(project),{mode:"preview",artifact:"dist",serveBase:previewBasePath+"/"});
  assert.throws(()=>selectPagesMode({...project,releaseReady:"true"}),/refusing production/i);
});
test("exact root can stage without being indexed before final release",()=>{
  for(const url of [root.baseUrl,"http://"+ownerHost]){
    assert.deepEqual(selectPagesMode({...root,baseUrl:url,httpsEnforced:"false"}),{mode:"root-review",artifact:"dist",serveBase:"/"});
  }
  assert.throws(()=>selectPagesMode({...root,baseUrl:"http://"+ownerHost,releaseReady:"true"}),/HTTPS/);
  assert.throws(()=>selectPagesMode({...root,httpsEnforced:"false",releaseReady:"true"}),/HTTPS/);
});
test("only the exact confirmed HTTPS root and explicit release switch selects production",()=>{
  assert.deepEqual(selectPagesMode({...root,releaseReady:"true"}),{mode:"production",artifact:"dist-production",serveBase:"/"});
  for(const mismatch of [
    {cname:"tftjourneys.com"}, {cname:""}, {cname:"www."+ownerHost},
    {baseUrl:"https://www."+ownerHost}, {baseUrl:"https://"+ownerHost+"/wrong"},
    {baseUrl:"https://"+ownerHost+"?q=1"}, {basePath:previewBasePath},
    {baseUrl:previewBaseUrl}, {releaseReady:"yes"}
  ])assert.throws(()=>selectPagesMode({...root,releaseReady:"true",...mismatch}));
});
test("production receipt must be real private JSON for the exact intended domain",()=>{
  assert.throws(()=>validateReleaseReceipt(""),/Missing/);
  assert.throws(()=>validateReleaseReceipt("{not JSON"),/Invalid/);
  assert.throws(()=>validateReleaseReceipt(JSON.stringify({canonical:"https://tftjourneys.com/"})),/canonical/);
  // The actual existing prepare-production gate, not this routing helper,
  // validates owner photo provenance, real URLs and their approval receipts.
  const sample={canonical};
  assert.deepEqual(validateReleaseReceipt(JSON.stringify(sample)),sample);
});
