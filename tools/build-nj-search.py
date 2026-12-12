# Prototype: export the Geofabrik NJ PBF to nj-all.geojsonl with osmium first.
# Non-point coordinates use the first vertex, not verified entrances.
import json,gzip,collections
out=gzip.open('new-jersey-search.json.gz','wt',encoding='utf8',compresslevel=6);out.write('['); count=0
for line in open('nj-all.geojsonl'):
 try:f=json.loads(line.lstrip(chr(30))); p=f['properties'];g=f['geometry']; name=p.get('name');n=p.get('addr:housenumber');street=p.get('addr:street');city=p.get('addr:city');
 except Exception:continue
 if not name and not (n and street):continue
 if g['type']=='Point':lon,lat=g['coordinates'][:2]
 else:
  c=g['coordinates']
  while c and isinstance(c[0],list):c=c[0]
  if not c or len(c)<2:continue
  lon,lat=c[:2]
 text=', '.join(x for x in [(' '.join(str(v) for v in (n,street) if v) if n and street else name),city,'New Jersey'] if x)
 if name and n and street:text=name+', '+text
 if count:out.write(',')
 json.dump([text,round(lat,6),round(lon,6)],out,ensure_ascii=False,separators=(',',':'));count+=1
out.write(']');out.close();print('records',count)
