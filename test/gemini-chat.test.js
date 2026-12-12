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
 assert.equal((await generalChat({...base,fetcher,fallback}))[0].answer,'gemini');assert.equal(count,0);
 assert.equal((await generalChat({...base,key:'',fetcher,fallback}))[0].answer,'fallback');
 assert.equal((await generalChat({...base,fetcher:async()=>{throw Error('failure')},fallback}))[0].answer,'fallback');
 assert.equal((await generalChat({...base,fetcher:async()=>({response:{ok:true,status:200},text:'{}'}),fallback}))[0].answer,'fallback');assert.equal(count,3);
});
