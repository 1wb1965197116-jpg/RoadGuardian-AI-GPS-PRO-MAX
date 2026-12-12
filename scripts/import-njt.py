import zipfile,csv,io,json,collections,datetime,sys
z=zipfile.ZipFile(sys.argv[1])
def rows(name): return list(csv.DictReader(io.TextIOWrapper(z.open(name),encoding='utf-8-sig')))
routes={r['route_id']:r for r in rows('routes.txt') if r['route_type']=='2'}
trips=[t for t in rows('trips.txt') if t['route_id'] in routes]
shapes=collections.defaultdict(list)
for p in rows('shapes.txt'):
 shapes[p['shape_id']].append((int(p['shape_pt_sequence']),float(p['shape_pt_lat']),float(p['shape_pt_lon'])))
# Render one full shape per route, choosing the one with most original points.
selected={}
for t in trips:
 p=shapes[t['shape_id']]
 if len(p)>len(selected.get(t['route_id'],[])): selected[t['route_id']]=p
out={'stops':rows('stops.txt'),'trips':trips,'stop_times':rows('stop_times.txt'),'calendar_dates':rows('calendar_dates.txt'),'downloaded_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'routes':[{'name':routes[k]['route_long_name'],'color':routes[k]['route_color'],'points':[[lat,lon] for _,lat,lon in sorted(v)]} for k,v in selected.items()]}
open('public/njt-rail-shapes.json','w').write(json.dumps(out,separators=(',',':')))
print('routes',len(out['routes']))
