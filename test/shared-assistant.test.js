'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('separate pages use one reusable assistant frame and stop voice on close',()=>{
 for(const name of ['boat','plane','train','bus','compass'])assert.match(fs.readFileSync('public/'+name+'.html','utf8'),/shared-assistant\.js\?v=1/);
 let stopped=0,created=[];function elem(tag){const e={tag,style:{},children:[],events:{},setAttribute(){},addEventListener(n,f){this.events[n]=f},append(...v){this.children.push(...v)},focus(){},contentWindow:{RGStopAssistant(){stopped++}}};created.push(e);return e};const body=elem('body'),win={addEventListener(){}};win.top=win.self=win;const ctx={window:win,document:{createElement:elem,body}};vm.runInNewContext(fs.readFileSync('public/shared-assistant.js','utf8'),ctx);const button=body.children[0];button.events.click();assert.equal(created.filter(e=>e.tag==='iframe').length,1);const layer=body.children[1];layer.children[0].events.click();assert.equal(stopped,1);button.events.click();assert.equal(created.filter(e=>e.tag==='iframe').length,1);assert.equal(layer.hidden,false);
 assert.match(fs.readFileSync('public/dashcam.js','utf8'),/assistantEmbed.*startSystems/);
});
