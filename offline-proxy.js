'use strict';
const fs=require('node:fs'),path=require('node:path');const {Readable}=require('node:stream');const {pipeline}=require('node:stream/promises');
const prefix='https://github.com/1wb1965197116-jpg/RoadGuardian-AI-GPS-PRO-MAX/releases/download/';
module.exports=async function(req,res,id){
 try{
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'public/offline-areas.json'),'utf8'));
  const item=/^[a-z0-9-]+$/.test(id)&&manifest.areas.find(x=>x.id===id);
  if(!item||!Number.isSafeInteger(item.bytes)||item.bytes<=0||item.bytes>=2147483648||!/^[-._a-zA-Z0-9]+\.pmtiles$/.test(item.asset||'')||!/^[-._a-zA-Z0-9]+$/.test(item.release||'')){res.writeHead(404);return res.end('Unknown area');}
  let start=0,end=item.bytes-1;const range=req.headers.range;
  if(range){const match=/^bytes=(\d+)-(\d+)$/.exec(range);if(!match){res.writeHead(416,{'content-range':'bytes */'+item.bytes});return res.end();}start=Number(match[1]);end=Number(match[2]);if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||end>=item.bytes){res.writeHead(416,{'content-range':'bytes */'+item.bytes});return res.end();}}
  const abort=new AbortController();res.on('close',()=>abort.abort());const headers=range?{range:'bytes='+start+'-'+end}:{};
  const url=prefix+encodeURIComponent(item.release)+'/'+encodeURIComponent(item.asset);
  const first=await fetch(url,{redirect:'manual',signal:abort.signal,headers});if(![301,302,303,307,308].includes(first.status))throw Error('Unexpected release response');
  const dest=new URL(first.headers.get('location'));if(dest.protocol!=='https:'||dest.hostname!=='release-assets.githubusercontent.com'||dest.port||dest.username||dest.password)throw Error('Untrusted redirect');
  const upstream=await fetch(dest,{redirect:'manual',signal:abort.signal,headers});const expected=end-start+1;
  if(upstream.status!==(range?206:200)||!upstream.body||Number(upstream.headers.get('content-length'))!==expected)throw Error('Unexpected size or status');
  if(range&&upstream.headers.get('content-range')!=='bytes '+start+'-'+end+'/'+item.bytes)throw Error('Unexpected range');
  const out={'content-type':'application/octet-stream','content-length':expected,'accept-ranges':'bytes','cache-control':'no-store','x-content-type-options':'nosniff'};if(range)out['content-range']='bytes '+start+'-'+end+'/'+item.bytes;
  res.writeHead(range?206:200,out);await pipeline(Readable.fromWeb(upstream.body),res);
 }catch(e){if(!res.headersSent){res.writeHead(502,{'content-type':'text/plain'});res.end('Map download unavailable');}else res.destroy();}
};
