const {test}=require('node:test'),assert=require('node:assert/strict');
const {generate,generalChat,MODEL}=require('../gemini-chat');
const base={prompt:'hello',system:'safe',key:'not-a-real-key'};
test('native Gemini adapter sends protected key and extracts answer',async()=>{
 let call;const fetcher=async(url,opts)=>{call={url,opts};return {response:{ok:true,status:200},text:JSON.stringify({candidates:[{content:{parts:[{text:'Hello'}]}}]})}};
 const output=await generate({...base,fetcher});assert.equal(output,'Hello');assert.match(call.url,new RegExp(MODEL));assert.equal(call.opts.headers['x-goog-api-key'],base.key);assert.equal(JSON.parse(call.opts.body).systemInstruction.parts[0].text,'safe');
});
test('default chat returns Gemini; no key and error fall back',async()=>{
 let count=0;const fallback=async()=>{count++;return [{provider:'OpenAI',ok:true,answer:'fallback'}]};
 const fetcher=async()=>({response:{ok:true,status:200},text:JSON.stringify({candidates:[{content:{parts:[{text:'gemini'}]}}]})});
 assert.equal((await generalChat({...base,fetcher,fallback})).results[0].answer,'gemini');assert.equal(count,0);
 assert.equal((await generalChat({...base,key:'',fetcher,fallback})).results[0].answer,'fallback');
 assert.equal((await generalChat({...base,fetcher:async()=>{throw Error('failure')},fallback})).results[0].answer,'fallback');
 assert.equal((await generalChat({...base,fetcher:async()=>({response:{ok:true,status:200},text:'{}'}),fallback})).results[0].answer,'fallback');assert.equal(count,3);
});
test('diagnostics report missing keys, provider errors and redact keys',async()=>{
 const fallback=async()=>[{provider:'OpenAI',ok:true,answer:'fallback'}];
 let result=await generalChat({...base,key:'',fetcher:null,fallback});assert.equal(result.diagnostic.keyPresent,false);assert.equal(result.diagnostic.status,'skipped');
 result=await generalChat({...base,fetcher:async()=>({response:{ok:false,status:403},text:JSON.stringify({error:{message:'invalid '+base.key}})}),fallback});assert.equal(result.diagnostic.httpStatus,403);assert.equal(result.diagnostic.error,'invalid [redacted]');assert.equal(result.results[0].answer,'fallback');
 result=await generalChat({...base,fetcher:async()=>{throw Error('Remote request timed out.')},fallback});assert.equal(result.diagnostic.error,'Remote request timed out.');assert.equal(result.diagnostic.httpStatus,null);
 result=await generalChat({...base,key:'',fallback:async()=>{throw Error('none')}});assert.equal(result.results[0].ok,false);assert.equal(result.diagnostic.status,'skipped');
});
test('primary timeout after 503 proceeds to alternate',async()=>{
 let n=0;const result=await generalChat({...base,wait:async()=>{},fallback:async()=>{throw Error('fallback not expected')},fetcher:async()=>{n++;if(n===1)return {response:{ok:false,status:503},text:'{}'};if(n===2)throw Error('Remote request timed out.');return {response:{ok:true,status:200},text:'{"candidates":[{"content":{"parts":[{"text":"alternate works"}]}}]}'};}});assert.equal(result.results[0].provider,'gemini-3-flash-preview');assert.equal(n,3);
});
test('retries busy primary then switches to alternate with backoff',async()=>{
 const {ALTERNATE}=require('../gemini-chat');const urls=[],delays=[];let fallbackCalled=0;
 const result=await generalChat({...base,wait:async n=>delays.push(n),fallback:async()=>{fallbackCalled++;return []},fetcher:async(url,opts)=>{urls.push(url);assert.equal(opts.timeoutMs,30000);return urls.length<=2?{response:{ok:false,status:503},text:JSON.stringify({error:{message:'busy'}})}:{response:{ok:true,status:200},text:JSON.stringify({candidates:[{content:{parts:[{text:'alternate answer'}]}}]})}}});
 assert.equal(result.results[0].provider,ALTERNATE);assert.equal(result.diagnostic.attempts.length,3);assert.deepEqual(delays,[500]);assert.equal(fallbackCalled,0);
});
test('rate limit retry succeeds, authentication errors do not retry',async()=>{
 let n=0;const fallback=async()=>[{provider:'OpenAI',ok:true,answer:'fallback'}];const wait=async()=>{};
 let result=await generalChat({...base,wait,fallback,fetcher:async()=>++n===1?{response:{ok:false,status:429},text:'{}'}:{response:{ok:true,status:200},text:'{"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}'}});assert.equal(result.results[0].answer,'ok');assert.equal(n,2);
 n=0;result=await generalChat({...base,wait,fallback,fetcher:async()=>{n++;return {response:{ok:false,status:403},text:'{}'}}});assert.equal(n,1);assert.equal(result.results[0].provider,'OpenAI');
});
test('fast chat attempts Gemini once with a short budget then uses fallback',async()=>{let n=0;const result=await generalChat({...base,fast:true,fetcher:async(u,o)=>{n++;assert.equal(o.timeoutMs,8000);return {response:{ok:false,status:503},text:'{}'}},fallback:async()=>[{provider:'OpenAI',ok:true,answer:'fallback'}]});assert.equal(n,1);assert.equal(result.results[0].answer,'fallback');assert.equal(result.diagnostic.attempts.length,1)});
