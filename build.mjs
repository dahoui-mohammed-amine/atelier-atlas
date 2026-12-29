import {readFile,writeFile} from "node:fs/promises";

const root=new URL("./",import.meta.url);
const files=await Promise.all(["index.html","style.css","ml.js","app.js","photos.js"].map(
  name=>readFile(new URL("src/"+name,root),"utf8")
));
const [html,style,engine,app,photos]=files;
await writeFile(new URL("atelier-atlas.html",root),html
  .replace("/* STYLES */",()=>style)
  .replace("/* ENGINE */",()=>engine)
  .replace("/* APP */",()=>app)
  .replace("/* PHOTOS */",()=>photos));
