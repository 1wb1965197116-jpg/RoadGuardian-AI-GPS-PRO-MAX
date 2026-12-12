'use strict';
// The DB coordinates this service's own instances, not other Pelyr account clients.
async function reserve(pool,budget,waitMs=61000){
 if(!pool)return false;
 const r=await pool.query(`INSERT INTO rg_ais_budget (budget,next_at) VALUES ($1,now()+($2::double precision * interval '1 millisecond')) ON CONFLICT (budget) DO UPDATE SET next_at=now()+($2::double precision * interval '1 millisecond') WHERE rg_ais_budget.next_at<=now() RETURNING budget`,[budget,waitMs]);return r.rowCount===1;
}
async function extend(pool,budget,waitMs){await pool.query(`UPDATE rg_ais_budget SET next_at=GREATEST(next_at,now()+($2::double precision * interval '1 millisecond')) WHERE budget=$1`,[budget,waitMs]);}
module.exports={reserve,extend};
