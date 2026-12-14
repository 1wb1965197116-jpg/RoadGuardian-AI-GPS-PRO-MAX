import csv,io,json,zipfile,collections,datetime,sys
z=zipfile.ZipFile(sys.argv[1])
def rows(n):return list(csv.DictReader(io.TextIOWrapper(z.open(n),encoding='utf-8-sig')))
routes={r['route_id']:r for r in rows('routes.txt') if r['route_type']=='2'}
trips=[t for t in rows('trips.txt') if t['route_id'] in routes]
triproute={t['trip_id']:t['route_id'] for t in trips}
stopids=collections.defaultdict(set)
for st in rows('stop_times.txt'):
 if st['trip_id'] in triproute: stopids[triproute[st['trip_id']]].add(st['stop_id'])
stops={s['stop_id']:s for s in rows('stops.txt')}
shapes=collections.defaultdict(list)
for p in rows('shapes.txt'):shapes[p['shape_id']].append((int(p['shape_pt_sequence']),float(p['shape_pt_lat']),float(p['shape_pt_lon'])))
selected={}
for t in trips:
 p=shapes[t['shape_id']]; rid=t['route_id']
 if len(p)>len(selected.get(rid,[])):selected[rid]=p
out=[]
for rid,shape in selected.items():
 r=routes[rid]; ss=[]
 for sid in sorted(stopids[rid]):
  s=stops.get(sid)
  if s and s['stop_lat'] and s['stop_lon']:ss.append({'name':s['stop_name'],'lat':float(s['stop_lat']),'lon':float(s['stop_lon'])})
 out.append({'id':rid,'name':r['route_long_name'],'color':r['route_color'],'points':[[lat,lon] for _,lat,lon in sorted(shape)],'stops':ss})
json.dump({'downloaded_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':'https://www.njtransit.com/rail_data.zip','routes':out},open('public/njt-rail-routes.json','w'),separators=(',',':'))
print('routes',len(out),'stops',sum(len(x['stops']) for x in out))
