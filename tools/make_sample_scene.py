# Start-page scene and field DBH list for FORA, from FOR-instance CULS plot 2 (CC BY 4.0).
import sys, json, csv, laspy, numpy as np
src, dbhcsv, outdir, keep = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
las = laspy.read(src)
x, y, z, tid, cl = map(np.asarray, (las.x, las.y, las.z, las.treeID, las.classification))
x0, y0 = x.min(), y.min()
# ground grid (1 m, minimum of terrain points, gaps filled with the plot median)
gx, gy = ((x - x0)).astype(int), ((y - y0)).astype(int)
W, H = gx.max() + 1, gy.max() + 1
grid = np.full((W, H), np.inf); g = cl == 2
np.minimum.at(grid, (gx[g], gy[g]), z[g]); grid[~np.isfinite(grid)] = np.median(z[g])
zn = np.clip(z - grid[gx, gy], 0, None)
dbh = {int(r['treeID']): float(r['DBH']) for r in csv.DictReader(open(dbhcsv))}
ids = [int(t) for t in np.unique(tid) if t]
trees = []
for i, t in enumerate(ids):
    k = tid == t
    trees.append(dict(i=i + 1, id=t, x=round(float(x[k].mean() - x0), 2), y=round(float(y[k].mean() - y0), 2), e=round(float(x[k].mean()), 2), n=round(float(y[k].mean()), 2),
                      h=round(float(zn[k].max()), 1), cd=round(float((np.ptp(x[k]) + np.ptp(y[k])) / 2), 1), dbh=dbh.get(t)))
lut = np.zeros(int(tid.max()) + 1, np.uint8)
for tr in trees: lut[tr['id']] = tr['i']
rng = np.random.default_rng(20261208)
# fewer ground points, all else by chance
w = np.where(cl == 2, 0.35, 1.0); idx = np.sort(rng.choice(len(x), size=keep, replace=False, p=w / w.sum()))
q = np.stack([(x[idx] - x0) * 100, (y[idx] - y0) * 100, zn[idx] * 100], 1).round().astype('<i2')
with open(outdir + '/hero.pts', 'wb') as f:
    f.write(q.tobytes()); f.write(lut[tid[idx]].tobytes())
meta = dict(n=int(keep), w=round(float(x.max() - x0), 2), d=round(float(y.max() - y0), 2), maxH=round(float(zn.max()), 1), e0=round(float(x0), 2), n0=round(float(y0), 2), epsg=25833, trees=trees)
json.dump(meta, open(outdir + '/hero.json', 'w'), separators=(',', ':'))
print(len(trees), 'trees; with field DBH:', sum(1 for t in trees if t['dbh']), '; maxH', meta['maxH'], '; bin bytes', keep * 7)
print(trees[0])
