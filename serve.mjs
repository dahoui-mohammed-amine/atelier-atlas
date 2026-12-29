import {createServer} from "node:http";
import {readFile} from "node:fs/promises";

const host="127.0.0.1";
const port=Number(process.argv[2] ?? 8765);
if (!Number.isInteger(port) || port<1 || port>65535) {
  console.error("Usage : node serve.mjs [port de 1 à 65535]");
  process.exit(1);
}

const page=new URL("atelier-atlas.html",import.meta.url);
const server=createServer(async (request,response)=>{
  const path=request.url.split("?",1)[0];
  if (path!=="/" && path!=="/atelier-atlas.html") {
    response.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"}).end("Page introuvable.");
    return;
  }
  if (request.method!=="GET" && request.method!=="HEAD") {
    response.writeHead(405,{Allow:"GET, HEAD"}).end();
    return;
  }
  try {
    const html=await readFile(page);
    response.writeHead(200,{
      "Content-Type":"text/html; charset=utf-8",
      "Content-Length":html.length,
      "Cache-Control":"no-cache",
    });
    response.end(request.method==="HEAD" ? undefined : html);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500,{"Content-Type":"text/plain; charset=utf-8"})
      .end("Le fichier atelier-atlas.html manque. Lance node build.mjs puis recharge la page.");
  }
});

server.on("error",error=>{
  console.error(error.code==="EADDRINUSE" ?
    `Le port ${port} est occupé. Essaie node serve.mjs ${port===65535 ? 8765 : port+1}.` :
    error.message);
  process.exitCode=1;
});
server.listen(port,host,()=>console.log(`Atelier Atlas · http://${host}:${port}`));
