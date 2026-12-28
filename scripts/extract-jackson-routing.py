#!/usr/bin/env python3
# Prototype OSM data extraction only, not a routing engine. Requires pyosmium.
import json, sys, osmium
B=(40.05,-74.39,40.15,-74.29)
class Ways(osmium.SimpleHandler):
 def __init__(self): super().__init__(); self.ways=[]; self.ids=set()
 def way(self,w):
  tags=dict(w.tags)
  if 'highway' not in tags or len(w.nodes)<2:return
  try: pts=[[n.ref,round(n.lat,7),round(n.lon,7)] for n in w.nodes]
  except osmium.InvalidLocationError:return
  if not any(B[0]<=p[1]<=B[2] and B[1]<=p[2]<=B[3] for p in pts):return
  self.ids.add(w.id);self.ways.append({'id':w.id,'nodes':pts,'tags':tags})
class Extra(osmium.SimpleHandler):
 def __init__(self,ids): super().__init__();self.ids=ids;self.restrictions=[];self.places=[];self.barriers=[]
 def node(self,n):
  if not n.location.valid() or not(B[0]<=n.location.lat<=B[2] and B[1]<=n.location.lon<=B[3]):return
  t=dict(n.tags)
  if t.get('barrier'):self.barriers.append({'id':n.id,'tags':t})
  if t.get('addr:housenumber') and t.get('addr:street') or t.get('name') and any(k in t for k in ('amenity','shop','tourism','place')):
   self.places.append({'id':n.id,'lat':n.location.lat,'lon':n.location.lon,'tags':{k:v for k,v in t.items() if k.startswith('addr:') or k in ('name','amenity','shop','tourism','place')}})
 def relation(self,r):
  t=dict(r.tags)
  if t.get('type')!='restriction':return
  m=[{'type':x.type,'ref':x.ref,'role':x.role} for x in r.members]
  if any(x['type']=='w' and x['ref'] in self.ids for x in m):self.restrictions.append({'id':r.id,'tags':t,'members':m})
w=Ways();w.apply_file(sys.argv[1],locations=True);e=Extra(w.ids);e.apply_file(sys.argv[1]);out={'region':'jackson-test','bbox':B,'attribution':'© OpenStreetMap contributors, ODbL','ways':w.ways,'restrictions':e.restrictions,'places':e.places,'barriers':e.barriers}
with open(sys.argv[2],'w') as f:json.dump(out,f,separators=(',',':'))
print('ways',len(w.ways),'restrictions',len(e.restrictions),'places',len(e.places),'barriers',len(e.barriers))
