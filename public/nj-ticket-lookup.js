(function(root){
'use strict';
const court='https://njcourts.gov/sites/default/files/courts/municipal/svbschedule-new.pdf';
const points='https://nj.gov/mvc/license/points-schedule.htm';
const surcharge='https://nj.gov/mvc/license/surcharge.htm';
const entries={
 '39:4-98':{name:'Speeding',amount:'1–9 mph over: $86 (Safe Corridor or Construction Zone $141); 10–14: $96 (Safe Corridor, Construction Zone or 65 mph area $161); 15–19: $106 (such zones $181); 20–24: $201; 25–29: $221; 30–34: $241; 35–39: $261.',points:'1–14 mph over: 2; 15–29: 4; 30 or more: 5.',note:'The schedule says 15–39 mph over is not payable through the bureau for commercial driving license holders. Court appearance required for 20 mph or more over in Safe Corridor or Construction Zone, or 40 mph or more over. Confirm other zone circumstances with the court.'},
 '39:4-97':{name:'Careless driving',amount:'No accident involving personal injury: $86; Safe Corridor, Construction Zone or 65 mph area: $141.',points:'2',note:'An accident resulting in personal injury cannot be paid through the Violations Bureau.'},
 '39:4-81':{name:'Failure to observe traffic signal',amount:'$86; Safe Corridor, Construction Zone or 65 mph area: $141.',points:'2; MVC lists red light camera violations as 0 points.'},
 '39:4-88':{name:'Failure to obey regulations in marked lanes',amount:'$186; Safe Corridor, Construction Zone or 65 mph area: $291.',points:'2',note:'Not payable through the bureau for commercial driving license holders.'},
 '39:4-89':{name:'Following another vehicle too closely',amount:'$86; Safe Corridor, Construction Zone or 65 mph area: $141.',points:'5',note:'Not payable through the bureau for commercial driving license holders.'},
 '39:3-29':{name:'Failure to possess or refusal to exhibit documents',amount:'$181 per offense, limited to driver’s license or registration.',points:null,note:'Insurance identification card offenses described in the schedule are not payable through the bureau.'},
 '39:3-76.2f':{name:'Failure to wear seat belt',amount:'$47.',points:null},
 '39:4-96':{name:'Reckless driving',amount:null,points:'5',note:'Not finding a payable amount does not mean there is no penalty.'}
};
function lookup(q){
 const matches=[...String(q).matchAll(/(?<![\w:])39\s*:\s*[34]\s*-\s*\d+(?:\.\d+)?[a-z]?(?:\s*\([a-z0-9]+\))?(?![\w.])/gi)];
 if(matches.length!==1)return null;
 const citation=matches[0][0].replace(/\s/g,'').toLowerCase();
 return Object.hasOwn(entries,citation)?{citation,...entries[citation]}:null;
}
function render(el,q){
 const data=lookup(q),section=document.createElement('section');
 const heading=document.createElement('strong');heading.textContent='New Jersey schedule lookup (dated reference)';section.append(heading);
 const p=document.createElement('p');p.textContent=data ? `If this is a New Jersey ticket, N.J.S.A. ${data.citation}: ${data.name}. ${data.amount ? 'Published payable amounts including applicable assessments and costs: '+data.amount : 'No payable figure for this offense was found in the dated statewide schedule.'} MVC points: ${data.points || 'No points figure is listed for this citation in the MVC schedule; do not assume zero.'} ${data.note || ''}` : 'No exact supported New Jersey citation was identified. The state schedules may contain a figure, but this limited lookup cannot verify one. Enter one exact citation, such as 39:4-98.';section.append(p);
 const warning=document.createElement('p');warning.textContent='Court schedule updated July 29, 2021; checked December 2, 2026. MVC pages checked December 2, 2026; publication dates not stated. These are not live balances or a finding of guilt. Amounts may have changed, conditions and court appearance rules apply, and MVC surcharges can be separate. Confirm with the court and MVC.';section.append(warning);
 for(const [label,url] of [['NJ Courts schedule',court],['MVC points schedule',points],['MVC surcharges',surcharge]]){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;section.append(a,document.createTextNode(' '));}el.append(section);
}
if(typeof module!=='undefined'&&module.exports)module.exports={lookup,entries,court,points,surcharge};
if(root.document)root.document.getElementById('askTicketBtn').addEventListener('click',()=>{const q=root.document.getElementById('ticketQuestion').value.trim();if(q)render(root.document.getElementById('ticketAnswer'),q);});
})(typeof window==='undefined'?globalThis:window);
