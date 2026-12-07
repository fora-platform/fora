# Build FORA's sample file from FOR-instance CULS plot 2 (CC BY 4.0): random thinning,
# classes remapped to ASPRS codes; coordinates, intensity, RGB, treeID kept.
import sys, laspy, numpy as np
src, dst, keep = sys.argv[1], sys.argv[2], int(sys.argv[3])
las = laspy.read(src)
n = len(las.points)
idx = np.sort(np.random.default_rng(20261208).choice(n, size=keep, replace=False))
out = laspy.LasData(las.header)
out.points = las.points[idx].copy()
c = np.asarray(out.classification).copy()
m = np.array([0, 3, 2, 1, 5, 5, 5], dtype=np.uint8)   # FOR-instance 0..6 -> ASPRS
out.classification = m[c]
out.write(dst)
chk = laspy.read(dst)
print('written', dst, len(chk.points), 'points; classes', dict(zip(*[a.tolist() for a in np.unique(np.asarray(chk.classification), return_counts=True)])))
# per-tree height and crown diameter from the annotated points of the full-density source
x, y, z, tid, cl = map(np.asarray, (las.x, las.y, las.z, las.treeID, las.classification))
g = cl == 2
import csv
dbh = {int(r['treeID']): float(r['DBH']) for r in csv.DictReader(open(sys.argv[4]))}
print('treeID  H(m)  CD(m)  DBH_field  DBH1_ps')
rows = []
for t in np.unique(tid):
    if t == 0: continue
    k = tid == t
    cx, cy = x[k].mean(), y[k].mean()
    near = g & (np.hypot(x - cx, y - cy) < 2.5)
    z0 = np.median(z[near]) if near.any() else z[g].min()
    h = z[k].max() - z0
    cd = (np.ptp(x[k]) + np.ptp(y[k])) / 2
    d1 = max(0, -5.22 + 1.65 * h + 2.35 * cd)
    rows.append((int(t), h, cd, dbh.get(int(t)), d1))
    print('%6d %5.1f %5.1f  %8s  %6.1f' % (t, h, cd, dbh.get(int(t)), d1))
r = [(a[3], a[4]) for a in rows if a[3] is not None]
f, p = np.array(r).T
print('n=%d  field mean %.1f  model mean %.1f  bias %.1f cm  RMSE %.1f cm' % (len(r), f.mean(), p.mean(), (p - f).mean(), np.sqrt(((p - f) ** 2).mean())))
