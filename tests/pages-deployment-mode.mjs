export const previewBasePath="/taylord-freedom-travels-site";
export const previewBaseUrl="https://shredder2500.github.io"+previewBasePath;
export const canonical="https://taylordfreedomtravels.com/";
export const ownerHost=new URL(canonical).hostname;

export function selectPagesMode({baseUrl,basePath,cname,httpsEnforced,releaseReady}){
  if(!["","false","true"].includes(releaseReady))throw Error("Invalid Pages release switch.");
  const released=releaseReady==="true";
  if(baseUrl===previewBaseUrl && basePath===previewBasePath && cname===""){
    if(released)throw Error("Refusing production release on the GitHub Pages review URL.");
    return {mode:"preview",artifact:"dist",serveBase:previewBasePath+"/"};
  }
  const rootUrl=baseUrl===canonical.slice(0,-1)||baseUrl==="http://"+ownerHost;
  if(!rootUrl||basePath!==""||cname!==ownerHost)throw Error("Unexpected GitHub Pages domain/base; refusing deployment.");
  if(!released)return {mode:"root-review",artifact:"dist",serveBase:"/"};
  if(baseUrl!==canonical.slice(0,-1)||httpsEnforced!=="true")throw Error("Production requires the exact HTTPS primary domain and Pages HTTPS enforcement.");
  return {mode:"production",artifact:"dist-production",serveBase:"/"};
}

export function validateReleaseReceipt(raw){
  if(!raw)throw Error("Missing private owner-approved production receipt.");
  let receipt;
  try{receipt=JSON.parse(raw.replace(/^\uFEFF/,""))}catch{throw Error("Invalid private production receipt JSON.")}
  if(receipt?.canonical!==canonical)throw Error("Private production receipt does not approve the exact primary canonical URL.");
  return receipt;
}
