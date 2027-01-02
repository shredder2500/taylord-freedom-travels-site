import { servicePath, serviceRoutes } from "../src/service-routes.js";
import { trips } from "../src/trips.js";
import { photoVariants, previewPhotoOmissions } from "../src/photo-variants.js";

export const launchPages = [
  {
    path:"",
    photo:"hero",
    title:"Taylor'd Freedom Travels | Personalized travel. Extraordinary experiences.",
    description:"Personalized cruises, couples' escapes and all-inclusive vacations with travel advisor Dalena Taylor.",
  },
  ...Object.keys(serviceRoutes).map(id=>({
    path:servicePath(id),photo:id,
    title:trips[id].name+" | Taylor'd Freedom Travels",
    description:trips[id].intro,
  }))
].map(page=>({...page,image:photoVariants[previewPhotoOmissions.includes(page.photo)?'hero':page.photo].at(-1)}));
export const htmlEscape = s=>String(s).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
