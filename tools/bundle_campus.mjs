import fs from "node:fs";
// Builds GBPUAT-Campus-3D.html from campus/ without Rust; the same as twin/src/bundle.rs. Usage, at the root: node tools/bundle_campus.mjs
let h=fs.readFileSync("campus/index.html","utf8"),n=0;
h=h.replace(/<script src="([^"]+)"[^>]*><\/script>/g,(_,s)=>{n++;return "<script>\n"+fs.readFileSync("campus/"+s,"utf8").replaceAll("</script","<\\/script")+"\n</script>"});
fs.writeFileSync("GBPUAT-Campus-3D.html",h);console.log(n,h.length);
