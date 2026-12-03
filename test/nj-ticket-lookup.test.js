'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {lookup,entries}=require('../public/nj-ticket-lookup');
test('exact citation retrieves speeding bands',()=>{const x=lookup('NJSA 39:4-98 10 MPH over');assert.equal(x.citation,'39:4-98');assert.match(x.amount,/10–14: \$96/);assert.match(x.points,/1–14 mph over: 2/);});
test('no partial subsection, unsupported citation, or multi-charge guess',()=>{for(const q of ['39:4-98.7','39:4-97a','39:4-97(a)','39:4-999','speeding','39:4-97 and 39:4-98'])assert.equal(lookup(q),null,q);});
test('unknown points and missing amount are distinct from zero',()=>{assert.equal(entries['39:3-29'].points,null);assert.equal(entries['39:4-96'].amount,null);});
test('condition restrictions are retained',()=>{assert.match(entries['39:4-98'].note,/Court appearance/);assert.match(entries['39:4-88'].note,/commercial/);assert.match(entries['39:4-97'].note,/personal injury/);});
test('click adds a source-linked lookup without replacing existing answer',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 function element(){return {children:[],append(...xs){this.children.push(...xs)},textContent:''};}
 const answer=element(),question={value:'39:4-98'},button={addEventListener(type,fn){this.listener=fn;}};
 answer.children.push({textContent:'existing cautious guidance'});
 const document={getElementById(id){return {askTicketBtn:button,ticketQuestion:question,ticketAnswer:answer}[id]},createElement:element,createTextNode(s){return {textContent:s}}};
 vm.runInNewContext(fs.readFileSync('public/nj-ticket-lookup.js','utf8'),{window:{document},document});button.listener();
 assert.equal(answer.children[0].textContent,'existing cautious guidance');
 const section=answer.children[1];assert.match(section.children[1].textContent,/10–14: \$96/);assert.equal(section.children[3].href,'https://njcourts.gov/sites/default/files/courts/municipal/svbschedule-new.pdf');
});
