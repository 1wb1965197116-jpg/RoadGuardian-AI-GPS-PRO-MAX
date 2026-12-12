'use strict';
// Foundation only. Never deploy without authentication, consent UI, and a security review.
const crypto=require('node:crypto');
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
function freshPosition(row,now=Date.now()){return !!row&&row.consent===true&&row.revoked!==true&&Number.isFinite(row.lat)&&Number.isFinite(row.lon)&&Number.isFinite(Date.parse(row.updated_at))&&Date.parse(row.updated_at)<=now&&now-Date.parse(row.updated_at)<=120000;}
function visible(members,viewer,now=Date.now()){if(!viewer||viewer.consent!==true||viewer.revoked===true)return [];return members.filter(m=>m.id!==viewer.id&&freshPosition(m,now)).map(m=>({id:m.id,name:m.name,lat:m.lat,lon:m.lon,updated_at:m.updated_at,mode:m.mode}));}
function newInvite(){return crypto.randomBytes(32).toString('base64url');}
module.exports={hash,freshPosition,visible,newInvite};
