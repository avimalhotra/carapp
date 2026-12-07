import {build} from 'esbuild';
import {cp,readFile,writeFile,access} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';

const platform = process.argv[2];
if (!['android','ios'].includes(platform)) throw Error('Use npm run native -- ios or npm run native -- android');
await cp('www','dist',{recursive:true});
await build({entryPoints:['scripts/bridge.js'],bundle:true,outfile:'dist/bridge.js',format:'iife'});
const html = await readFile('dist/index.html','utf8');
await writeFile('dist/index.html', html.replace('<script type="module"', '<script src="./bridge.js"></script><script type="module"'));
const cap = (...args)=>execFileSync('node_modules/.bin/cap',args,{stdio:'inherit'});
const exists = await access(platform).then(()=>true,()=>false);
if (!exists) cap('add',platform);
if (platform==='android'){
  const path='android/app/src/main/AndroidManifest.xml';
  let xml=await readFile(path,'utf8');
  for(const kind of ['FINE','COARSE']){
    const key='android.permission.ACCESS_'+kind+'_LOCATION';
    if (!xml.includes(key)) xml=xml.replace('</manifest>','    <uses-permission android:name="'+key+'" />\n</manifest>');
  }
  await writeFile(path,xml);
} else {
  const path='ios/App/App/Info.plist';
  let plist=await readFile(path,'utf8');
  for (const key of ['NSLocationWhenInUseUsageDescription','NSLocationAlwaysAndWhenInUseUsageDescription']){
    if(!plist.includes('<key>'+key+'</key>')) plist=plist.replace(/<\/dict>\s*<\/plist>/,'<key>'+key+'</key>\n<string>Apex uses your location while open to measure speed and time your run.</string>\n</dict>\n</plist>');
  }
  await writeFile(path,plist);
}
cap('sync',platform);
