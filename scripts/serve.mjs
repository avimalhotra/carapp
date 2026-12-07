import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root = new URL('../www/', import.meta.url);
const types = {html:'text/html',css:'text/css',js:'text/javascript'};
const portArg = process.argv.indexOf('--port');
const port = Number(process.env.PORT || (portArg > 0 && process.argv[portArg+1]) || 5173);
createServer(async (req,res)=>{
  try {
    const path = new URL(req.url,'http://localhost').pathname;
    const file = new URL('.'+(path==='/'?'/index.html':path), root);
    if (!file.href.startsWith(root.href)) throw Error();
    const data = await readFile(fileURLToPath(file));
    res.writeHead(200,{'Content-Type':types[file.pathname.split('.').pop()] || 'application/octet-stream'});
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
}).listen(port,()=>console.log('Apex dashboard on http://localhost:'+port));
