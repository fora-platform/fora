import{useState,useRef,useEffect,useLayoutEffect,useCallback,useMemo}from"react";
import*as THREE from"three";

import{parseLAS}from"./lasParser.js";
import{getLasInfo}from"./lasInfo.js";
import{readCRS,looksLikeDegrees,epsgName,COMMON_CRS}from"./crs.js";
import{intensityRange,intensityLevel,buildColours,paintPoints}from"./pointColours.js";
import{carryFieldMeasurements}from"./fieldCarry.js";
import Landing,{Logo,SAMPLE_URL,SAMPLE_META_URL,SAMPLE_DOI}from"./Landing.jsx";
import{THEME,FONT,MONO,FS}from"./theme.js";
import{toDecimalComma}from"./csvFormat.js";
import{standCarbon,treeCarbon,IPCC_CF,ipccRootToShoot}from"./carbon.js";
import{SPECIES,spName}from"./species.js";
import{dbhChoice,dbhModelsFor,evalDbh,dbhSpread,dominantHeight,DBH_MODEL_BY_CODE}from"./dbhChoice.js";
import{MODEL_BY_CODE}from"./biomassLibrary.js";
import{DEFAULT_SCOPE,SCOPE_LABEL,STATUS_EN,biomassChoice,modelsFor,evalModel,standSpread,carbonSpread,SONMEZ_COMPONENTS}from"./modelChoice.js";
import{buildInventoryPDF}from"./inventoryReport.js";
import{isLaz,makeLazToLas}from"./lazLoader.js";
import lazWasmUrl from"laz-perf/lib/web/laz-perf.wasm?url";
import{layerOf,classifyByHeight,layerSummary,VEG_THRESHOLDS,LAYER_COLOURS}from"./vegLayers.js";

// LAZ: laz-perf (WebAssembly) is loaded only when a .laz is opened; Vite serves
// the .wasm from its own assets folder, so tell the loader where it is
const lazToLas=makeLazToLas(async()=>{const{createLazPerf}=await import("laz-perf");return createLazPerf({locateFile:p=>p.endsWith(".wasm")?lazWasmUrl:p});});

// ASPRS classification colours (ground, low/med/high vegetation, building, water)
const CLS_COL={0:[0.6,0.6,0.6],1:[0.7,0.7,0.7],2:[0.65,0.45,0.25],3:[0.55,0.75,0.35],
4:[0.35,0.65,0.25],5:[0.15,0.5,0.15],6:[0.8,0.45,0.4],7:[0.9,0.3,0.3],9:[0.25,0.5,0.85]};
const clsCol=c=>CLS_COL[c]||[0.5,0.5,0.5];
// --- core ---
function gB(p){let x0=1/0,x1=-1/0,y0=1/0,y1=-1/0,z0=1/0,z1=-1/0;for(let i=0;i<p.x.length;i++){if(p.x[i]<x0)x0=p.x[i];if(p.x[i]>x1)x1=p.x[i];if(p.y[i]<y0)y0=p.y[i];if(p.y[i]>y1)y1=p.y[i];if(p.z[i]<z0)z0=p.z[i];if(p.z[i]>z1)z1=p.z[i];}return{x0,x1,y0,y1,z0,z1};}
function makeNorm(pts,cs=2){const b=gB(pts),cols=Math.ceil((b.x1-b.x0)/cs)+1,rows=Math.ceil((b.y1-b.y0)/cs)+1;const gnd=new Float32Array(rows*cols).fill(1/0);
for(let i=0;i<pts.x.length;i++){const c=Math.floor((pts.x[i]-b.x0)/cs),r=Math.floor((pts.y[i]-b.y0)/cs);if(pts.z[i]<gnd[r*cols+c])gnd[r*cols+c]=pts.z[i];}
for(let p=0;p<3;p++)for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){if(gnd[r*cols+c]<1/0)continue;let s=0,n=0;for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<rows&&nc>=0&&nc<cols&&gnd[nr*cols+nc]<1/0){s+=gnd[nr*cols+nc];n++;}}if(n)gnd[r*cols+c]=s/n;}
const z=new Float32Array(pts.x.length);for(let i=0;i<pts.x.length;i++){const c=Math.floor((pts.x[i]-b.x0)/cs),r=Math.floor((pts.y[i]-b.y0)/cs),v=gnd[r*cols+c];z[i]=v<1/0?pts.z[i]-v:pts.z[i]-b.z0;}return z;}
function clipP(pts,za,cx,cy,rad,sh){const idx=[];for(let i=0;i<pts.x.length;i++){const dx=pts.x[i]-cx,dy=pts.y[i]-cy;if(sh==="circle"?dx*dx+dy*dy<=rad*rad:Math.abs(dx)<=rad&&Math.abs(dy)<=rad)idx.push(i);}
const o={x:new Float32Array(idx.length),y:new Float32Array(idx.length),z:new Float32Array(idx.length),r:new Uint8Array(idx.length),g:new Uint8Array(idx.length),b:new Uint8Array(idx.length),intensity:new Uint16Array(idx.length),classification:new Uint8Array(idx.length),hasRGB:pts.hasRGB,ox:pts.ox||0,oy:pts.oy||0};const zo=new Float32Array(idx.length);
idx.forEach((j,i)=>{o.x[i]=pts.x[j];o.y[i]=pts.y[j];o.z[i]=pts.z[j];o.r[i]=pts.r[j];o.g[i]=pts.g[j];o.b[i]=pts.b[j];o.intensity[i]=pts.intensity[j];o.classification[i]=pts.classification[j];zo[i]=za[j];});return{pts:o,zN:zo};}
function runSeg(pts,za,cell,minH,sr,vwsMode,vwsPreset,customCoef){if(!pts.x.length)return{labels:new Int32Array(0),count:0};const b=gB(pts),cols=Math.ceil((b.x1-b.x0)/cell)+1,rows=Math.ceil((b.y1-b.y0)/cell)+1;const chm=new Float32Array(rows*cols).fill(-1);
for(let i=0;i<pts.x.length;i++){const c=Math.floor((pts.x[i]-b.x0)/cell),r=Math.floor((pts.y[i]-b.y0)/cell);if(za[i]>chm[r*cols+c])chm[r*cols+c]=za[i];}
const sm=new Float32Array(rows*cols);for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){let s=0,n=0;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const nr=r+dr,nc=c+dc;if(nr>=0&&nr<rows&&nc>=0&&nc<cols&&chm[nr*cols+nc]>=0){s+=chm[nr*cols+nc];n++;}}sm[r*cols+c]=n?s/n:-1;}
const coef=vwsMode?(vwsPreset==="custom"&&customCoef?customCoef:(VWS[vwsPreset]||VWS.pine)):null;const sc=Math.ceil(sr/cell),seeds=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const h=sm[r*cols+c];if(h<minH)continue;
const r2=coef?vwsRadiusPx(h,cell,coef):sc;let mx=true;for(let dr=-r2;dr<=r2&&mx;dr++)for(let dc=-r2;dc<=r2&&mx;dc++){if(!dr&&!dc)continue;const nr=r+dr,nc=c+dc;if(nr>=0&&nr<rows&&nc>=0&&nc<cols&&sm[nr*cols+nc]>h)mx=false;}if(mx)seeds.push({r,c,h});}
if(!seeds.length)return{labels:new Int32Array(pts.x.length),count:0};const cl2=new Int32Array(rows*cols);seeds.forEach((s,i)=>{cl2[s.r*cols+s.c]=i+1;});
const ord=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(sm[r*cols+c]>=minH)ord.push({r,c,h:sm[r*cols+c]});ord.sort((a,b2)=>b2.h-a.h);
for(let p=0;p<8;p++){let ch=false;for(const{r,c}of ord){const k=r*cols+c;if(cl2[k])continue;let best=0,bh=-1;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;const nr=r+dr,nc=c+dc;if(nr>=0&&nr<rows&&nc>=0&&nc<cols){const nk=nr*cols+nc;if(cl2[nk]&&sm[nk]>bh){bh=sm[nk];best=cl2[nk];}}}if(best){cl2[k]=best;ch=true;}}if(!ch)break;}
const labels=new Int32Array(pts.x.length);for(let i=0;i<pts.x.length;i++){if(za[i]<minH)continue;const c=Math.floor((pts.x[i]-b.x0)/cell),r=Math.floor((pts.y[i]-b.y0)/cell);labels[i]=cl2[r*cols+c];}
const u=new Set(labels);u.delete(0);const rm=new Map();let seq=1;for(const v of u)rm.set(v,seq++);for(let i=0;i<labels.length;i++)labels[i]=rm.get(labels[i])||0;return{labels,count:seq-1};}
function makeMet(pts,za,labels,cnt,crownMode){if(!cnt)return[];
// One pass over the points instead of one pass per tree: the old loop was
// O(points × trees) and therefore capped at 5000 trees, silently dropping the rest.
// Points are grouped by label with a counting sort, which keeps their original
// order inside each tree, so hull sampling (and every result) is unchanged.
const n=pts.x.length,counts=new Int32Array(cnt+1);
for(let i=0;i<n;i++){const t=labels[i];if(t>0&&t<=cnt)counts[t]++;}
const start=new Int32Array(cnt+2);for(let t=1;t<=cnt;t++)start[t+1]=start[t]+counts[t];
const idx=new Int32Array(start[cnt+1]),fill=start.slice(0,cnt+1);
for(let i=0;i<n;i++){const t=labels[i];if(t>0&&t<=cnt)idx[fill[t]++]=i;}
const trees=[];for(let t=1;t<=cnt;t++){const c=counts[t];if(c<5)continue;const s0=start[t];let x0=1/0,x1=-1/0,y0=1/0,y1=-1/0,hM=0;
for(let k=s0;k<s0+c;k++){const i=idx[k],px=pts.x[i],py=pts.y[i];if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py;if(za[i]>hM)hM=za[i];}
const cdBbox=((x1-x0)+(y1-y0))/2,cpaBbox=Math.PI/4*(x1-x0)*(y1-y0);
let cd=cdBbox,cpa=cpaBbox,cdConvex=null,cpaConvex=null,cdConcave=null,cpaConcave=null,actualMode=crownMode||"bbox";
// hull input: every k-th point, at most ~500 (concave hull is O(n²)); built only when a hull is needed
let samplePts=[];if(crownMode==="convex"||crownMode==="concave"){const st=c>500?Math.ceil(c/500):1;for(let j=0;j<c;j+=st){const i=idx[s0+j];samplePts.push([pts.x[i],pts.y[i]]);}}
if((crownMode==="convex"||crownMode==="concave")&&samplePts.length>=3){const hull=convexHull(samplePts);cpaConvex=polyArea(hull);cdConvex=hullMaxD(hull);}
if(crownMode==="concave"&&samplePts.length>=4){const ch=concaveHull(samplePts,3);if(ch&&ch.length>=3){const a=polyArea(ch);
// concave hull area can't exceed convex hull area; clamp if it does
if(cpaConvex&&a>cpaConvex*1.01){cd=cdConvex;cpa=cpaConvex;actualMode="convex_fallback_invalid_concave";}
else{cpaConcave=a;cdConcave=hullMaxD(ch);cd=cdConcave;cpa=cpaConcave;}}else{cd=cdConvex;cpa=cpaConvex;actualMode="convex_fallback";}}
else if(crownMode==="convex"){cd=cdConvex;cpa=cpaConvex;}
// absolute centre coords (origin + relative) for CSV export and DTM matching
const _ox=pts.ox||0,_oy=pts.oy||0;
trees.push({id:t,cnt:c,h:hM,cd:cd,cpa:cpa,cdBbox:cdBbox,cdBboxMax:Math.max(x1-x0,y1-y0),cpaBbox:cpaBbox,cdConvex:cdConvex,cpaConvex:cpaConvex,cdConcave:cdConcave,cpaConcave:cpaConcave,crownMethod:actualMode,cx:_ox+(x0+x1)/2,cy:_oy+(y0+y1)/2,cxRel:(x0+x1)/2,cyRel:(y0+y1)/2,dbhManual:"",hManual:"",cdManual:""});}trees.sort((a,b2)=>b2.cnt-a.cnt);return trees;}
function makeArea(pts,za,mets,roi){if(!pts||!za)return"E1";if(pts.x.length<10)return"E2";if(za.length!==pts.x.length)return"E3";
const h=[];for(let i=0;i<za.length;i++)if(za[i]>0.5&&isFinite(za[i]))h.push(za[i]);if(h.length<5)return"E4:"+h.length;
h.sort((a,b2)=>a-b2);const n=h.length,p=v=>h[Math.min(n-1,Math.floor(n*v/100))],mn=h.reduce((s,v)=>s+v,0)/n;
const va=n>1?h.reduce((s,v)=>s+(v-mn)**2,0)/(n-1):0,sd=Math.sqrt(va),cv=mn>0?sd/mn*100:0;
const m4=h.reduce((s,v)=>s+(v-mn)**4,0)/n,ku=va>0?m4/va**2-3:0;
const m3=h.reduce((s,v)=>s+(v-mn)**3,0)/n,sk=va>0?m3/va**1.5:0;
const dr=t=>{let a=0;for(let i=0;i<za.length;i++)if(za[i]>t&&isFinite(za[i]))a++;return za.length>0?a/za.length:0;};
// use the real ROI area for density (circle -> pi*r^2), else the bounding box
const bb=gB(pts);let area;let areaSrc;
if(roi&&roi.shape==="circle"&&roi.r>0){area=Math.PI*roi.r*roi.r;areaSrc="circle";}
else if(roi&&roi.shape==="rect"&&roi.r>0){area=(2*roi.r)*(2*roi.r);areaSrc="rect";}
else{area=Math.max((bb.x1-bb.x0)*(bb.y1-bb.y0),1);areaSrc="bbox";}
area=Math.max(area,1);const iN=mets?mets.length:0;
return{n_pts:pts.x.length,n_veg:n,area,area_source:areaSrc,h5:p(5),h10:p(10),h25:p(25),h50:p(50),h75:p(75),h90:p(90),h95:p(95),h99:p(99),h_mean:mn,h_max:h[n-1],h_sd:sd,cv_h:cv,skewness:sk,kurtosis:ku,iqr:p(75)-p(25),variance:va,
d1:dr(p(10)),d3:dr(p(30)),d5:dr(p(50)),d7:dr(p(70)),d9:dr(p(90)),cc13:dr(1.3),itc_n:iN,itc_max:iN>0?Math.max(...mets.map(m=>m.h)):0,itc_min:iN>0?Math.min(...mets.map(m=>m.h)):0,itc_mean:iN>0?mets.reduce((s,m)=>s+m.h,0)/iN:0,density:iN>0?iN/area*10000:0};}
function exTr(pts,za,p1,p2,w=2){const dx=p2.x-p1.x,dy=p2.y-p1.y,len=Math.sqrt(dx*dx+dy*dy);if(len<.1)return[];const nx=-dy/len,ny=dx/len,res=[];
for(let i=0;i<pts.x.length;i++){const px=pts.x[i]-p1.x,py=pts.y[i]-p1.y;const al=(px*dx+py*dy)/len,pe=Math.abs(px*nx+py*ny);if(al>=0&&al<=len&&pe<=w/2)res.push({dist:al,zN:za[i]});}res.sort((a,b2)=>a.dist-b2.dist);return res;}

// Variable Window Size (VWS) — Popescu & Wynne (2004) PE&RS 70(5):589-604
// Formulas predict CROWN WIDTH (m) from canopy height (m). Window side = CW.
// Pine:      CW = 3.75105 - 0.17919·H + 0.01241·H²
// Deciduous: CW = 3.09632 + 0.00895·H²
// Combined:  CW = 2.51503 + 0.00901·H²
// Linear (boreal-tuned): empirically derived for short-stature boreal taiga,
//   ws(H) = clamp(0.05·H + 2.5, 2, 5) — outperformed Popescu presets on EN23611_2
const VWS={
pine:{a:3.75105,b:-0.17919,c:0.01241,name:"Pine (P&W 2004 coniferous)",linear:false},
deciduous:{a:3.09632,b:0,c:0.00895,name:"Deciduous (P&W 2004 broadleaved)",linear:false},
combined:{a:2.51503,b:0,c:0.00901,name:"Combined (P&W 2004 mixed)",linear:false},
linear_boreal:{a:2.5,b:0.05,c:0,min:2,max:5,name:"Linear (boreal-tuned)",linear:true}
};
// build a VWS coefficient object from user-entered custom values
// quad: CW = a + b*H + c*H^2   linear: CW = clamp(a + b*H, min, max)
function customVWS(cc){const lin=cc.mode==="linear";return lin
?{a:+cc.a,b:+cc.b,c:0,min:+cc.min,max:+cc.max,name:"Custom (linear)",linear:true}
:{a:+cc.a,b:+cc.b,c:+cc.c,name:"Custom (quadratic)",linear:false};}
function vwsRadiusPx(H,cell,coef){if(!isFinite(H)||H<=0)return 1;let cw;
if(coef.linear){cw=Math.max(coef.min||2,Math.min(coef.max||5,coef.a+coef.b*H));}
else{cw=coef.a+coef.b*H+coef.c*H*H;}
return Math.max(1,Math.round((cw/2)/cell));}

// Convex hull — Andrew's monotone chain (O(n log n)), shoelace area, max diameter
function convexHull(pts){if(pts.length<3)return pts.slice();const s=pts.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(O,A,B)=>(A[0]-O[0])*(B[1]-O[1])-(A[1]-O[1])*(B[0]-O[0]);const lo=[];for(const p of s){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p);}const up=[];for(let i=s.length-1;i>=0;i--){const p=s[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p);}lo.pop();up.pop();return lo.concat(up);}
function polyArea(p){let s=0;const n=p.length;for(let i=0;i<n;i++){s+=p[i][0]*p[(i+1)%n][1]-p[(i+1)%n][0]*p[i][1];}return Math.abs(s)/2;}
function hullMaxD(h){let m=0;for(let i=0;i<h.length;i++)for(let j=i+1;j<h.length;j++){const d=Math.hypot(h[i][0]-h[j][0],h[i][1]-h[j][1]);if(d>m)m=d;}return m;}

// Concave hull (Moreira & Santos 2007 KNN approach) — pure JS, no dependency
// Returns NULL if hull cannot be computed (then convex used as fallback)
function concaveHull(pts,kIn){if(pts.length<3)return null;if(pts.length===3)return pts.slice();
// Remove duplicates
const seen=new Set(),unique=[];for(const p of pts){const k=p[0]+","+p[1];if(!seen.has(k)){seen.add(k);unique.push(p);}}if(unique.length<3)return null;
const k=Math.min(Math.max(kIn||3,3),unique.length-1);
// Find starting point (lowest Y, leftmost X)
let start=0;for(let i=1;i<unique.length;i++)if(unique[i][1]<unique[start][1]||(unique[i][1]===unique[start][1]&&unique[i][0]<unique[start][0]))start=i;
const hull=[unique[start]];const dataset=unique.slice();dataset.splice(start,1);
let currentPoint=unique[start],previousAngle=0,step=2;
while((currentPoint!==unique[start]||step===2)&&dataset.length>0){
if(step===5)dataset.push(unique[start]);
// k-nearest neighbors
const kk=Math.min(k,dataset.length);const dists=dataset.map((p,i)=>({p,i,d:Math.hypot(p[0]-currentPoint[0],p[1]-currentPoint[1])}));dists.sort((a,b)=>a.d-b.d);
const kNearest=dists.slice(0,kk);
// Sort by right-hand turn angle
const angles=kNearest.map(n=>{let a=Math.atan2(n.p[1]-currentPoint[1],n.p[0]-currentPoint[0])-previousAngle;while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return{...n,angle:a};});angles.sort((a,b)=>b.angle-a.angle);
// Find first non-intersecting candidate
let found=false;for(const cand of angles){let intersects=false;for(let i=1;i<hull.length-1;i++){if(segIntersect(currentPoint,cand.p,hull[i-1],hull[i])){intersects=true;break;}}if(!intersects){hull.push(cand.p);previousAngle=Math.atan2(cand.p[1]-currentPoint[1],cand.p[0]-currentPoint[0]);currentPoint=cand.p;dataset.splice(dataset.indexOf(cand.p),1);found=true;break;}}
// If no valid candidate, increase k and restart
if(!found){if(k>=unique.length-1)return null;return concaveHull(pts,k+1);}
step++;if(step>5000)break;}
// Verify all points are inside or on hull (else increase k)
for(const p of unique){if(!pointInPolygon(p,hull)&&!pointOnPolygon(p,hull)){if(k>=unique.length-1)return null;return concaveHull(pts,k+1);}}
return hull;}
function segIntersect(p1,p2,p3,p4){const d=(p4[1]-p3[1])*(p2[0]-p1[0])-(p4[0]-p3[0])*(p2[1]-p1[1]);if(Math.abs(d)<1e-12)return false;const ua=((p4[0]-p3[0])*(p1[1]-p3[1])-(p4[1]-p3[1])*(p1[0]-p3[0]))/d;const ub=((p2[0]-p1[0])*(p1[1]-p3[1])-(p2[1]-p1[1])*(p1[0]-p3[0]))/d;return ua>1e-9&&ua<1-1e-9&&ub>1e-9&&ub<1-1e-9;}
function pointInPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];if(((yi>p[1])!==(yj>p[1]))&&(p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi))inside=!inside;}return inside;}
function pointOnPolygon(p,poly,eps=1e-6){for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];const da=Math.hypot(p[0]-a[0],p[1]-a[1]),db=Math.hypot(p[0]-b[0],p[1]-b[1]),dab=Math.hypot(a[0]-b[0],a[1]-b[1]);if(Math.abs(da+db-dab)<eps)return true;}return false;}

// External DTM — ESRI ASCII grid loader (.asc, .txt) + XYZ ground point cloud (.xyz, .csv)
// + GeoTIFF (.tif/.tiff) — single-band Float32/Int16 uncompressed, common case
// Bilinear interpolation for point normalization

// Minimal GeoTIFF parser — single-band, UNCOMPRESSED
// Supports: Float32, Float64, Int16, Int32, UInt8, UInt16 with ModelTiepointTag + ModelPixelScaleTag
// Limitations: no compression (LZW/DEFLATE), no tiled TIFFs (strip-only)
// Re-export your DTM as uncompressed: writeRaster(dtm, 'dtm.tif', gdal=c('COMPRESS=NONE','TILED=NO'))
async function parseGeoTIFF(buf){const dv=new DataView(buf);
// TIFF magic: II (little-endian, 0x4949) or MM (big-endian, 0x4D4D)
const endian=dv.getUint16(0,true);const le=endian===0x4949;if(endian!==0x4949&&endian!==0x4D4D)throw new Error("Not a TIFF file");
const magic=dv.getUint16(2,le);if(magic!==42)throw new Error("Not a TIFF (magic != 42)");
const ifdOffset=dv.getUint32(4,le);
const numEntries=dv.getUint16(ifdOffset,le);
// Parse IFD entries
const tags={};for(let i=0;i<numEntries;i++){const o=ifdOffset+2+i*12;const tag=dv.getUint16(o,le),type=dv.getUint16(o+2,le),count=dv.getUint32(o+4,le);
const sizes={1:1,2:1,3:2,4:4,5:8,11:4,12:8};const ts=sizes[type]||4;const dataSize=ts*count;
let value;if(dataSize<=4){value=o+8;}else{value=dv.getUint32(o+8,le);}
tags[tag]={type,count,offset:value,inline:dataSize<=4};}
// Required tags
const W=readTag(dv,tags[256],le);const H=readTag(dv,tags[257],le);const bps=readTag(dv,tags[258],le)||32;
const compression=readTag(dv,tags[259],le)||1;
if(compression!==1){const cMap={2:"CCITT",3:"CCITT Group 3",4:"CCITT Group 4",5:"LZW",6:"old JPEG",7:"JPEG",8:"DEFLATE",32773:"PackBits",34712:"JPEG2000"};const cName=cMap[compression]||"unknown";throw new Error(`Compressed GeoTIFF not yet supported (${cName}). Re-export uncompressed:\n  R/terra: writeRaster(dtm, 'dtm.tif', gdal=c('COMPRESS=NONE','TILED=NO'))\n  gdal_translate -co COMPRESS=NONE -co TILED=NO input.tif output.tif\n  Python/rasterio: dst.write(arr); profile['compress']='none'`);}
const samplesPerPixel=readTag(dv,tags[277],le)||1;if(samplesPerPixel!==1)throw new Error("Only single-band GeoTIFF supported");
const sampleFormat=readTag(dv,tags[339],le)||1; // 1=uint, 2=int, 3=float
const stripOffsets=readTagArray(dv,tags[273],le);const stripByteCounts=readTagArray(dv,tags[279],le);
const tileWidth=readTag(dv,tags[322],le);if(tileWidth)throw new Error("Tiled GeoTIFF not supported. Re-export with TILED=NO");
// Georeferencing
const pixelScale=readTagDoubles(dv,tags[33550],le);if(!pixelScale||pixelScale.length<2)throw new Error("Missing ModelPixelScaleTag");
const tiepoint=readTagDoubles(dv,tags[33922],le);if(!tiepoint||tiepoint.length<6)throw new Error("Missing ModelTiepointTag");
// origin: tiepoint[3], tiepoint[4] correspond to pixel (tiepoint[0], tiepoint[1])
const oX=tiepoint[3]-tiepoint[0]*pixelScale[0];const oY=tiepoint[4]+tiepoint[1]*pixelScale[1];
// nodata
let nodata=NaN;if(tags[42113]){const ndStr=readTagString(dv,tags[42113],le);const v=parseFloat(ndStr);if(isFinite(v))nodata=v;}
// Read raster data
const f=new Float32Array(W*H);let pos=0;
for(let s=0;s<stripOffsets.length;s++){const off=stripOffsets[s],cnt=stripByteCounts[s];const nPx=Math.floor(cnt/(bps/8));
for(let i=0;i<nPx&&pos<f.length;i++){let v;const bo=off+i*(bps/8);
if(sampleFormat===3&&bps===32)v=dv.getFloat32(bo,le);
else if(sampleFormat===3&&bps===64)v=dv.getFloat64(bo,le);
else if(sampleFormat===2&&bps===16)v=dv.getInt16(bo,le);
else if(sampleFormat===2&&bps===32)v=dv.getInt32(bo,le);
else if(sampleFormat===1&&bps===16)v=dv.getUint16(bo,le);
else if(sampleFormat===1&&bps===8)v=dv.getUint8(bo);
else throw new Error(`Unsupported pixel format: sampleFormat=${sampleFormat}, bps=${bps}`);
if(isFinite(nodata)&&v===nodata)v=NaN;f[pos++]=v;}}
return{w:W,h:H,oX:oX,oY:oY,px:pixelScale[0],py:pixelScale[1],data:f};}
function readTag(dv,tag,le){if(!tag)return null;const t=tag.type;if(tag.inline){if(t===3)return dv.getUint16(tag.offset,le);if(t===4)return dv.getUint32(tag.offset,le);if(t===1)return dv.getUint8(tag.offset);}else{if(t===3)return dv.getUint16(tag.offset,le);if(t===4)return dv.getUint32(tag.offset,le);}return null;}
function readTagArray(dv,tag,le){if(!tag)return[];const out=[];const t=tag.type;if(tag.count===1)return[readTag(dv,tag,le)];for(let i=0;i<tag.count;i++){const o=tag.offset+i*(t===3?2:4);if(t===3)out.push(dv.getUint16(o,le));else if(t===4)out.push(dv.getUint32(o,le));}return out;}
function readTagDoubles(dv,tag,le){if(!tag)return null;const out=[];for(let i=0;i<tag.count;i++){out.push(dv.getFloat64(tag.offset+i*8,le));}return out;}
function readTagString(dv,tag,le){if(!tag)return"";let s="";for(let i=0;i<tag.count-1;i++){s+=String.fromCharCode(dv.getUint8(tag.offset+i));}return s;}

function parseAsciiDTM(text){const lines=text.split(/\r?\n/);const hdr={};let hl=0;for(let i=0;i<lines.length;i++){const m=lines[i].trim().match(/^(\w+)\s+(\S+)/);if(!m||!/^(ncols|nrows|xllcorner|yllcorner|xllcenter|yllcenter|cellsize|NODATA_value)$/i.test(m[1])){hl=i;break;}hdr[m[1].toLowerCase()]=parseFloat(m[2]);}
const nc=hdr.ncols,nr=hdr.nrows,xll=hdr.xllcorner??(hdr.xllcenter-hdr.cellsize/2),yll=hdr.yllcorner??(hdr.yllcenter-hdr.cellsize/2),cs=hdr.cellsize,nd=hdr.nodata_value??-9999;
const f=new Float32Array(nc*nr);let k=0;for(let i=hl;i<lines.length&&k<f.length;i++){const t=lines[i].trim().split(/\s+/);for(const v of t){if(v==="")continue;const x=parseFloat(v);f[k++]=(x===nd)?NaN:x;}}
return{w:nc,h:nr,oX:xll,oY:yll+nr*cs,px:cs,py:cs,data:f};}
function parseXYZdtm(text,cs=2){const out=[];for(const ln of text.split(/\r?\n/)){if(!ln||ln.startsWith("#"))continue;const t=ln.trim().split(/[\s,;]+/);if(t.length<3)continue;const x=parseFloat(t[0]),y=parseFloat(t[1]),z=parseFloat(t[2]);if(isFinite(x)&&isFinite(y)&&isFinite(z))out.push({x,y,z});}
if(!out.length)return null;let mnX=1/0,mxX=-1/0,mnY=1/0,mxY=-1/0;for(const p of out){if(p.x<mnX)mnX=p.x;if(p.x>mxX)mxX=p.x;if(p.y<mnY)mnY=p.y;if(p.y>mxY)mxY=p.y;}
const nc=Math.ceil((mxX-mnX)/cs)+1,nr=Math.ceil((mxY-mnY)/cs)+1,sum=new Float64Array(nc*nr),cnt=new Uint32Array(nc*nr);
for(const p of out){const cx=Math.floor((p.x-mnX)/cs),cy=Math.floor((mxY-p.y)/cs),k=cy*nc+cx;sum[k]+=p.z;cnt[k]+=1;}
const f=new Float32Array(nc*nr);for(let i=0;i<f.length;i++)f[i]=cnt[i]>0?sum[i]/cnt[i]:NaN;
// 3-pass NN gap fill
for(let pass=0;pass<3;pass++){const cp=f.slice();for(let y=0;y<nr;y++)for(let x=0;x<nc;x++){const k=y*nc+x;if(isFinite(f[k]))continue;let s=0,c=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=nc||yy>=nr)continue;const v=cp[yy*nc+xx];if(isFinite(v)){s+=v;c++;}}if(c>0)f[k]=s/c;}}
return{w:nc,h:nr,oX:mnX,oY:mxY,px:cs,py:cs,data:f};}
function normWithDTM(pts,dtm){const N=pts.x.length,out=new Float32Array(N),ox=pts.ox||0,oy=pts.oy||0;for(let i=0;i<N;i++){const ax=ox+pts.x[i],ay=oy+pts.y[i];const px=(ax-dtm.oX)/dtm.px,py=(dtm.oY-ay)/dtm.py,x0=Math.floor(px),y0=Math.floor(py),x1=x0+1,y1=y0+1;
// Edge fallback: nearest cell within bounds
if(x0<0||y0<0||x1>=dtm.w||y1>=dtm.h){const xn=Math.max(0,Math.min(dtm.w-1,Math.round(px))),yn=Math.max(0,Math.min(dtm.h-1,Math.round(py)));const v=dtm.data[yn*dtm.w+xn];out[i]=isFinite(v)?pts.z[i]-v:NaN;continue;}
const dx=px-x0,dy=py-y0,w=dtm.w,v00=dtm.data[y0*w+x0],v10=dtm.data[y0*w+x1],v01=dtm.data[y1*w+x0],v11=dtm.data[y1*w+x1];
if(!isFinite(v00)||!isFinite(v10)||!isFinite(v01)||!isFinite(v11)){const c=[v00,v10,v01,v11].filter(isFinite);out[i]=c.length?pts.z[i]-c.reduce((a,b)=>a+b)/c.length:NaN;}
else{const a=v00*(1-dx)+v10*dx,b=v01*(1-dx)+v11*dx,g=a*(1-dy)+b*dy;out[i]=pts.z[i]-g;}}return out;}

const CL=["#e6194b","#3cb44b","#ffe119","#4363d8","#f58231","#911eb4","#42d4f4","#f032e6","#bfef45","#fabed4","#469990","#dcbeff","#9A6324","#800000","#aaffc3","#808000"];
function hC(t){return[t<.5?0:(t-.5)*2,t<.5?t*2:(1-t)*2,t<.5?(.5-t)*2:0];}
function nS(r){if(r<=0)return 1;const raw=r/6,mg=10**Math.floor(Math.log10(raw)),n=raw/mg;return(n<1.5?1:n<3.5?2:n<7.5?5:10)*mg;}
function dlF(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),1000);}

// --- citation ---
const FORA_VERSION="2.0.1";
const FORA_DOI="10.5281/zenodo.19546162";
const FORA_REPO="https://github.com/fora-platform/fora";
const FORA_PAPER_DOI="10.1016/j.softx.2026.102927";
const FORA_BIBTEX=`@article{gencal_fora_softwarex_2026,
  author  = {Gencal, Burhan},
  title   = {{FORA}: An open-source browser-based platform for processing {UAV-LiDAR} point clouds in forest structures},
  journal = {SoftwareX},
  volume  = {35},
  pages   = {102927},
  year    = {2026},
  doi     = {10.1016/j.softx.2026.102927}
}

@software{gencal_fora_2026,
  author    = {Gencal, Burhan},
  title     = {{FORA}: A browser-based platform for {UAV-LiDAR} forest point cloud analysis},
  year      = {2026},
  version   = {v${FORA_VERSION}},
  publisher = {Zenodo},
  doi       = {${FORA_DOI}},
  url       = {https://doi.org/${FORA_DOI}}
}`;

// metrics table: trees per page
const PG=200;

// What inline styles cannot say: hover, keyboard focus, the colour of sliders and ticks, scrollbars.
// Colours arrive as CSS variables set on the root element, so both themes use the same rules.
const FA_CSS=`
.fa *{box-sizing:border-box}
.fa button,.fa select,.fa input{font-family:inherit}
.fa button:hover:not(:disabled){filter:brightness(1.14)}
.fa button:disabled{background:transparent!important;color:var(--fa-muted)!important;border-color:var(--fa-line)!important;opacity:.75;cursor:default}
.fa :focus-visible{outline:2px solid var(--fa-amber);outline-offset:2px;border-radius:4px}
.fa input[type=range],.fa input[type=radio],.fa input[type=checkbox]{accent-color:var(--fa-amber)}
.fa input[type=number]{font-variant-numeric:tabular-nums}
.fa a{color:var(--fa-canopy)}
.fa ::selection{background:var(--fa-amber);color:#1b1404}
.fa{scrollbar-color:var(--fa-line) transparent}
.fa ::-webkit-scrollbar{width:10px;height:10px}
.fa ::-webkit-scrollbar-thumb{background:var(--fa-line);border-radius:6px;border:2px solid transparent;background-clip:padding-box}
.fa ::-webkit-scrollbar-track{background:transparent}
.fa-sc+.fa-sc{border-top:1px solid var(--fa-line);padding-top:16px}
.fa table input{text-align:right}
`;

export default function App(){
const[data,setData]=useState(null);const[zN,setZN]=useState(null);const[bnd,setBnd]=useState(null);const[msg,setMsg]=useState("");const[lang,setLang]=useState(()=>{try{const v=localStorage.getItem("fora.lang");if(v==="TR"||v==="EN")return v;}catch{}return typeof navigator!=="undefined"&&/^tr\b/i.test(navigator.language||"")?"TR":"EN";});
const[cc,setCC]=useState(null);const[cr,setCR]=useState(15);const[cs,setCS]=useState("circle");
const[clp,setClp]=useState(null);const[clpZ,setClpZ]=useState(null);const[clpB,setClpB]=useState(null);
const[segs,setSegs]=useState(null);const[met,setMet]=useState(null);const[areaMet,setAreaMet]=useState(null);const[areaErr,setAreaErr]=useState("");
const[sel,setSel]=useState(null);const[sp,setSp]=useState("ps");const[dCode,setDCode]=useState("");const[bCode,setBCode]=useState("");const[bInfo,setBInfo]=useState(null);const[stand,setStand]=useState({hdom:"",ddom:""});const[cMode,setCMode]=useState("height");const[view,setView]=useState("3d");const[autoV,setAutoV]=useState(null);
const[ptSz,setPtSz]=useState(1.5);const[ptPct,setPtPct]=useState(100);const[sCell,setSCell]=useState(0.5);const[sMinH,setSMinH]=useState(2);const[sSR,setSSR]=useState(3);
const[vwsMode,setVwsMode]=useState(false);const[vwsPreset,setVwsPreset]=useState("pine");const[crownMode,setCrownMode]=useState("bbox");const[dtmSrc,setDtmSrc]=useState("auto");const[extDTM,setExtDTM]=useState(null);
const[vwsCustom,setVwsCustom]=useState({mode:"linear",a:2.5,b:0.05,c:0,min:2,max:5});
const[tab,setTab]=useState("tools");const[theme,setTheme]=useState(()=>{try{return localStorage.getItem("fora.theme")==="light"?"light":"dark";}catch{return"dark";}});const[pan,setPan]=useState({x:0,y:0});const[zoom,setZoom]=useState(1);
// Clip (until the area is clipped) and Transect are drawn on the 2D map: opening them from 3D switches to 2D;
// clipping or leaving the tab returns to 3D, where the clipped plot is seen at once, unless the user chose a
// view in the meantime (2.0.0 stayed in 2D, which confused users). Undoing the clip in the Clip tab goes back to 2D.
useLayoutEffect(()=>{const tool=tab==="transect"||(tab==="clip"&&!clp);if(tool){if(view==="3d"){setAutoV("3d");setView("2d");}}else if(autoV){if(view==="2d")setView(autoV);setAutoV(null);}},[tab,clp]);// eslint-disable-line react-hooks/exhaustive-deps
const[tMode,setTMode]=useState(false);const[tP1,setTP1]=useState(null);const[tP2,setTP2]=useState(null);const[tData,setTData]=useState(null);
const[lasInfo,setLasInfo]=useState(null);const[crs,setCrs]=useState(null);const[crsUser,setCrsUser]=useState("");const[mPage,setMPage]=useState(0);const[sample,setSample]=useState(false);const sampleR=useRef(false);const[csvDec,setCsvDec]=useState(()=>{try{return localStorage.getItem("fora.csvDec")==="1";}catch{return false;}});const prevMetR=useRef(null);const[segP,setSegP]=useState(null);const[vegThr,setVegThr]=useState({g:String(VEG_THRESHOLDS.groundMax),l:String(VEG_THRESHOLDS.lowMax),m:String(VEG_THRESHOLDS.mediumMax)});const[cOpt,setCOpt]=useState({cf:"",r:""});const[showLaz,setShowLaz]=useState(false);
const topR=useRef(null),sideR=useRef(null),transR=useRef(null),threeR=useRef(null),cleanR=useRef(null);
const dragR=useRef({on:false,moved:false,sx:0,sy:0,px:0,py:0});
const dR=useRef(),zR=useRef(),cR=useRef(),czR=useRef(),mR=useRef();
dR.current=data;zR.current=zN;cR.current=clp;czR.current=clpZ;mR.current=met;
const cam3D=useRef({theta:Math.PI/4,phi:Math.PI/3.2,dist:0});
// 3D navigation: reset/top-view callbacks set by the 3D effect; pan mode for trackpads and touch; labelled axes
const ctl3D=useRef(null),coordR=useRef(null),pan3DR=useRef(false);const[pan3D,setPan3D]=useState(false),[axes3D,setAxes3D]=useState(true),[zView,setZView]=useState("ground");pan3DR.current=pan3D;
const aP=clp||data,aZ=clpZ||zN,aB=clp?clpB:bnd,L=lang==="TR";
// vertical axis of the 3D view and the side view: height above ground (default, needs normalised heights) or file elevation
const zH=zView==="ground"&&!!aZ;const nzMax=useMemo(()=>{let m=0;if(aZ)for(let i=0;i<aZ.length;i++){const v=aZ[i];if(v>m)m=v;}return m;},[aZ]);
// highest point above ground in the whole file; nzMax is that of the clip when there is one
const nzMaxAll=useMemo(()=>{if(!clpZ||!zN)return nzMax;let m=0;for(let i=0;i<zN.length;i++){const v=zN[i];if(v>m)m=v;}return m;},[zN,clpZ,nzMax]);
// vegetation layers: thresholds must be increasing, otherwise the defaults are used (and the panel says so)
const vgN=parseFloat(vegThr.g),vlN=parseFloat(vegThr.l),vmN=parseFloat(vegThr.m),vOk=vgN>=0&&vlN>vgN&&vmN>vlN;
const vg=vOk?vgN:VEG_THRESHOLDS.groundMax,vl=vOk?vlN:VEG_THRESHOLDS.lowMax,vm=vOk?vmN:VEG_THRESHOLDS.mediumMax;
const vT=useMemo(()=>({groundMax:vg,lowMax:vl,mediumMax:vm}),[vg,vl,vm]);
const vegSum=useMemo(()=>cMode==="veglayer"&&aZ?layerSummary(classifyByHeight(aZ,aZ.length,vT).counts):null,[cMode,aZ,vT]);
// colours and type come from theme.js, which the start page uses too
const T=THEME[theme]||THEME.dark;
const dk=T.ink,pn2=T.panel,bd=T.line,ac=T.canopy,gn2=T.canopy,og=T.warn,tx=T.text,txD=T.dim,txM=T.muted;
// shared control styles: BT a switch or small button (on = selected), PB the main action of a step, OB an outlined action,
// IN a field, NT a note, WN a warning, SG/SW a two-way switch in the top bar
const BT=on=>({padding:"6px 12px",background:on?bd:"transparent",color:on?tx:txM,border:`1px solid ${bd}`,borderRadius:8,cursor:"pointer",fontSize:FS.sm,fontFamily:"inherit",fontWeight:on?600:500,lineHeight:1.25});
const PB={padding:"8px 14px",background:T.amber,color:T.amberInk,border:`1px solid ${T.amber}`,borderRadius:8,cursor:"pointer",fontSize:FS.md,fontFamily:"inherit",fontWeight:600,lineHeight:1.25};
const OB={...BT(false),color:tx};
const IN={padding:"5px 8px",background:dk,color:tx,border:`1px solid ${bd}`,borderRadius:6,fontSize:FS.sm,fontFamily:"inherit",width:64};
const NT={padding:"8px 10px",background:dk,borderLeft:`2px solid ${bd}`,borderRadius:"0 6px 6px 0",lineHeight:1.5};
const WN={padding:"8px 10px",background:og+"14",borderLeft:`2px solid ${og}`,borderRadius:"0 6px 6px 0",color:og,lineHeight:1.5};
const SG={display:"inline-flex",border:`1px solid ${bd}`,borderRadius:999,overflow:"hidden"};
const SW=on=>({padding:"6px 13px",background:on?bd:"transparent",color:on?tx:txM,border:"none",cursor:"pointer",fontSize:FS.sm,fontFamily:"inherit",fontWeight:on?600:500});
const hasTrans=tData&&tData.length>0;

// ground for a cloud: external DTM (if its elevations match the cloud) or the automatic grid minimum
const groundFor=(pts,src,dtm)=>{if(src==="external"&&dtm){const lasB=gB(pts);let dtmMin=1/0,dtmMax=-1/0;for(let i=0;i<dtm.data.length;i++){const v=dtm.data[i];if(isFinite(v)){if(v<dtmMin)dtmMin=v;if(v>dtmMax)dtmMax=v;}}
  const offset=Math.abs((lasB.z0+lasB.z1)/2-(dtmMin+dtmMax)/2);
  if(offset>50)return{z:makeNorm(pts),fallback:true,msg:L?`⚠ DTM yüksekliği (${dtmMin.toFixed(0)}–${dtmMax.toFixed(0)} m) LAS verisiyle (${lasB.z0.toFixed(0)}–${lasB.z1.toFixed(0)} m) uyuşmuyor. DTM kullanılmadı — otomatik moda geçildi.`:`⚠ DTM elevation (${dtmMin.toFixed(0)}–${dtmMax.toFixed(0)} m) does not match LAS (${lasB.z0.toFixed(0)}–${lasB.z1.toFixed(0)} m). Falling back to auto mode.`};
  return{z:normWithDTM(pts,dtm),fallback:false,msg:L?`✓ Harici DTM ile normalize edildi (offset ${offset.toFixed(1)} m)`:`✓ Normalized with external DTM (offset ${offset.toFixed(1)} m)`};}
 return{z:makeNorm(pts),fallback:false,msg:""};};
const degMsg=()=>L?"⚠ Koordinatlar enlem/boylam (derece) görünüyor. Mesafe, alan ve segmentasyon metre ister: dosyayı projeksiyonlu bir sisteme (ör. TUREF / TM, UTM) dönüştürüp yeniden yükleyin.":"⚠ The coordinates look like latitude/longitude (degrees). Distances, areas and segmentation need metres: convert the file to a projected system (e.g. UTM) and load it again.";
const handleFile=useCallback(async e=>{const f=e instanceof File?e:e.target.files[0];if(!f)return false;
  setMsg("Loading...");setSample(false);setStand({hdom:"",ddom:""});if(sampleR.current){sampleR.current=false;setSSR(3);setDCode("");}setShowLaz(false);setCC(null);setClp(null);setClpZ(null);setClpB(null);setSegs(null);setMet(null);setAreaMet(null);setAreaErr("");setSel(null);setView("3d");setZN(null);setCrs(null);setCrsUser("");setMPage(0);prevMetR.current=null;setPan({x:0,y:0});setZoom(1);setTP1(null);setTP2(null);setTData(null);cam3D.current={theta:Math.PI/4,phi:Math.PI/3.2,dist:0};
  try{let buf=await f.arrayBuffer();let lazN=null;const crsF=readCRS(buf);setCrs(crsF);
    if(isLaz(f.name,buf)){setMsg(L?"LAZ açılıyor...":"Decompressing LAZ...");await new Promise(r=>setTimeout(r,30));
      try{const r=await lazToLas(buf);buf=r.buffer;lazN=r.originalCount;}
      catch(err){console.error(err);setShowLaz(true);throw new Error((L?"LAZ açılamadı: ":"Could not open LAZ: ")+err.message);}}
    const pts=parseLAS(buf);if(lazN!=null){pts.nOrig=lazN;pts.format="LAZ";}const info={...getLasInfo(pts,{epsg:crsF?.epsg}),fileName:f.name};setData(pts);setLasInfo(info);setBnd(gB(pts));setMsg(L?"Normalize...":"Normalizing...");await new Promise(r=>setTimeout(r,30));
    const g=groundFor(pts,dtmSrc,extDTM);setZN(g.z);if(g.fallback)setDtmSrc("auto");setMsg(g.msg);
    if(looksLikeDegrees(info,crsF))setMsg(degMsg());
    setTab("tools");return true;
  }catch(err){setMsg("⚠ "+err.message);return false;}},[L,dtmSrc,extDTM]);
// sample data: one plot of FOR-instance (CC BY 4.0), with the field DBH of its labelled trees.
// The field values wait in prevMetR and are placed on the nearest detected trees by the first segmentation.
const loadSample=useCallback(async()=>{setMsg(L?"Örnek veri indiriliyor...":"Downloading the sample data...");
  try{const[lz,mt]=await Promise.all([fetch(SAMPLE_URL),fetch(SAMPLE_META_URL)]);if(!lz.ok||!mt.ok)throw new Error(L?"Örnek veri indirilemedi (internet bağlantısını kontrol edin).":"The sample data could not be downloaded (check the internet connection).");
    const meta=await mt.json(),file=new File([await lz.arrayBuffer()],"fora_sample_CULS_plot2.laz");
    if(!(await handleFile(file)))return;
    prevMetR.current=meta.trees.filter(t=>t.dbh!=null).map(t=>({id:t.id,cx:t.e,cy:t.n,cd:t.cd,dbhManual:String(t.dbh)}));setSample(true);sampleR.current=true;setSSR(1.5);setSp("ps");setDCode("KT-9.1.1");setBCode("");
    setMsg(L?`✓ Örnek veri: FOR-instance, CULS 2 numaralı alan (Puliti ve ark. 2023, CC BY 4.0), seyreltilmiş. Bu sık meşcere için arama yarıçapı 1.5 m'ye ayarlandı. Segment sekmesinde ağaçları bulun; arazide çapı ölçülmüş ${prevMetR.current.length} ağaçtan eşleşenlerin çapı DBH₂ sütununa yerleşir.`:`✓ Sample data: FOR-instance, CULS plot 2 (Puliti et al. 2023, CC BY 4.0), thinned. The search radius was set to 1.5 m for this dense stand. Detect the trees in the Segment tab; of the ${prevMetR.current.length} trees with a field-measured DBH, those that match a detected tree get it in the DBH₂ column.`);
  }catch(err){setMsg("⚠ "+err.message);}},[L,handleFile]);
// apply the ground setting to the loaded file; segmentation must then be run again (field measurements are carried over)
const applyGround=useCallback((src,dtm)=>{const pts=dR.current;if(!pts)return;const g=groundFor(pts,src,dtm);if(g.fallback)setDtmSrc("auto");
  const hadSeg=!!mR.current;if(mR.current)prevMetR.current=mR.current;
  setZN(g.z);setSegs(null);setMet(null);setAreaMet(null);setAreaErr("");setSel(null);setTData(null);if(cMode==="segment")setCMode("height");
  if(cR.current&&cc){const{pts:cp,zN:cz}=clipP(pts,g.z,cc.x,cc.y,cr,cs);setClp(cp);setClpZ(cz);setClpB(gB(cp));}
  const base=g.msg||(L?"✓ Otomatik zemin uygulandı.":"✓ Automatic ground applied.");
  setMsg(base+(hadSeg?(/[.!]$/.test(base)?" ":". ")+(L?"Segment sekmesinde ağaçları yeniden bulun; saha ölçümleri yeni ağaçlara taşınır.":"Detect the trees again in the Segment tab; field measurements are carried over to the new trees."):""));},[L,cc,cr,cs,cMode,dtmSrc]);
const handleDTM=useCallback(async e=>{const f=e.target.files[0];if(!f)return;setMsg(L?"DTM yükleniyor...":"Loading DTM...");
  try{const name=f.name.toLowerCase();let dtm=null;
    if(name.endsWith(".tif")||name.endsWith(".tiff")){const buf=await f.arrayBuffer();dtm=await parseGeoTIFF(buf);}
    else if(name.endsWith(".asc")||name.endsWith(".txt")){const txt=await f.text();dtm=parseAsciiDTM(txt);}
    else if(name.endsWith(".xyz")||name.endsWith(".csv")){const txt=await f.text();dtm=parseXYZdtm(txt,2);}
    else{setMsg(L?"⚠ Desteklenmeyen DTM formatı (.tif/.asc/.txt/.xyz/.csv)":"⚠ Unsupported DTM format (.tif/.asc/.txt/.xyz/.csv)");return;}
    if(!dtm){setMsg(L?"⚠ DTM okunamadı":"⚠ DTM parsing failed");return;}
    setExtDTM(dtm);setDtmSrc("external");setMsg(L?`✓ DTM yüklendi (${dtm.w}×${dtm.h} hücre)`:`✓ DTM loaded (${dtm.w}×${dtm.h} cells)`);
    if(dR.current)applyGround("external",dtm);
  }catch(err){setMsg("⚠ DTM: "+err.message);}},[L,applyGround]);
// a clip or its undo clears the trees; typed field values wait in prevMetR for the next segmentation, as after a
// ground change. Returns the sentence that tells the user so ("" when there were no trees).
const keepField=clip=>{const m=mR.current;if(!m)return"";prevMetR.current=m;const f=m.some(t=>t.dbhManual!==""||t.hManual!==""||t.cdManual!=="");
return(L?" Ağaçlar silindi; Segment sekmesinde yeniden bulun.":" The trees were cleared; detect them again in the Segment tab.")+(!f?"":clip?(L?" Saha ölçümleri yeni ağaçlara taşınır; kesilen alanın dışında kalanlar kaybolur.":" Field measurements are carried over to the new trees; those outside the clipped area are lost."):(L?" Saha ölçümleri yeni ağaçlara taşınır.":" Field measurements are carried over to the new trees."));};
const hClip=useCallback(()=>{if(!data||!cc||!zN)return;const{pts:cp,zN:cz}=clipP(data,zN,cc.x,cc.y,cr,cs);if(!cp.x.length){setMsg(L?"⚠ Bu alanda nokta yok.":"⚠ No points in this area.");return;}const note=keepField(true);setClp(cp);setClpZ(cz);setClpB(gB(cp));setSegs(null);setMet(null);setAreaMet(null);setAreaErr("");setPan({x:0,y:0});setZoom(1);setMsg((L?`✓ Alan kesildi: ${cp.x.length.toLocaleString("tr-TR")} nokta.`:`✓ Clipped: ${cp.x.length.toLocaleString("en-US")} points.`)+note);},[data,zN,cc,cr,cs,L]);
const hSeg=useCallback(()=>{const pts=cR.current||dR.current,za=czR.current||zR.current;if(!pts||!za)return;setMsg(L?"Segmentasyon...":"Segmenting...");setTimeout(()=>{const cCoef=vwsPreset==="custom"?customVWS(vwsCustom):null;const s=runSeg(pts,za,sCell,sMinH,sSR,vwsMode,vwsPreset,cCoef);setSegs(s);setCMode("segment");const nm=makeMet(pts,za,s.labels,s.count,crownMode),cf=carryFieldMeasurements(mR.current||prevMetR.current,nm);prevMetR.current=null;setMet(cf.met);setMPage(0);setSel(null);setSegP({cell:sCell,minH:sMinH,sr:sSR,vws:vwsMode,preset:vwsPreset,custom:vwsPreset==="custom"?{...vwsCustom}:null,crown:crownMode});setAreaMet(null);setAreaErr("");setMsg(cf.carried||cf.lost?(L?`✓ ${cf.carried} ağacın saha ölçümü (H₂, CD₂, DBH₂) yeni ağaçlara taşındı${cf.lost?`; ${cf.lost} ağaç eşleşmedi (yakınında yeni ağaç yok)`:""}.`:`✓ Field measurements (H₂, CD₂, DBH₂) of ${cf.carried} tree${cf.carried===1?"":"s"} carried over to the new trees${cf.lost?`; ${cf.lost} tree${cf.lost===1?"":"s"} had no new tree nearby`:""}.`):"");setTab("metrics");},50);},[sCell,sMinH,sSR,vwsMode,vwsPreset,vwsCustom,crownMode,L]);
const hArea=useCallback(()=>{const pts=cR.current||dR.current,za=czR.current||zR.current,m=mR.current;
// pass ROI geometry so density uses the true area, not the bounding box
const roi=(clp&&cc)?{shape:cs,r:cr}:null;
const r=makeArea(pts,za,m,roi);if(typeof r==="string"){setAreaErr(r);setAreaMet(null);}else{setAreaMet(r);setAreaErr("");}setMsg("");},[clp,cc,cs,cr]);
// carbon (IPCC): empty fields = automatic (IPCC 2006 tables for the species group; root models where the species has one);
// a typed value overrides; invalid values fall back to automatic, and the panel says so
const cfSet=cOpt.cf.trim()!=="",rSet=cOpt.r.trim()!=="",cfIn=parseFloat(cOpt.cf),rIn=parseFloat(cOpt.r),cfOk=!cfSet||(cfIn>0&&cfIn<=1),rOk=!rSet||(rIn>=0&&rIn<=2);
const bGroup=bInfo?.group||"conifer",areaHa=areaMet?areaMet.area/10000:null;
const agbHa=useMemo(()=>{if(!met||!areaHa)return null;let s=0;for(const m of met)if(m.bm_total>0)s+=m.bm_total;return s/1000/areaHa;},[met,areaHa]);
const rAuto=ipccRootToShoot(bGroup,agbHa),cfAuto=IPCC_CF[bGroup]||IPCC_CF.conifer;
const rUser=rSet&&rOk,cfUser=cfSet&&cfOk,cfV=cfUser?cfIn:cfAuto.value,rV=rUser?rIn:rAuto.value,useRootModel=!rUser;
const carb=useMemo(()=>met&&met.some(m=>m.bm_total>0)?standCarbon(met,{carbonFraction:cfV,rootToShoot:rV,useRootModel,areaHa}):null,[met,cfV,rV,useRootModel,areaHa]);
// stand values for DBH models that need them (Ercanlı 2015): dominant height typed or from the detected trees
// (100 tallest per ha; area from the Area tab, otherwise the bounding box of the points), dominant diameter typed
const hdomAuto=useMemo(()=>{if(!met||!met.length)return null;let area=areaMet?.area,src=areaMet?.area_source||null;if(!(area>0)){const pts=cR.current||dR.current;if(pts){const bb=gB(pts);area=Math.max((bb.x1-bb.x0)*(bb.y1-bb.y0),1);src="bbox";}}const r=dominantHeight(met,area);return r?{...r,src}:null;},[met,areaMet]);
const hdIn=parseFloat(stand.hdom),ddIn=parseFloat(stand.ddom),standV={hdom:hdIn>1.3?hdIn:(hdomAuto?.value??null),ddom:ddIn>0?ddIn:null,hdomSrc:hdIn>1.3?"entered":(hdomAuto?"trees":null)};
const bSpread=useMemo(()=>bInfo&&met?standSpread(met,bInfo.species):null,[met,bInfo]);const cSpread=useMemo(()=>bInfo&&met&&carb?carbonSpread(met,bInfo.species,{carbonFraction:cfV,rootToShoot:rV,useRootModel}):null,[met,bInfo,carb,cfV,rV,useRootModel]);const dSpread=useMemo(()=>bInfo&&met?dbhSpread(met,bInfo.species,bInfo.stand):null,[met,bInfo]);
const hSp=useCallback(()=>{if(!met)return;const s=SPECIES.find(x=>x.id===sp);const dch=dbhChoice(sp,dCode||null),dm=dch?.model||null;const ch=biomassChoice(sp,DEFAULT_SCOPE,bCode||null);const mdl=ch?.model||null,rt=ch?.root||null;
setMet(prev=>prev.map(m=>{const de=evalDbh(dm,m,dm?.stand?standV:null),d=de.value,cdM=m.cdBbox??m.cd;const bio={bm_total:null,bm_stem:null,bm_branch:null,bm_bark:null,bm_needle:null,bm_model:null,bm_oor:false,bgb_model:null};
if(mdl){const e=evalModel(mdl,d,m.h,cdM);if(e.value!=null){bio.bm_total=e.value;bio.bm_model=mdl.code;bio.bm_oor=e.oor;
if(mdl.code==="SON-T"){const c=SONMEZ_COMPONENTS;bio.bm_stem=c.stem(d,m.h);bio.bm_branch=c.branches(d,m.h);bio.bm_bark=c.bark(d,m.h);bio.bm_needle=c.needles(d,m.h);}
if(rt){const r=evalModel(rt,d,m.h,cdM);bio.bgb_model=r.value;}}}
return{...m,dbhModel:d,dbh_oor:de.oor,dbh_model:dm?.code||null,species:s?.nameEN,speciesId:s?.id,...bio};}));
setBInfo(ch?{species:sp,group:ch.group,scope:ch.scope,requested:ch.requested,fallback:ch.fallback,model:mdl.code,root:rt?.code||null,rootPaired:ch.rootPaired,dbh:dm?.code||null,dbhCode:dCode,bCode,stand:dm?.stand?{...standV}:null}:null);},[met,sp,dCode,bCode,standV.hdom,standV.ddom,standV.hdomSrc]);
// CSV: standard (comma, decimal point) or, for Excel with Turkish/European settings, ";" and a decimal comma
const csvOut=useCallback(t=>csvDec?toDecimalComma(t):t,[csvDec]);
useEffect(()=>{try{localStorage.setItem("fora.csvDec",csvDec?"1":"0");}catch{}},[csvDec]);
// the language and the theme are remembered like the CSV setting (a first visit starts in Turkish in a Turkish browser,
// in English otherwise); the language attribute of the page follows the interface
useEffect(()=>{try{localStorage.setItem("fora.lang",lang);}catch{}document.documentElement.lang=lang==="TR"?"tr":"en";},[lang]);
useEffect(()=>{try{localStorage.setItem("fora.theme",theme);}catch{}},[theme]);
const hCSV=useCallback(()=>{if(!met)return;const q=v=>`"${String(v??"").replace(/"/g,'""')}"`;const rootOf=m=>useRootModel&&Number.isFinite(m.bgb_model)&&m.bgb_model>=0;const cr=m=>{if(!(m.bm_total>0))return",,";const c=treeCarbon(m.bm_total,{carbonFraction:cfV,rootToShoot:rV,bgbKg:rootOf(m)?m.bgb_model:undefined});return c.bgbKg.toFixed(1)+","+c.carbonKg.toFixed(1)+","+c.co2eqKg.toFixed(1);};const bx=m=>m.bm_model?`${m.bm_model},${m.bm_oor?"yes":"no"},${rootOf(m)?bInfo?.root:"R="+rV}`:",,";let csv="ID,H_auto,CD_auto,CPA,CD_bbox,CD_convex,CD_concave,CPA_bbox,CPA_convex,CPA_concave,CrownMethod,CenterX,CenterY,DBH_model,H_manual,CD_manual,DBH_manual,Species,Biomass_total_kg,Biomass_stem_kg,Biomass_branch_kg,Biomass_bark_kg,Biomass_needle_kg,Points,BGB_kg,Carbon_kgC,CO2eq_kg,Biomass_model,Biomass_out_of_range,BGB_source,DBH_source,DBH_out_of_range\n";csv+=met.map(m=>`${m.id},${m.h.toFixed(2)},${m.cd.toFixed(2)},${m.cpa.toFixed(2)},${m.cdBbox?.toFixed(2)||""},${m.cdConvex?.toFixed(2)||""},${m.cdConcave?.toFixed(2)||""},${m.cpaBbox?.toFixed(2)||""},${m.cpaConvex?.toFixed(2)||""},${m.cpaConcave?.toFixed(2)||""},${m.crownMethod||""},${m.cx.toFixed(2)},${m.cy.toFixed(2)},${Number.isFinite(m.dbhModel)?m.dbhModel.toFixed(1):""},${m.hManual||""},${m.cdManual||""},${m.dbhManual||""},${m.species||""},${m.bm_total?.toFixed(2)||""},${m.bm_stem?.toFixed(2)||""},${m.bm_branch?.toFixed(2)||""},${m.bm_bark?.toFixed(2)||""},${m.bm_needle?.toFixed(2)||""},${m.cnt},${cr(m)},${bx(m)},${m.dbh_model||""},${m.dbh_model?(m.dbh_oor?"yes":"no"):""}`).join("\n");const dmC=bInfo?.dbh?DBH_MODEL_BY_CODE[bInfo.dbh]:null;if(dmC)csv+="\n\nDBH_MODEL\n"+[["dbh_model",dmC.code],["dbh_source",q(dmC.source)],["dbh_status",q(STATUS_EN[dmC.status]||dmC.status)],["dbh_scope",q(SCOPE_LABEL[dmC.scope].en)],["dbh_inputs",q(dmC.inputs.join(" + ")+(dmC.crown?` (crown: ${dmC.crown})`:""))],["trees_outside_data_range",met.filter(m=>m.dbh_oor).length],...(bInfo?.stand?[["stand_dominant_height_m",bInfo.stand.hdom!=null?bInfo.stand.hdom.toFixed(2):""],["stand_dominant_height_source",bInfo.stand.hdomSrc==="entered"?"entered by the user":bInfo.stand.hdomSrc==="trees"?"detected trees (100 tallest per ha)":""],["stand_dominant_diameter_cm",bInfo.stand.ddom!=null?bInfo.stand.ddom:"not entered (no DBH)"]]:[]),...(dSpread&&dSpread.n>1?[["model_spread_mean_dbh_cm",q(`${dSpread.min.toFixed(2)} to ${dSpread.max.toFixed(2)} (${dSpread.n} models)`)]]:[])].map(([k,v])=>k+","+v).join("\n");if(areaMet)csv+="\n\nAREA_METRICS\n"+Object.entries(areaMet).map(([k,v])=>`${k},${typeof v==="number"?v.toFixed(3):v}`).join("\n");if(carb)csv+="\n\nCARBON_ESTIMATE\n"+[["status","estimated (IPCC methodology) - not validated with field measurements"],...(bInfo?(()=>{const m=modelsFor(bInfo.species).find(x=>x.code===bInfo.model);return[["agb_model",bInfo.model],["agb_source",q(m?.source)],["agb_status",q(STATUS_EN[m?.status]||m?.status)],["model_scope",q(SCOPE_LABEL[bInfo.scope].en+(bInfo.fallback?` (no ${SCOPE_LABEL[bInfo.requested].en} model for this species)`:""))],["root_model",useRootModel&&bInfo.root?bInfo.root:"none"],["trees_with_root_model",carb.treesWithRootModel]];})():[]),["coefficients_source","IPCC 2006 Guidelines Vol.4 (Tables 4.3 and 4.4)"],["root_to_shoot",rV],["root_to_shoot_source",q(rUser?"user value":rAuto.label)],["carbon_fraction",cfV],["carbon_fraction_source",q(cfUser?"user value":cfAuto.label)],...(bSpread&&bSpread.n>1?[["model_spread_agb_t",q(`${bSpread.min_t.toFixed(3)} to ${bSpread.max_t.toFixed(3)} (${bSpread.n} models)`)]]:[]),...(cSpread&&cSpread.n>1?[["model_spread_carbon_tC",q(`${cSpread.min_tC.toFixed(3)} to ${cSpread.max_tC.toFixed(3)} (${cSpread.n} models)`)]]:[]),["co2_ratio","44/12 (3.6667)"],["trees_with_biomass",carb.treesWithBiomass],["trees_total",met.length],["agb_t",carb.agb_t.toFixed(3)],["bgb_t",carb.bgb_t.toFixed(3)],["carbon_tC",carb.carbon_tC.toFixed(3)],["co2eq_tCO2",carb.co2eq_tCO2.toFixed(3)]].map(([k,v])=>k+","+v).join("\n");dlF(new Blob([csvOut("\uFEFF"+csv)],{type:"text/csv"}),"fora_tree_metrics.csv");},[csvOut,met,areaMet,carb,cfV,rV,useRootModel,bInfo,rUser,cfUser,rAuto,cfAuto,bSpread,dSpread,cSpread]);
const hPDF=useCallback(async()=>{if(!met)return;setMsg(L?"PDF hazırlanıyor...":"Building PDF...");
try{const{jsPDF}=await import("jspdf");
const ap=SPECIES.find(s=>s.id===met.find(m=>m.speciesId)?.speciesId);const dmP=bInfo?.dbh?DBH_MODEL_BY_CODE[bInfo.dbh]:null;
const CROWN={bbox:"bounding box",convex:"convex hull",concave:"concave hull"};
const win=segP?(segP.vws?(segP.custom?`variable window, custom ${segP.custom.mode} (a=${segP.custom.a}, b=${segP.custom.b}${segP.custom.mode==="quad"?`, c=${segP.custom.c}`:`, ${segP.custom.min}-${segP.custom.max} m`})`:`variable window, ${VWS[segP.preset]?.name||segP.preset}`):`fixed search radius ${segP.sr} m`):null;
const crsLine=crs?.epsg||crs?.name?`Coordinate system: ${crs.epsg?`EPSG:${crs.epsg}`:""}${crs.name?` ${crs.name}`:""} (from the file)`:crsUser.trim()?`Coordinate system: EPSG:${crsUser.trim()}${epsgName(crsUser.trim())?` ${epsgName(crsUser.trim())}`:""} (set by the user; the file gives none)`:"Coordinate system: not given in the file";
const methodLines=[segP?`Segmentation: CHM cell ${segP.cell} m, min. tree height ${segP.minH} m, ${win}; crown outline: ${CROWN[segP.crown]||segP.crown}`:null,`Ground: ${dtmSrc==="external"?"external DTM":"automatic (grid min-Z)"}`,crsLine].filter(Boolean);
const AREA_SRC={circle:"clip circle",rect:"clip rectangle",bbox:"bounding box"};
const base=(lasInfo?.fileName||"").replace(/\.(las|laz)$/i,"");
const bm=bInfo?MODEL_BY_CODE[bInfo.model]:null,rm=bInfo?.root?MODEL_BY_CODE[bInfo.root]:null,nOor=met.filter(m=>m.bm_oor).length;
const rng=r=>r?`${r[0]}–${r[1]}`:"not reported";const CR={mean:"mean crown diameter (bounding box)",max:"maximum crown diameter",eq:"diameter of a circle with the crown area",area:"crown area",fora:"crown diameter of the chosen crown outline"};const dOorP=met.filter(m=>m.dbh_oor).length;
const dbhLines=dmP?[`DBH model inputs: ${dmP.inputs.map(k=>k==="h"?"height":CR[dmP.crown]||"crown").join(" + ")}; ${STATUS_EN[dmP.status]||dmP.status}; data range DBH ${dmP.d?rng(dmP.d)+" cm":"not reported"}, height ${dmP.h?rng(dmP.h)+" m":"not reported"}.`,dOorP?`${dOorP} trees are outside the DBH model's data range (DBH extrapolated).`:null,dSpread&&dSpread.n>1?`Across the ${dSpread.n} DBH models in FORA's library that fit this species, the mean tree DBH ranges from ${dSpread.min.toFixed(1)} to ${dSpread.max.toFixed(1)} cm.`:null].filter(Boolean):[];
const biomassLines=bm?[`Biomass model: ${bm.code}, ${bm.source} (${STATUS_EN[bm.status]||bm.status}); scope: ${SCOPE_LABEL[bInfo.scope].en}${bInfo.fallback?` (no ${SCOPE_LABEL[bInfo.requested].en} model for this species)`:""}; data range DBH ${rng(bm.d)} cm${bm.inputs.includes("h")?`, height ${rng(bm.h)} m`:""}${bm.cf?`; log-scale correction ${bm.cf} applied by FORA`:""}.`,nOor?`${nOor} trees are outside the biomass model's data range (biomass extrapolated).`:null].filter(Boolean):[];
const carbonMethod=carb?(`Method: above-ground biomass (AGB) from ${bm?`${bm.code} (${bm.source})`:"the species model"}. `+
(useRootModel&&rm?`Below-ground biomass (BGB) from the root model ${rm.code} (${rm.source}) for ${carb.treesWithRootModel} trees${carb.treesWithRootModel<carb.treesWithBiomass?`; the others AGB x ${rV} (${rAuto.label})`:""}. `:`BGB = AGB x ${rV} (root-to-shoot; ${rUser?"user value":rAuto.label}). `)+
`Carbon = (AGB + BGB) x ${cfV} (carbon fraction; ${cfUser?"user value":cfAuto.label}). CO2 equivalent = carbon x 44/12. IPCC 2006 Guidelines, Vol. 4. `+
(bSpread&&bSpread.n>1?`Across the ${bSpread.n} biomass models in FORA's library that fit this species, stand AGB ranges from ${bSpread.min_t.toFixed(2)} to ${bSpread.max_t.toFixed(2)} t${cSpread&&cSpread.n>1?` and stand carbon from ${cSpread.min_tC.toFixed(2)} to ${cSpread.max_tC.toFixed(2)} t C`:""}. `:"")):null;
const doc=buildInventoryPDF(met,{projectName:base||"FORA inventory",fileName:lasInfo?.fileName,areaHa:areaMet?areaMet.area/10000:null,areaSource:areaMet?AREA_SRC[areaMet.area_source]:null,species:ap?`${dmP?`${dmP.code}, ${dmP.source}`:"none"} (${ap.nameEN})`:null,methodLines:[...methodLines,...dbhLines,...biomassLines],carbon:carb,carbonMethod},jsPDF);
doc.save(`${base||"fora"}_inventory.pdf`);setMsg("");}
catch(err){console.error(err);setMsg((L?"⚠ PDF oluşturulamadı: ":"⚠ PDF failed: ")+err.message);}},[met,lasInfo,areaMet,carb,segP,dtmSrc,L,crs,crsUser,bInfo,bSpread,cSpread,dSpread,useRootModel,rV,cfV,rUser,cfUser,rAuto,cfAuto]);
const hAreaCSV=useCallback(()=>{if(!areaMet)return;let csv="Metric,Value\n";Object.entries(areaMet).forEach(([k,v])=>{csv+=`${k},${typeof v==="number"?v.toFixed(4):v}\n`;});dlF(new Blob([csvOut("\uFEFF"+csv)],{type:"text/csv"}),"fora_area_metrics.csv");},[areaMet,csvOut]);
const hImg=useCallback(()=>{if(view==="3d"){const el=threeR.current;if(!el)return;const wc=el.querySelector("canvas");if(!wc)return;try{const url=wc.toDataURL("image/png");const a=document.createElement("a");a.href=url;a.download="fora_3d.png";document.body.appendChild(a);a.click();document.body.removeChild(a);}catch(err){setMsg("Export failed");}
}else{const cv=topR.current;if(!cv)return;const W=cv.width,H=cv.height;const tmp=document.createElement("canvas");tmp.width=W;tmp.height=H;const ctx=tmp.getContext("2d");ctx.drawImage(cv,0,0);
const m=mR.current;if(m&&m.length>0&&cv._tr){const{oX,oY,sc,xMn,yMn}=cv._tr;const isDk=theme==="dark";ctx.font="bold 16px "+MONO;ctx.textAlign="center";ctx.textBaseline="middle";
m.forEach(t=>{const rx=t.cxRel!==undefined?t.cxRel:t.cx,ry=t.cyRel!==undefined?t.cyRel:t.cy;const px=oX+(rx-xMn)*sc,py=oY-(ry-yMn)*sc;if(px<0||px>W||py<0||py>H)return;ctx.fillStyle=isDk?"#000000cc":"#ffffffcc";ctx.beginPath();ctx.arc(px,py,12,0,Math.PI*2);ctx.fill();ctx.fillStyle=isDk?"#ffffff":"#000000";ctx.fillText(t.id,px,py);});}
ctx.font="bold 18px "+MONO;ctx.fillStyle=ac;ctx.textAlign="left";ctx.textBaseline="top";ctx.fillText("FORA",10,10);tmp.toBlob(blob=>{if(blob)dlF(blob,"fora_map.png");},"image/png");}},[view,theme]);
const uMet=useCallback((id,f,v)=>{setMet(prev=>prev.map(m=>m.id===id?{...m,[f]:v}:m));},[]);
const hReset=()=>{const note=keepField(false);setMsg((L?"✓ Kesme geri alındı.":"✓ Clip undone.")+note);setClp(null);setClpZ(null);setClpB(null);setSegs(null);setMet(null);setAreaMet(null);setAreaErr("");setCC(null);setSel(null);setCMode("height");setPan({x:0,y:0});setZoom(1);setTP1(null);setTP2(null);setTData(null);};
const cSt=useCallback(pairs=>{if(!pairs||pairs.length<3)return null;const n=pairs.length,df=n-1,diffs=pairs.map(p=>p.a-p.b),mD=diffs.reduce((s,v)=>s+v,0)/n,rmse=Math.sqrt(diffs.reduce((s,v)=>s+v*v,0)/n);const mA=pairs.reduce((s,p)=>s+p.a,0)/n,mB=pairs.reduce((s,p)=>s+p.b,0)/n;let sAB=0,sAA=0,sBB=0;pairs.forEach(p=>{sAB+=(p.a-mA)*(p.b-mB);sAA+=(p.a-mA)**2;sBB+=(p.b-mB)**2;});const r2=sAA>0&&sBB>0?(sAB/(Math.sqrt(sAA)*Math.sqrt(sBB)))**2:0;const se=Math.sqrt(diffs.reduce((s,v)=>s+(v-mD)**2,0)/(n*(n-1)));const ts=se>0?mD/se:0;const ax=Math.abs(ts),tt=1/(1+.2316419*ax),nd=.3989422804*Math.exp(-ax*ax/2),pt=nd*tt*(.3193815+tt*(-.3565638+tt*(1.781478+tt*(-1.821256+tt*1.330274)))),cf=df<30?1+1/(4*df)+(1+2*ax*ax)/(16*df*df):1,pv=Math.min(1,2*pt*cf);return{n,rmse:rmse.toFixed(2),bias:mD.toFixed(2),r2:r2.toFixed(3),t:ts.toFixed(2),p:pv<.001?"<0.001":pv.toFixed(3)};},[]); 

useEffect(()=>{if(sel==null||!met)return;const k=met.findIndex(m=>m.id===sel);if(k>=0){const p=Math.floor(k/PG);if(p!==mPage)setMPage(p);}},[sel]);// eslint-disable-line react-hooks/exhaustive-deps
// keep the row of the selected tree in view: it can be chosen on the map
useEffect(()=>{if(sel==null)return;const el=document.getElementById("fa-tree-"+sel);if(el)el.scrollIntoView({block:"nearest"});},[sel,mPage,tab]);
// point colours, computed once per colour mode (2D writes them straight into the canvas image)
const iRng=useMemo(()=>aP?intensityRange(aP.intensity):null,[aP]);
const ptCol=useMemo(()=>{if(!aP||!aB)return null;const bg=T.dimRgb;
const CLr=CL.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]),f=c=>[c[0]*255|0,c[1]*255|0,c[2]*255|0];
const col=i=>{if(cMode==="rgb"&&aP.hasRGB)return[aP.r[i],aP.g[i],aP.b[i]];
if(cMode==="segment"&&segs){const l=segs.labels[i];return l<=0?bg:CLr[(l-1)%CLr.length];}
if(cMode==="normalized"&&aZ)return f(hC(Math.min(1,aZ[i]/30)));
if(cMode==="intensity"){const v=Math.round(255*intensityLevel(aP.intensity[i],iRng));return[v,v,v];}
if(cMode==="classification")return f(clsCol(aP.classification[i]));
if(cMode==="veglayer"&&aZ){const c=LAYER_COLOURS[layerOf(aZ[i],vT)];return[c[0],c[1],c[2]];}
return f(hC(aB.z1===aB.z0?.5:(aP.z[i]-aB.z0)/(aB.z1-aB.z0)));};
return buildColours(aP.x.length,col,sel!==null&&segs?i=>segs.labels[i]!==sel&&segs.labels[i]>0:null);},[aP,aB,aZ,cMode,segs,sel,theme,iRng,vT]);
// the clip outline belongs to the Clip tab: it is drawn only while that tab is open
const clipOn=tab==="clip";
// --- draw 2D (topR size stays fixed) ---
const draw2D=useCallback(()=>{if(!aP||!aB)return;
const drawC=(cv,isTop)=>{if(!cv||!cv.offsetWidth)return;const ctx=cv.getContext("2d");const W=cv.width=cv.offsetWidth*2,H=cv.height=cv.offsetHeight*2;ctx.fillStyle=dk;ctx.fillRect(0,0,W,H);
const xA=aP.x,yA=isTop?aP.y:(zH?aZ:aP.z),xMn=aB.x0,xMx=aB.x1,yMn=isTop?aB.y0:(zH?0:aB.z0),yMx=isTop?aB.y1:(zH?nzMax:aB.z1),rX=xMx-xMn||1,rY=yMx-yMn||1,bsc=Math.min((W-50)/rX,(H-50)/rY),sc=bsc*zoom;
const oX=W/2-((xMn+xMx)/2-xMn)*sc+(isTop?pan.x*2:0),oY=H/2+((yMn+yMx)/2-yMn)*sc-(isTop?pan.y*2:0);
ctx.strokeStyle=T.grid2d;ctx.lineWidth=1;const gs=nS(rX/zoom);ctx.font="20px "+MONO;ctx.fillStyle=txD;
// grid lines at round values of the real (file) coordinates; labels show easting / northing (elevation in the side view)
const xO=aP.ox||0,yO=isTop?(aP.oy||0):0,gdec=Math.max(0,-Math.floor(Math.log10(gs)+1e-9));
for(let v=Math.floor((xMn+xO)/gs)*gs-xO;v<=xMx;v+=gs){const px=oX+(v-xMn)*sc;if(px>0&&px<W){ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,H);ctx.stroke();ctx.fillText((v+xO).toFixed(gdec),px+2,H-4);}}
for(let v=Math.floor((yMn+yO)/gs)*gs-yO;v<=yMx;v+=gs){const py=oY-(v-yMn)*sc;if(py>0&&py<H){ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(W,py);ctx.stroke();ctx.fillText((v+yO).toFixed(gdec),4,py-4);}}
const sbM=nS(rX/zoom),sbPx=sbM*sc;ctx.fillStyle=ac;ctx.fillRect(W-sbPx-20,H-16,sbPx,3);ctx.fillText(`${sbM} m`,W-sbPx-18,H-20);
// reference heights are only meaningful above the ground, so they are drawn in that view only
if(!isTop&&zH){[1.3,5,10,15,20,25,30].forEach(hv=>{if(hv>rY)return;const py=oY-hv*sc;if(py<0||py>H)return;ctx.strokeStyle=hv===1.3?og+"66":ac+"22";ctx.lineWidth=hv===1.3?2:1;ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(W,py);ctx.stroke();ctx.fillStyle=hv===1.3?og:ac+"66";ctx.font="18px "+MONO;ctx.fillText(`${hv}m`,W-56,py-4);});}
const mx=Math.floor(5e5*(ptPct/100)),st=aP.x.length>mx?Math.ceil(aP.x.length/mx):1;
if(ptCol){const img=ctx.getImageData(0,0,W,H);paintPoints(img,W,H,aP.x.length,st,i=>oX+(xA[i]-xMn)*sc,i=>oY-(yA[i]-yMn)*sc,ptCol,Math.max(1,Math.round(ptSz)),T.haloRgb,Math.max(1,Math.round(ptSz*.7)),.3);ctx.putImageData(img,0,0);}
if(clipOn&&!clp&&cc&&isTop){const cx2=oX+(cc.x-xMn)*sc,cy2=oY-(cc.y-yMn)*sc,r2=cr*sc;ctx.shadowColor=T.select;ctx.shadowBlur=12;ctx.strokeStyle=T.select;ctx.lineWidth=3;ctx.setLineDash([8,4]);ctx.beginPath();if(cs==="circle")ctx.arc(cx2,cy2,r2,0,Math.PI*2);else ctx.rect(cx2-r2,cy2-r2,r2*2,r2*2);ctx.stroke();ctx.setLineDash([]);ctx.shadowBlur=0;ctx.fillStyle=T.select;ctx.beginPath();ctx.arc(cx2,cy2,6,0,Math.PI*2);ctx.fill();ctx.font="bold 14px "+MONO;ctx.fillText(`r=${cr}m`,cx2+10,cy2-10);}
if(tP1&&isTop){const ax=oX+(tP1.x-xMn)*sc,ay=oY-(tP1.y-yMn)*sc;ctx.fillStyle="#ff6384";ctx.beginPath();ctx.arc(ax,ay,6,0,Math.PI*2);ctx.fill();ctx.font="bold 24px "+MONO;ctx.fillText("A",ax-26,ay-10);
if(tP2){const bx=oX+(tP2.x-xMn)*sc,by=oY-(tP2.y-yMn)*sc;ctx.strokeStyle="#ff6384";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();ctx.fillStyle="#ff6384";ctx.beginPath();ctx.arc(bx,by,6,0,Math.PI*2);ctx.fill();ctx.font="bold 24px "+MONO;ctx.fillText("B",bx+10,by-10);const d=Math.sqrt((tP2.x-tP1.x)**2+(tP2.y-tP1.y)**2);ctx.font="bold 22px "+MONO;ctx.fillText(`${d.toFixed(1)} m`,(ax+bx)/2+8,(ay+by)/2-12);}}
cv._tr={oX,oY,sc,xMn,yMn,W,H};};
drawC(topR.current,true);drawC(sideR.current,false);
// TRANSECT — ayrı sabit canvas, topR'den bağımsız
const tc=transR.current;if(tc&&tData&&tData.length>0&&tc.offsetWidth>0&&tc.offsetHeight>0){
const ctx=tc.getContext("2d"),W=tc.width=tc.offsetWidth*2,H=tc.height=tc.offsetHeight*2;ctx.fillStyle=dk;ctx.fillRect(0,0,W,H);
let mD2=0,mZ=0;for(const p of tData){if(p.dist>mD2)mD2=p.dist;if(p.zN>mZ)mZ=p.zN;}
// margins in canvas pixels (2 x screen pixels): room for the height labels, the distance axis and the title
const pL=84,pRt=64,pT=44,pBt=56,gx0=pL,gx1=W-pRt,gy0=H-pBt,gy1=pT;
const sx=(gx1-gx0)/Math.max(mD2,1),sz=(gy0-gy1)/Math.max(mZ,1);
ctx.font="20px "+MONO;ctx.lineWidth=1;
const hs=nS(mZ);for(let h=0;h<=mZ+1e-9;h+=hs){const y=gy0-h*sz;ctx.strokeStyle=ac+"18";ctx.beginPath();ctx.moveTo(gx0,y);ctx.lineTo(gx1,y);ctx.stroke();ctx.fillStyle=txD;ctx.textAlign="right";ctx.fillText(`${+h.toFixed(1)} m`,gx0-8,y+7);}
const ds=nS(mD2);for(let d=0;d<=mD2+1e-9;d+=ds){const x=gx0+d*sx;ctx.strokeStyle=ac+"10";ctx.beginPath();ctx.moveTo(x,gy0);ctx.lineTo(x,gy1);ctx.stroke();ctx.fillStyle=txD;ctx.textAlign="center";ctx.fillText(`${+d.toFixed(1)} m`,x,gy0+26);}
ctx.textAlign="left";ctx.fillStyle="#ff6384";ctx.font="bold 24px "+MONO;ctx.fillText("A",gx0-4,gy0+50);ctx.textAlign="right";ctx.fillText("B",gx1+4,gy0+50);ctx.textAlign="left";
ctx.strokeStyle="#8B4513";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(gx0,gy0);ctx.lineTo(gx1,gy0);ctx.stroke();
const binSz=0.5,bins=new Map();for(const p of tData){const k=Math.floor(p.dist/binSz);if(!bins.has(k)||p.zN>bins.get(k).zN)bins.set(k,p);}
const sorted=[...bins.values()].sort((a,b2)=>a.dist-b2.dist);
ctx.beginPath();ctx.moveTo(gx0,gy0);for(const p of sorted)ctx.lineTo(gx0+p.dist*sx,gy0-p.zN*sz);ctx.lineTo(gx0+mD2*sx,gy0);ctx.closePath();ctx.fillStyle=ac+"15";ctx.fill();
ctx.beginPath();for(let i=0;i<sorted.length;i++){const x=gx0+sorted[i].dist*sx,y=gy0-sorted[i].zN*sz;i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.strokeStyle=ac;ctx.lineWidth=2;ctx.stroke();
for(const p of tData){const px=gx0+p.dist*sx,py=gy0-p.zN*sz,t=mZ>0?p.zN/mZ:0;const[r,g,b2]=hC(t);ctx.fillStyle=`rgb(${r*255|0},${g*255|0},${b2*255|0})`;ctx.fillRect(px-1.5,py-1.5,3,3);}
if(mZ>1.3){const y=gy0-1.3*sz;ctx.strokeStyle=og+"aa";ctx.lineWidth=2;ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(gx0,y);ctx.lineTo(gx1,y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=og;ctx.font="18px "+MONO;ctx.fillText("1.3 m",gx1+6,y+6);}
ctx.fillStyle=ac;ctx.font="bold 22px "+MONO;ctx.fillText(L?`Kesit A→B: ${mD2.toFixed(1)} m | en yüksek ${mZ.toFixed(1)} m | ${tData.length} nokta | yükseklik: zeminden`:`Transect A→B: ${mD2.toFixed(1)} m | max ${mZ.toFixed(1)} m | ${tData.length} pts | height above ground`,gx0,28);}
},[aP,aB,aZ,cc,cr,cs,cMode,segs,ptSz,ptPct,clp,sel,pan,zoom,theme,dk,txD,tP1,tP2,tData,vT,L,ac,zH,nzMax,ptCol,clipOn]);
useEffect(()=>{if(view==="2d")draw2D();},[draw2D,view]);
// Redraw the 2D canvases when their on-screen size changes (transect panel opening or
// closing, window resize). A canvas keeps the resolution it was last drawn at, so without
// this it was shown stretched; the transect used to be drawn while its panel was still
// opening (22 px tall) and stayed blurred until the view was switched to 3D and back.
useEffect(()=>{if(view!=="2d"||typeof ResizeObserver==="undefined")return;let raf=0;
const stale=()=>[topR,sideR,transR].some(r=>{const c=r.current;return c&&c.offsetWidth>0&&c.offsetHeight>0&&(c.width!==c.offsetWidth*2||c.height!==c.offsetHeight*2);});
const ro=new ResizeObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(stale())draw2D();});});
[topR,sideR,transR].forEach(r=>r.current&&ro.observe(r.current));
return()=>{ro.disconnect();cancelAnimationFrame(raf);};},[view,draw2D,hasTrans]);

// --- 3D ---
useEffect(()=>{if(view!=="3d"||!aP||!aB)return;const el=threeR.current;if(!el)return;if(cleanR.current){cleanR.current();cleanR.current=null;}
const W=el.offsetWidth,H=el.offsetHeight;if(!W||!H)return;const scene=new THREE.Scene();scene.background=new THREE.Color(T.scene);
const cam=new THREE.PerspectiveCamera(55,W/H,.1,1e4);const ren=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});ren.setSize(W,H);el.appendChild(ren.domElement);
const zLo=zH?0:aB.z0,zHi=zH?nzMax:aB.z1,cx=(aB.x0+aB.x1)/2,cy=(aB.y0+aB.y1)/2,cz=(zLo+zHi)/2,range=Math.max(aB.x1-aB.x0,aB.y1-aB.y0,zHi-zLo)||10;
// the camera orbits a target point that can be moved (pan); the view is kept across colour or size
// changes and reset when a new file is loaded or the working area changes (clip)
const bKey=`${aB.x0},${aB.x1},${aB.y0},${aB.y1},${aB.z0},${aB.z1}`;
if(cam3D.current.dist===0||cam3D.current.key!==bKey)cam3D.current={theta:Math.PI/4,phi:Math.PI/3.2,dist:range*1.6,tx:0,ty:0,tz:0,key:bKey};
let{theta,phi,dist}=cam3D.current;const tgt=new THREE.Vector3(cam3D.current.tx||0,cam3D.current.ty||0,cam3D.current.tz||0);
const mP=Math.floor(8e5*(ptPct/100)),st=aP.x.length>mP?Math.ceil(aP.x.length/mP):1,cnt=Math.ceil(aP.x.length/st);
const pos=new Float32Array(cnt*3),col=new Float32Array(cnt*3);let j=0;const selV=sel;
for(let i=0;i<aP.x.length&&j<cnt;i+=st){if(zH&&!(aZ[i]>-1e9))continue; // no ground estimate: not shown in the height-above-ground view
pos[j*3]=aP.x[i]-cx;pos[j*3+1]=(zH?aZ[i]:aP.z[i])-cz;pos[j*3+2]=-(aP.y[i]-cy);
const isSel=selV===null||!segs||segs.labels[i]===selV||segs.labels[i]<=0;
if(cMode==="rgb"&&aP.hasRGB){col[j*3]=aP.r[i]/255;col[j*3+1]=aP.g[i]/255;col[j*3+2]=aP.b[i]/255;}
else if(cMode==="segment"&&segs){const l=segs.labels[i];if(l<=0){col[j*3]=T.dimRgb[0]/255;col[j*3+1]=T.dimRgb[1]/255;col[j*3+2]=T.dimRgb[2]/255;}else{const h=CL[(l-1)%CL.length];col[j*3]=parseInt(h.slice(1,3),16)/255;col[j*3+1]=parseInt(h.slice(3,5),16)/255;col[j*3+2]=parseInt(h.slice(5,7),16)/255;}}
else if(cMode==="normalized"&&aZ){const t=Math.min(1,aZ[i]/30);const[r,g,b2]=hC(t);col[j*3]=r;col[j*3+1]=g;col[j*3+2]=b2;}
else if(cMode==="intensity"){const v=intensityLevel(aP.intensity[i],iRng);col[j*3]=v;col[j*3+1]=v;col[j*3+2]=v;}
else if(cMode==="classification"){const[r2,g2,b3]=clsCol(aP.classification[i]);col[j*3]=r2;col[j*3+1]=g2;col[j*3+2]=b3;}
else if(cMode==="veglayer"&&aZ){const c=LAYER_COLOURS[layerOf(aZ[i],vT)];col[j*3]=c[0]/255;col[j*3+1]=c[1]/255;col[j*3+2]=c[2]/255;}
else{const t=aB.z1===aB.z0?.5:(aP.z[i]-aB.z0)/(aB.z1-aB.z0);const[r,g,b2]=hC(t);col[j*3]=r;col[j*3+1]=g;col[j*3+2]=b2;}
// a tree other than the selected one: 30 % of its own colour over the background tone, as in the 2D view
if(!isSel){col[j*3]=col[j*3]*.3+T.haloRgb[0]/255*.7;col[j*3+1]=col[j*3+1]*.3+T.haloRgb[1]/255*.7;col[j*3+2]=col[j*3+2]*.3+T.haloRgb[2]/255*.7;}j++;}
const geom=new THREE.BufferGeometry();geom.setAttribute("position",new THREE.BufferAttribute(pos.subarray(0,j*3),3));geom.setAttribute("color",new THREE.BufferAttribute(col.subarray(0,j*3),3));
const mat=new THREE.PointsMaterial({size:ptSz*.8,vertexColors:true,sizeAttenuation:true});scene.add(new THREE.Points(geom,mat));
// ground grid at round values of the file's own coordinates, with labelled easting, northing and
// elevation axes and a north arrow, so the cloud sits in its real coordinate frame
const disp=[],ox=aP.ox||0,oy=aP.oy||0,ink=T.sceneInk,yG=zLo-cz;
const E0=ox+aB.x0,E1=ox+aB.x1,N0=oy+aB.y0,N1=oy+aB.y1,gst=nS(Math.max(E1-E0,N1-N0)||1),dec=Math.max(0,-Math.floor(Math.log10(gst)+1e-9));
const gE0=Math.floor(E0/gst)*gst,gE1=Math.ceil(E1/gst)*gst,gN0=Math.floor(N0/gst)*gst,gN1=Math.ceil(N1/gst)*gst;
const sX=e=>e-ox-cx,sZ=n=>-(n-oy-cy);
const lines=(arr,color)=>{const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(arr,3));const m=new THREE.LineBasicMaterial({color});disp.push(g,m);return new THREE.LineSegments(g,m);};
const gl=[];for(let e=gE0;e<=gE1+gst*1e-6;e+=gst)gl.push(sX(e),yG,sZ(gN0),sX(e),yG,sZ(gN1));for(let n=gN0;n<=gN1+gst*1e-6;n+=gst)gl.push(sX(gE0),yG,sZ(n),sX(gE1),yG,sZ(n));
scene.add(lines(gl,T.sceneGrid));
if(axes3D){const ax=new THREE.Group(),lh=Math.max(gE1-gE0,gN1-gN0)*.028,pad=lh*.6,fT=.022,fH=.026;
const lab=(text,col,h,cxA,cyA)=>{const fs=48,c=document.createElement("canvas"),g=c.getContext("2d");g.font=`${fs}px ${MONO}`;c.width=Math.ceil(g.measureText(text).width)+16;c.height=fs+16;
g.font=`${fs}px ${MONO}`;g.fillStyle=col;g.textBaseline="middle";g.fillText(text,8,c.height/2);const tex=new THREE.CanvasTexture(c);tex.minFilter=THREE.LinearFilter;
const m=new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,sizeAttenuation:false});const s=new THREE.Sprite(m);s.scale.set(h*c.width/c.height,h,1);s.center.set(cxA,cyA);s.renderOrder=10;disp.push(tex,m);ax.add(s);return s;};
// easting along the south edge, northing along the west edge, axis names beyond the ends,
// elevation axis at the north-east corner (behind the cloud in the default view), north arrow on the north edge
for(let e=gE0;e<=gE1+gst*1e-6;e+=gst)lab(e.toFixed(dec),ink,fT,.5,1).position.set(sX(e),yG,sZ(gN0)+pad);
for(let n=gN0;n<=gN1+gst*1e-6;n+=gst)lab(n.toFixed(dec),ink,fT,1,.5).position.set(sX(gE0)-pad,yG,sZ(n));
lab(L?"X · Doğu (m) →":"X · Easting (m) →",ac,fH,.5,1).position.set((sX(gE0)+sX(gE1))/2,yG,sZ(gN0)+pad+gst*.5);
lab(L?"Y · Kuzey (m) ↑":"Y · Northing (m) ↑",ac,fH,1,.5).position.set(sX(gE0)-pad,yG,sZ(gN1)-gst*1.1);
const nx=(sX(gE0)+sX(gE1))/2,nz=sZ(gN1),al=lh*3;ax.add(lines([nx,yG,nz,nx,yG,nz-al,nx,yG,nz-al,nx-al*.3,yG,nz-al*.6,nx,yG,nz-al,nx+al*.3,yG,nz-al*.6],0xff6384));
lab(L?"K":"N","#ff6384",.032,.5,0).position.set(nx,yG,nz-al-lh*.3);
const zs=nS(zHi-zLo||1),zdec=Math.max(0,-Math.floor(Math.log10(zs)+1e-9)),vx=sX(gE1),vz=sZ(gN1),zl=[vx,yG,vz,vx,zHi-cz,vz];
for(let z=Math.ceil(zLo/zs)*zs;z<=zHi+1e-9;z+=zs){zl.push(vx,z-cz,vz,vx+lh*.5,z-cz,vz);lab(`${z.toFixed(zdec)} m`,ink,fT,0,.5).position.set(vx+lh*.7,z-cz,vz);}
ax.add(lines(zl,T.sceneInkHex));lab(zH?(L?"Z · Zeminden yükseklik":"Z · Height above ground"):(L?"Z · Rakım":"Z · Elevation"),ac,fH,1,0).position.set(vx+lh*.5,zHi-cz+lh*.6,vz);
scene.add(ax);}
// navigation: left drag rotates; right or middle drag, Shift+drag or pan mode moves the view;
// the wheel zooms toward the point under the cursor; touch: one finger rotates, two fingers pan and pinch-zoom
let dirty=true;const upC=()=>{cam.position.set(tgt.x+dist*Math.sin(phi)*Math.cos(theta),tgt.y+dist*Math.cos(phi),tgt.z+dist*Math.sin(phi)*Math.sin(theta));cam.lookAt(tgt);cam.updateMatrixWorld();
cam3D.current={theta,phi,dist,tx:tgt.x,ty:tgt.y,tz:tgt.z,key:bKey};dirty=true;};upC();
const dE=ren.domElement;dE.style.touchAction="none";dE.style.cursor="grab";
const ptrs=new Map(),rc=new THREE.Raycaster(),ndc=new THREE.Vector2(),vR=new THREE.Vector3(),vU=new THREE.Vector3();let mode=null,last=null,pinch=null;
const panBy=(dx,dy)=>{const wpp=2*dist*Math.tan(cam.fov*Math.PI/360)/(dE.clientHeight||H);vR.setFromMatrixColumn(cam.matrixWorld,0);vU.setFromMatrixColumn(cam.matrixWorld,1);
tgt.addScaledVector(vR,-dx*wpp).addScaledVector(vU,dy*wpp);upC();};
const zoomAt=(f,px,py)=>{const nd=Math.max(range*.01,Math.min(range*6,dist*f)),ef=nd/dist;if(ef===1)return;
const r=dE.getBoundingClientRect();ndc.set(((px-r.left)/r.width)*2-1,-((py-r.top)/r.height)*2+1);rc.setFromCamera(ndc,cam);const o=rc.ray.origin,d=rc.ray.direction;
if(Math.abs(d.y)>1e-6){const t=(tgt.y-o.y)/d.y;if(t>0&&t<dist*20){const hit=o.clone().addScaledVector(d,t);tgt.sub(hit).multiplyScalar(ef).add(hit);}}dist=nd;upC();};
const panBtn=e=>e.pointerType==="mouse"&&(e.button===1||e.button===2||e.shiftKey||e.ctrlKey||e.metaKey);
const oD=e=>{if(e.pointerType==="mouse"&&e.button===1)e.preventDefault();try{dE.setPointerCapture(e.pointerId);}catch(_){}ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
if(ptrs.size===1){mode=panBtn(e)||pan3DR.current?"pan":"rot";last={x:e.clientX,y:e.clientY};}
else if(ptrs.size===2){const[p1,p2]=[...ptrs.values()];pinch={d:Math.hypot(p1.x-p2.x,p1.y-p2.y),mx:(p1.x+p2.x)/2,my:(p1.y+p2.y)/2};mode="pinch";}
dE.style.cursor=mode==="pan"?"move":"grabbing";};
const oM=e=>{if(!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
if(mode==="pinch"&&ptrs.size>=2){const[p1,p2]=[...ptrs.values()],d=Math.hypot(p1.x-p2.x,p1.y-p2.y),mx=(p1.x+p2.x)/2,my=(p1.y+p2.y)/2;
panBy(mx-pinch.mx,my-pinch.my);if(d>0&&pinch.d>0)zoomAt(pinch.d/d,mx,my);pinch={d,mx,my};return;}
if(!last)return;const dx=e.clientX-last.x,dy=e.clientY-last.y;last={x:e.clientX,y:e.clientY};
if(mode==="pan")panBy(dx,dy);else if(mode==="rot"){theta+=dx*.005;phi=Math.max(.05,Math.min(Math.PI-.1,phi-dy*.005));upC();}};
const oU=e=>{ptrs.delete(e.pointerId);pinch=null;if(ptrs.size===1){const[p1]=[...ptrs.values()];last={x:p1.x,y:p1.y};mode=pan3DR.current?"pan":"rot";}else if(!ptrs.size){mode=null;last=null;dE.style.cursor="grab";}};
const oW=e=>{e.preventDefault();const dy=e.deltaMode===1?e.deltaY*33:e.deltaY;zoomAt(Math.exp(Math.max(-.5,Math.min(.5,dy*.0015))),e.clientX,e.clientY);};
const oC=e=>e.preventDefault();
const evs=[["pointerdown",oD],["pointermove",oM],["pointerup",oU],["pointercancel",oU],["contextmenu",oC]];evs.forEach(([k,f])=>dE.addEventListener(k,f));dE.addEventListener("wheel",oW,{passive:false});
ctl3D.current={reset:()=>{theta=Math.PI/4;phi=Math.PI/3.2;dist=range*1.6;tgt.set(0,0,0);upC();},top:()=>{theta=Math.PI/2;phi=.05;dist=range*1.3;tgt.set(0,0,0);upC();}};
// follow the size of the view (window resize, panel changes)
const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(()=>{const w=el.offsetWidth,h=el.offsetHeight;if(w&&h&&(w!==dE.clientWidth||h!==dE.clientHeight)){ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true;}}):null;if(ro)ro.observe(el);
// draw only when something changed
let aId;const an=()=>{aId=requestAnimationFrame(an);if(dirty){ren.render(scene,cam);dirty=false;}};an();
cleanR.current=()=>{cancelAnimationFrame(aId);if(ro)ro.disconnect();ctl3D.current=null;evs.forEach(([k,f])=>dE.removeEventListener(k,f));dE.removeEventListener("wheel",oW);
geom.dispose();mat.dispose();disp.forEach(d=>d.dispose());ren.dispose();try{ren.forceContextLoss();}catch(_){}if(el.contains(dE))el.removeChild(dE);};
return()=>{if(cleanR.current){cleanR.current();cleanR.current=null;}};},[view,aP,aB,aZ,cMode,segs,sel,ptSz,ptPct,theme,vT,axes3D,L,ac,zH,nzMax,iRng]);

// --- mouse ---
const handleMouse=useCallback((e,act)=>{const c=topR.current;if(!c||!c._tr)return;const rect=c.getBoundingClientRect();
const px=(e.clientX-rect.left)*2,py=(e.clientY-rect.top)*2;const{oX,oY,sc,xMn,yMn}=c._tr;const wx=(px-oX)/sc+xMn,wy=(oY-py)/sc+yMn;
if(act==="down")dragR.current={on:true,moved:false,sx:e.clientX,sy:e.clientY,px:pan.x,py:pan.y};
else if(act==="move"){const P=cR.current||dR.current;if(coordR.current&&P)coordR.current.textContent=`E ${(wx+(P.ox||0)).toFixed(1)}  N ${(wy+(P.oy||0)).toFixed(1)}`;if(!dragR.current.on)return;if(Math.abs(e.clientX-dragR.current.sx)>4||Math.abs(e.clientY-dragR.current.sy)>4)dragR.current.moved=true;
if(dragR.current.moved)setPan({x:dragR.current.px+(e.clientX-dragR.current.sx),y:dragR.current.py+(e.clientY-dragR.current.sy)});}
else if(act==="up"){const wd=dragR.current.moved;dragR.current.on=false;dragR.current.moved=false;
if(!wd){if(tMode){if(!tP1)setTP1({x:wx,y:wy});else{setTP2({x:wx,y:wy});const pts=cR.current||dR.current,za=czR.current||zR.current;if(pts&&za)setTData(exTr(pts,za,tP1,{x:wx,y:wy},2));setTMode(false);}}
else if(tab==="clip"){if(!clp&&zN)setCC({x:wx,y:wy});}
// Metrics tab: a click on a crown selects that tree (nearest crown centre within the crown radius, at least 1 m);
// a second click on it, or a click on no crown, clears the selection
else if(tab==="metrics"&&mR.current){let hit=null,best=Infinity;for(const t of mR.current){const dx=(t.cxRel!==undefined?t.cxRel:t.cx)-wx,dy=(t.cyRel!==undefined?t.cyRel:t.cy)-wy,d2=dx*dx+dy*dy,r=Math.max(t.cd/2,1);if(d2<=r*r&&d2<best){best=d2;hit=t;}}
if(hit){const id=hit.id;setSel(v=>v===id?null:id);setCMode("segment");}else setSel(null);}}}
else if(act==="wheel"){e.preventDefault();setZoom(z=>Math.max(.1,Math.min(50,z*(e.deltaY>0?.9:1.1))));}
},[clp,zN,tMode,tP1,pan,tab]);

// --- render ---
if(!data)return(
<Landing L={L} setLang={setLang} onFile={handleFile} onSample={loadSample} busy={/\.\.\.$|…$/.test(msg)} message={msg} version={FORA_VERSION} repo={FORA_REPO} doi={FORA_DOI} articleDoi={FORA_PAPER_DOI} bibtex={FORA_BIBTEX}
groundPanel={<div>
<label style={{fontSize:FS.md,color:tx,display:"flex",alignItems:"center",gap:4,marginBottom:3,cursor:"pointer"}}><input type="radio" name="dtmSrcL" checked={dtmSrc==="auto"} onChange={()=>{setDtmSrc("auto");applyGround("auto",null);}} style={{margin:0}}/>{L?"Otomatik (grid min-Z)":"Auto (grid min-Z)"}</label>
<label style={{fontSize:FS.md,color:tx,display:"flex",alignItems:"center",gap:4,marginBottom:3,cursor:"pointer"}}><input type="radio" name="dtmSrcL" checked={dtmSrc==="external"} onChange={()=>{setDtmSrc("external");if(extDTM)applyGround("external",extDTM);}} style={{margin:0}}/>{L?"Harici DTM yükle":"External DTM"}</label>
{dtmSrc==="external"&&(<><label style={{...OB,display:"inline-block",marginTop:6,marginBottom:6}}>{extDTM?(L?"DTM Değiştir":"Change DTM"):(L?"DTM Seç":"Select DTM")}<input type="file" accept=".tif,.tiff,.asc,.txt,.xyz,.csv" onChange={handleDTM} style={{display:"none"}}/></label><div style={{fontSize:FS.sm,color:txM,marginTop:3,lineHeight:1.4}}>{L?"Desteklenen: GeoTIFF (.tif/.tiff), ESRI ASCII (.asc/.txt) veya XYZ zemin (.xyz/.csv)":"Supported: GeoTIFF (.tif/.tiff), ESRI ASCII (.asc/.txt), or XYZ ground (.xyz/.csv)"}</div>{extDTM&&<div style={{fontSize:FS.md,color:gn2,marginTop:4,fontWeight:600}}>✓ DTM {L?"yüklendi":"loaded"}: {extDTM.w}×{extDTM.h} {L?"hücre":"cells"}</div>}</>)}
</div>}
extra={<>
{showLaz&&<div style={{fontSize:FS.sm,color:txM,lineHeight:1.8,padding:8,background:dk,border:`1px solid ${bd}`,borderRadius:8,maxWidth:360,marginTop:4}}>
<div style={{fontSize:FS.md,fontWeight:700,color:og,marginBottom:6}}>{L?"LAZ açılamadı. LAS'a dönüştürüp yükleyebilirsiniz:":"Could not open the LAZ. Convert it to LAS and load that:"}</div>
<div><b>CloudCompare:</b> File→Open .laz→Save As .las</div>
<div><b>R:</b> <code>readLAS("f.laz") |&gt; writeLAS("f.las")</code></div>
<div><b>LAStools:</b> <code>las2las -i f.laz -o f.las</code></div>
<div><b>PDAL:</b> <code>pdal translate f.laz f.las</code></div></div>}
</>}/>);

return(
<div className="fa" style={{"--fa-text":tx,"--fa-muted":txM,"--fa-line":bd,"--fa-amber":T.amber,"--fa-canopy":ac,fontFamily:FONT,fontSize:FS.md,fontVariantNumeric:"tabular-nums",background:dk,color:tx,height:"100vh",display:"flex",flexDirection:"column",overflow:"hidden"}}>
<style>{FA_CSS}</style>
{/* HEADER: the brand and the controls of the view, as on the start page */}
<div style={{padding:"8px 14px",background:pn2,borderBottom:`1px solid ${bd}`,display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
<span style={{color:tx,fontWeight:800,fontSize:FS.xl,letterSpacing:".06em",display:"inline-flex",alignItems:"center",gap:8,marginRight:6}}><Logo size={24} ring={ac} dot={T.amber}/>FORA</span>
<div style={{flex:1}}/>
<div role="group" aria-label={L?"Görünüm":"View"} style={SG}><button aria-pressed={view==="2d"} style={SW(view==="2d")} onClick={()=>{if(view!=="2d")setAutoV(null);setView("2d");}}>2D</button><button aria-pressed={view==="3d"} style={SW(view==="3d")} onClick={()=>{if(view!=="3d")setAutoV(null);setView("3d");}}>3D</button></div>
<label style={{display:"inline-flex",alignItems:"center",gap:6,color:txM,fontSize:FS.sm}}>{L?"Renk":"Colour"}<select style={{...IN,width:"auto",minWidth:132}} value={cMode} onChange={e=>{setCMode(e.target.value);if(e.target.value==="veglayer")setTab("tools");}}><option value="height">{L?"Yükseklik":"Height"}</option><option value="normalized">Normalize</option>{aP.hasRGB&&<option value="rgb">RGB</option>}<option value="intensity">{L?"Yoğunluk":"Intensity"}</option><option value="classification">{L?"Sınıf":"Classification"}</option><option value="veglayer">{L?"Vejetasyon katmanı":"Vegetation layers"}</option>{segs&&<option value="segment">Segment</option>}</select></label>
<a href={`${FORA_REPO}/blob/main/docs/${L?"KILAVUZ":"MANUAL"}.md`} target="_blank" rel="noopener noreferrer" title={L?"Kullanım kılavuzunu yeni sekmede aç":"Open the user manual in a new tab"} style={{...OB,color:tx,textDecoration:"none"}}>{L?"Kılavuz":"Manual"}</a>
<button title={L?"Açık ve koyu tema arasında geç":"Switch between the light and dark theme"} style={BT(false)} onClick={()=>setTheme(t=>t==="dark"?"light":"dark")}>{theme==="dark"?(L?"Açık tema":"Light theme"):(L?"Koyu tema":"Dark theme")}</button>
<div role="group" aria-label={L?"Dil":"Language"} style={SG}><button aria-pressed={!L} style={SW(!L)} onClick={()=>setLang("EN")}>EN</button><button aria-pressed={L} style={SW(L)} onClick={()=>setLang("TR")}>TR</button></div>
{clp&&<button title={L?"Kesmeyi geri al: bütün alana dön":"Undo the clip: back to the whole area"} style={OB} onClick={hReset}>{L?"Kesmeyi geri al":"Undo clip"}</button>}
<label style={{...OB,cursor:"pointer"}}>{L?"Yeni dosya":"New file"}<input type="file" accept=".las,.laz" onChange={handleFile} style={{display:"none"}}/></label></div>
{/* STATUS: what is loaded and what just happened. Always there, so the views do not jump when a message comes or goes. */}
<div role="status" style={{padding:"6px 14px",background:dk,borderBottom:`1px solid ${bd}`,display:"flex",alignItems:"baseline",columnGap:16,rowGap:2,flexWrap:"wrap",fontSize:FS.sm,minHeight:31}}>
{lasInfo?.fileName&&<span style={{color:tx,fontWeight:600}}>{lasInfo.fileName}</span>}
<span style={{color:txM}}>{aP.x.length.toLocaleString(L?"tr-TR":"en-US")} {L?"nokta":"points"}</span>
{segs&&<span title={L?"Ölçülen ağaç (≥5 nokta) / bulunan segment":"Measured trees (≥5 points) / detected segments"} style={{color:gn2}}>{met?`${met.length} / ${segs.count}`:segs.count} {L?"ağaç":"trees"}</span>}
{msg&&<span style={{color:/^⚠/.test(msg)?og:tx,flex:"1 1 420px",minWidth:0}}>{msg}</span>}
</div>

<div style={{flex:1,display:"flex",overflow:"hidden"}}>
{/* CANVAS — topR ASLA boyut değiştirmez */}
<div style={{flex:1,display:"flex",flexDirection:"column",minWidth:0,minHeight:0}}>
  {/* ANA GÖRÜNTÜ — minHeight:0 lets it shrink when the transect panel opens */}
  <div style={{flex:1,display:"flex",position:"relative",minHeight:0}}>
    {/* colour legend: what the colours mean, in the units of the current colour mode */}
    {aP&&aB&&(()=>{const box={position:"absolute",top:12,left:12,zIndex:5,background:dk+"e6",border:`1px solid ${bd}`,borderRadius:8,padding:"8px 10px",fontSize:FS.sm,color:txM,lineHeight:1.5,pointerEvents:"none",maxWidth:240};
    const title=t=><div style={{color:tx,marginBottom:4,fontWeight:600}}>{t}</div>;
    const grad=(t,top,mid,bot,cols)=>(<div style={box}>{title(t)}<div style={{display:"flex",gap:8}}><div style={{width:12,height:90,borderRadius:2,background:`linear-gradient(to top,${cols})`}}/><div style={{display:"flex",flexDirection:"column",justifyContent:"space-between",height:90}}><span>{top}</span><span>{mid}</span><span>{bot}</span></div></div></div>);
    const sw=(rgb,label,k)=>(<div key={k} style={{display:"flex",alignItems:"center",gap:5}}><span style={{width:9,height:9,borderRadius:2,background:`rgb(${rgb.join(",")})`,display:"inline-block",flexShrink:0}}/>{label}</div>);
    const HCG="rgb(0,0,255),rgb(0,255,0),rgb(255,0,0)";
    if(cMode==="normalized"&&aZ)return grad(L?"Zeminden yükseklik":"Height above ground","≥ 30 m","15 m","0 m",HCG);
    if(cMode==="intensity"&&iRng)return grad(L?"Yoğunluk (dosyanın aralığı)":"Intensity (file range)",`≥ ${iRng.hi}`,`${Math.round((iRng.lo+iRng.hi)/2)}`,`≤ ${iRng.lo}`,"rgb(0,0,0),rgb(255,255,255)");
    if(cMode==="classification"&&lasInfo)return(<div style={box}>{title(L?"Sınıf (ASPRS)":"Class (ASPRS)")}{lasInfo.classes.slice(0,8).map(c=>sw(clsCol(c.code).map(v=>Math.round(v*255)),`${c.code} · ${c.label}`,c.code))}</div>);
    if(cMode==="veglayer"&&aZ)return(<div style={box}>{title(L?"Vejetasyon katmanı":"Vegetation layer")}{[[0,L?`Zemin / diğer (< ${vg} m)`:`Ground / other (< ${vg} m)`],[1,L?`Düşük (${vg}–${vl} m)`:`Low (${vg}–${vl} m)`],[2,L?`Orta (${vl}–${vm} m)`:`Medium (${vl}–${vm} m)`],[3,L?`Yüksek (> ${vm} m)`:`High (> ${vm} m)`]].map(([k,lab])=>sw(LAYER_COLOURS[k],lab,k))}</div>);
    if(cMode==="segment"||(cMode==="rgb"&&aP.hasRGB))return null;
    return grad(L?"Rakım (dosyadaki Z)":"Elevation (file Z)",`${aB.z1.toFixed(1)} m`,`${((aB.z0+aB.z1)/2).toFixed(1)} m`,`${aB.z0.toFixed(1)} m`,HCG);})()}
    {view==="2d"?(<>
      <div style={{flex:2,position:"relative",minWidth:0,minHeight:0}}>
        <canvas ref={topR} style={{position:"absolute",left:0,top:0,width:"100%",height:"100%",cursor:tMode?"crosshair":"grab",display:"block"}}
          onMouseDown={e=>handleMouse(e,"down")} onMouseMove={e=>handleMouse(e,"move")}
          onMouseUp={e=>handleMouse(e,"up")} onMouseLeave={e=>{dragR.current.on=false;dragR.current.moved=false;if(coordR.current)coordR.current.textContent="";}}
          onWheel={e=>handleMouse(e,"wheel")}/>
        <div style={{position:"absolute",bottom:26,left:64,fontSize:FS.sm,color:txM,background:dk+"d9",padding:"4px 8px",borderRadius:6,pointerEvents:"none"}}>
          {tMode?(L?"Kesit için iki nokta tıkla.":"Click two points for the transect."):tab==="clip"&&!clp&&zN?(L?"Tıklamak kesme merkezini koyar, sürüklemek kaydırır, tekerlek yakınlaştırır.":"Click sets the clip centre, drag pans, the wheel zooms."):tab==="metrics"&&met?(L?"Bir taca tıklamak o ağacı seçer, sürüklemek kaydırır, tekerlek yakınlaştırır.":"Click on a crown selects that tree, drag pans, the wheel zooms."):(L?"Sürüklemek kaydırır, tekerlek yakınlaştırır.":"Drag pans, the wheel zooms.")}</div>
        <div ref={coordR} style={{position:"absolute",top:10,right:12,fontSize:FS.sm,color:tx,background:dk+"d9",padding:"4px 8px",borderRadius:6,pointerEvents:"none",fontFamily:MONO}}/>
      </div>
      <div style={{flex:1,borderLeft:`1px solid ${bd}`,position:"relative",minWidth:0,minHeight:0}}><canvas ref={sideR} style={{position:"absolute",left:0,top:0,width:"100%",height:"100%",display:"block"}}/></div>
    </>):(<div style={{flex:1,position:"relative",minWidth:0,minHeight:0}}>
      <div ref={threeR} style={{position:"absolute",inset:0}}/>
      {aP&&<div style={{position:"absolute",top:12,right:12,zIndex:6,display:"flex",gap:6}}>
        {[[L?"Sıfırla":"Reset",L?"Başlangıç görünümüne dön":"Back to the initial view",()=>ctl3D.current&&ctl3D.current.reset(),false],
          [L?"Üstten":"Top",L?"Üstten bak, kuzey yukarıda":"Look from above, north up",()=>ctl3D.current&&ctl3D.current.top(),false],
          [L?"Kaydır":"Pan",L?"Kaydırma modu: sol tık ve tek parmak görünümü kaydırır (dokunmatik yüzey ve tablet için)":"Pan mode: left button and one finger move the view (for touchpads and tablets)",()=>setPan3D(v=>!v),pan3D],
          [L?"Eksenler":"Axes",L?"Koordinat eksenlerini göster/gizle":"Show or hide the coordinate axes",()=>setAxes3D(v=>!v),axes3D],
          ...(aZ?[[zH?(L?"Zeminden":"Above ground"):(L?"Rakım":"Elevation"),L?"Dikey eksen: zeminden yükseklik veya dosyadaki rakım (tıklayınca değişir)":"Vertical axis: height above ground or file elevation (click to switch)",()=>setZView(v=>v==="ground"?"elev":"ground"),zH]]:[])].map(([lb,tt,fn,on])=>(
          <button key={lb} title={tt} onClick={fn} aria-pressed={on} style={{...BT(on),background:on?bd:dk+"e6"}}>{lb}</button>))}
      </div>}
      {aP&&<div style={{position:"absolute",bottom:10,left:12,right:12,width:"fit-content",maxWidth:760,zIndex:6,fontSize:FS.sm,color:txM,background:dk+"d9",padding:"4px 8px",borderRadius:6,pointerEvents:"none",lineHeight:1.45}}>
        {L?"Sol tuşla sürüklemek döndürür; sağ veya orta tuşla, ya da Shift ile sürüklemek kaydırır; tekerlek imlecin olduğu yere yakınlaştırır. Dokunmatik ekranda bir parmak döndürür, iki parmak kaydırır ve yakınlaştırır."
          :"Left drag rotates; right or middle drag, or Shift with drag, pans; the wheel zooms to the cursor. On a touch screen one finger rotates, two fingers pan and zoom."}</div>}
    </div>)}
  </div>
  {/* TRANSECT — SADECE 2D, her zaman DOM'da, veri yoksa height:0 */}
  {view==="2d"&&<div style={{height:hasTrans?210:0,overflow:"hidden",borderTop:hasTrans?"2px solid #ff6384":"none",flexShrink:0}}>
    <canvas ref={transR} style={{width:"100%",height:"100%",display:"block"}}
      onMouseDown={e=>e.stopPropagation()} onMouseMove={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}/>
  </div>}
</div>

{/* PANEL: the tabs follow the order of the work, left to right and top to bottom */}
<div style={{width:"clamp(300px,30vw,440px)",flexShrink:0,background:pn2,borderLeft:`1px solid ${bd}`,display:"flex",flexDirection:"column",overflow:"hidden"}}>
<div role="tablist" aria-label={L?"Adımlar":"Steps"} style={{display:"flex",flexWrap:"wrap",gap:4,padding:8,borderBottom:`1px solid ${bd}`}}>
{[["tools",L?"Araç":"Tools"],["clip",L?"Kes":"Clip"],["seg","Segment"],["metrics",L?"Metrik":"Metrics"],["species",L?"Tür":"Species"],["area",L?"Alan":"Area"],["stats",L?"İstatistik":"Stats"],["transect",L?"Kesit":"Transect"]].map(([k,v])=>(
<button key={k} role="tab" aria-selected={tab===k} style={{flex:"1 0 calc(25% - 4px)",minWidth:0,padding:"7px 2px",background:tab===k?bd:"transparent",color:tab===k?tx:txM,border:"none",borderRadius:6,cursor:"pointer",fontSize:FS.sm,fontFamily:"inherit",fontWeight:tab===k?600:500,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}} onClick={()=>setTab(k)}>{v}</button>))}</div>
<div style={{flex:1,overflowY:"auto",padding:"14px 14px 24px",display:"flex",flexDirection:"column",gap:16}}>

{tab==="tools"&&(<><Sc t={L?"Görüntü":"Display"}>
<Rw l={L?"Nokta boyutu":"Point size"}><input type="range" min={.5} max={5} step={.25} value={ptSz} onChange={e=>setPtSz(+e.target.value)} style={{flex:1}}/><span style={{fontSize:FS.sm,color:txM,width:30,textAlign:"right"}}>{ptSz}</span></Rw>
<Rw l={L?"Gösterilen nokta":"Points shown"}><input type="range" min={10} max={100} step={5} value={ptPct} onChange={e=>setPtPct(+e.target.value)} style={{flex:1}}/><span style={{fontSize:FS.sm,color:txM,width:40,textAlign:"right"}}>{ptPct}%</span></Rw>
{aZ&&<Rw l={L?"Dikey eksen":"Vertical axis"}><div style={{display:"flex",gap:4,flexWrap:"wrap"}}>{[["ground",L?"Zeminden yükseklik":"Height above ground"],["elev",L?"Rakım":"Elevation"]].map(([k,lb])=><button key={k} title={L?"3D görünüm ve yan görünüm":"3D view and side view"} style={{...BT(zView===k),padding:"4px 9px"}} onClick={()=>setZView(k)}>{lb}</button>)}</div></Rw>}</Sc>
{cMode==="veglayer"&&<Sc t={L?"Vejetasyon katmanları":"Vegetation layers"}>
<div style={{display:"flex",flexWrap:"wrap",gap:8,fontSize:FS.sm,color:txM,marginBottom:6}}>
{[["g",L?"Zemin <":"Ground <"],["l",L?"Düşük <":"Low <"],["m",L?"Orta <":"Medium <"]].map(([k,lab])=><label key={k} style={{display:"flex",alignItems:"center",gap:3}}>{lab}<input type="number" step="0.5" min="0" value={vegThr[k]} onChange={e=>setVegThr({...vegThr,[k]:e.target.value})} style={{...IN,width:52,padding:"3px 5px"}}/>m</label>)}
{(vegThr.g!==String(VEG_THRESHOLDS.groundMax)||vegThr.l!==String(VEG_THRESHOLDS.lowMax)||vegThr.m!==String(VEG_THRESHOLDS.mediumMax))&&<button style={{...BT(false),fontSize:FS.xs,padding:"3px 8px"}} onClick={()=>setVegThr({g:String(VEG_THRESHOLDS.groundMax),l:String(VEG_THRESHOLDS.lowMax),m:String(VEG_THRESHOLDS.mediumMax)})}>{L?"Varsayılana dön":"Reset"}</button>}</div>
{!vOk&&<div style={{fontSize:FS.xs,color:og,marginBottom:4}}>{L?"Eşikler artan sırada olmalı (zemin < düşük < orta); varsayılanlar kullanılıyor.":"Thresholds must increase (ground < low < medium); using the defaults."}</div>}
{vegSum&&<div style={{fontSize:FS.sm,color:txM,lineHeight:1.8}}>
{[[0,L?`Zemin / diğer (< ${vg} m)`:`Ground / other (< ${vg} m)`,vegSum.total-vegSum.vegetationPoints],[1,L?`Düşük (${vg}–${vl} m)`:`Low (${vg}–${vl} m)`,vegSum.layers[0].count],[2,L?`Orta (${vl}–${vm} m)`:`Medium (${vl}–${vm} m)`,vegSum.layers[1].count],[3,L?`Yüksek (> ${vm} m)`:`High (> ${vm} m)`,vegSum.layers[2].count]].map(([k,lab,cnt])=>{const c=LAYER_COLOURS[k];return(
<div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:7,height:7,borderRadius:2,background:`rgb(${c.join(",")})`,display:"inline-block"}}/>{lab}</span><span style={{color:tx}}>{vegSum.total>0?(100*cnt/vegSum.total).toFixed(1):"0.0"}%</span></div>);})}
<div style={{marginTop:4}}>{L?`Vejetasyon noktalarının %${(vegSum.understoreyFraction*100).toFixed(1)}'i kanopi altında (düşük + orta).`:`${(vegSum.understoreyFraction*100).toFixed(1)}% of vegetation points are below the canopy (low + medium).`}</div></div>}
<div style={{fontSize:FS.xs,color:txM,marginTop:10,...NT}}>{L?"Katmanlar normalize yüksekliğe (zeminden yükseklik) göre ayrılır; dosyadaki sınıf alanı kullanılmaz. Varsayılan eşikler yaygın ormancılık ayrımıdır, alanınıza göre değiştirebilirsiniz. Zemini bulunamayan noktalar 'diğer' sayılır. Yüzdeler görüntülenen alandaki (kırpıldıysa kırpılan) tüm noktalara göredir.":"Layers are split by normalised height (height above ground); the file's class field is not used. The default thresholds are a common forestry split; adjust them to your site. Points with no ground estimate count as 'other'. Percentages are of all points in the current area (the clip, if any)."}</div>
</Sc>}
<Sc t={L?"Yer (DTM)":"Ground (DTM)"}>
<div style={{fontSize:FS.sm,color:txM,marginBottom:4,lineHeight:1.4}}>{L?"Seçim yüklü dosyaya hemen uygulanır. Ağaçlar bulunmuşsa Segment sekmesinde yeniden bulun; elle girilen saha ölçümleri yeni ağaçlara taşınır.":"Applied to the loaded file at once. If the trees were detected, detect them again in the Segment tab; field measurements typed in are carried over to the new trees."}</div>
<label style={{fontSize:FS.md,color:tx,display:"flex",alignItems:"center",gap:4,marginBottom:3,cursor:"pointer"}}><input type="radio" name="dtmSrc" checked={dtmSrc==="auto"} onChange={()=>{setDtmSrc("auto");applyGround("auto",null);}} style={{margin:0}}/>{L?"Otomatik (grid min-Z)":"Auto (grid min-Z)"}</label>
<label style={{fontSize:FS.md,color:tx,display:"flex",alignItems:"center",gap:4,marginBottom:3,cursor:"pointer"}}><input type="radio" name="dtmSrc" checked={dtmSrc==="external"} onChange={()=>{setDtmSrc("external");if(extDTM)applyGround("external",extDTM);}} style={{margin:0}}/>{L?"Harici DTM":"External DTM"}</label>
{dtmSrc==="external"&&(<><label style={{...OB,display:"inline-block",marginTop:6,marginBottom:6}}>{extDTM?(L?"DTM Değiştir":"Change DTM"):(L?"DTM Seç":"Select DTM")}<input type="file" accept=".tif,.tiff,.asc,.txt,.xyz,.csv" onChange={handleDTM} style={{display:"none"}}/></label><div style={{fontSize:FS.xs,color:txM,lineHeight:1.4}}>{L?".tif (GeoTIFF), .asc/.txt (ESRI) veya .xyz/.csv (zemin)":".tif (GeoTIFF), .asc/.txt (ESRI), or .xyz/.csv (ground)"}</div>{extDTM&&<div style={{fontSize:FS.sm,color:gn2,marginTop:3,fontWeight:600}}>✓ DTM {extDTM.w}×{extDTM.h}</div>}</>)}
</Sc>
{lasInfo&&<Sc t={L?"LAS dosyası":"LAS file"}><div style={{fontSize:FS.sm,color:txM,lineHeight:1.8}}>
{clp&&<div style={{color:txD,fontSize:FS.xs,lineHeight:1.4,marginBottom:6}}>{L?"Bu değerler dosyanın tamamı içindir; kesilen alanın bilgisi Kes sekmesindedir.":"These values are for the whole file; the clipped area is described in the Clip tab."}</div>}
{[[L?"Sürüm":"Version",`${data.format==="LAZ"?"LAZ":"LAS"} ${data.ver}`],[L?"Nokta":"Points",lasInfo.subsampled?`${lasInfo.pointCount.toLocaleString(L?"tr-TR":"en-US")} / ${lasInfo.originalCount.toLocaleString(L?"tr-TR":"en-US")}`:lasInfo.originalCount.toLocaleString(L?"tr-TR":"en-US")],[L?"Nokta yoğunluğu":"Point density",`${lasInfo.densityPerM2.toFixed(1)} ${L?"nokta":"pts"}/m²`],[L?"Kapsam":"Extent",`${lasInfo.widthM.toFixed(0)} × ${lasInfo.heightM.toFixed(0)} m`],[L?"Alan (sınır kutusu)":"Area (bounding box)",`${lasInfo.areaHa.toFixed(2)} ha`],[L?"Rakım":"Elevation",`${lasInfo.minElev.toFixed(1)} – ${lasInfo.maxElev.toFixed(1)} m`],...(zN?[[L?"Zeminden yükseklik":"Height above ground",`0 – ${nzMaxAll.toFixed(1)} m`]]:[]),["RGB",lasInfo.hasRGB?(L?"var":"yes"):(L?"yok":"no")],[L?"Koordinat sistemi":"Coordinate system",crs?`${crs.epsg?`EPSG:${crs.epsg}`:""}${crs.name?`${crs.epsg?" · ":""}${crs.name}`:""}`||(L?"dosyada var, kod yok":"in the file, no code"):(L?"dosyada yok":"not in the file")]].map(([k,v])=>
<div key={k} style={{display:"flex",justifyContent:"space-between"}}><span>{k}</span><span style={{color:tx}}>{v}</span></div>)}
{crs&&<div style={{color:txD,fontSize:FS.xs,textAlign:"right"}}>{L?`kaynak: ${crs.source==="WKT"?"WKT kaydı":"GeoKey kaydı"}`:`source: ${crs.source} record`}{crs.units&&crs.units!=="metre"&&crs.units!=="degree"?(L?` · birim: ${crs.units}`:` · units: ${crs.units}`):""}</div>}
{!crs&&<div style={{marginTop:2}}><div style={{color:txD,fontSize:FS.xs,lineHeight:1.4,marginBottom:2}}>{L?"Dosya koordinat sistemini yazmıyor. Biliyorsanız seçin (rapora yazılır; planlanan arka plan haritaları için de gerekecek):":"The file does not state its coordinate system. If you know it, choose it (it is written in the report and will also be needed for the planned background maps):"}</div>
<div style={{display:"flex",gap:4}}><select style={{...IN,flex:1,width:"auto",minWidth:0}} value={COMMON_CRS.some(c=>String(c.code)===crsUser)?crsUser:(crsUser?"other":"")} onChange={e=>setCrsUser(e.target.value==="other"?(crsUser&&!COMMON_CRS.some(c=>String(c.code)===crsUser)?crsUser:" "):e.target.value)}><option value="">{L?"— seçilmedi —":"— not set —"}</option>{COMMON_CRS.map(c=><option key={c.code} value={String(c.code)}>{c.name} (EPSG:{c.code})</option>)}<option value="other">{L?"Başka (EPSG kodu)":"Other (EPSG code)"}</option></select>
{crsUser&&!COMMON_CRS.some(c=>String(c.code)===crsUser)&&<input style={{...IN,width:64}} placeholder="EPSG" value={crsUser.trim()} onChange={e=>setCrsUser(e.target.value.replace(/[^0-9]/g,"")||" ")}/>}</div>
{crsUser.trim()&&<div style={{fontSize:FS.xs,color:gn2,marginTop:2}}>✓ EPSG:{crsUser.trim()}{epsgName(crsUser.trim())?` · ${epsgName(crsUser.trim())}`:""} {L?"(sizin seçiminiz)":"(your choice)"}</div>}</div>}
{looksLikeDegrees(lasInfo,crs)&&<div style={{marginTop:8,...WN,fontSize:FS.xs}}>{degMsg()}</div>}
{crs?.units==="foot"&&<div style={{marginTop:8,...WN,fontSize:FS.xs}}>{L?"⚠ Yatay birim feet. FORA metre varsayar; boy, taç ve alan değerleri yanlış olur.":"⚠ Horizontal units are feet. FORA assumes metres; heights, crowns and areas will be wrong."}</div>}
{lasInfo.classes.length>0&&<><div style={{marginTop:4,color:txD}}>{L?"Sınıf dağılımı (ASPRS)":"Class distribution (ASPRS)"}{lasInfo.subsampled?(L?" · örneklem":" · sample"):""}</div>
{lasInfo.classes.map(c=>{const col=clsCol(c.code).map(v=>Math.round(v*255));return(<div key={c.code} style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:7,height:7,borderRadius:2,background:`rgb(${col.join(",")})`,display:"inline-block"}}/>{c.code} · {c.label}</span><span style={{color:tx}}>{c.pct.toFixed(1)}%</span></div>);})}</>}
</div></Sc>}
<Sc t={L?"Dışa aktar":"Export"}><button style={{...OB,width:"100%"}} onClick={hImg}>{L?"Görüntüyü kaydet":"Save image"}</button></Sc></>)}

{(tab==="clip"||tab==="transect")&&autoV&&view==="2d"&&<div style={{fontSize:FS.sm,color:txM,...NT}}>{tab==="clip"?(L?"Kesme 2D haritada yapılır, bu yüzden görünüm 2D'ye geçti. Kesince ya da sekmeden çıkınca 3D'ye döner.":"Clipping is done on the 2D map, so the view switched to 2D. It returns to 3D when you clip or leave this tab."):(L?"Kesit 2D haritada çizilir, bu yüzden görünüm 2D'ye geçti. Sekmeden çıkınca 3D'ye döner.":"The transect is drawn on the 2D map, so the view switched to 2D. It returns to 3D when you leave this tab.")}</div>}
{tab==="clip"&&view==="3d"&&!clp&&<Sc t={L?"Alanı kes":"Clip"}><div style={{fontSize:FS.md,color:og,...WN}}>{L?"Kesme yalnız 2D görünümde yapılır.":"Clipping works in the 2D view only."}</div></Sc>}
{tab==="clip"&&view==="2d"&&!clp&&(<Sc t={L?"Alanı kes":"Clip"}><div style={{display:"flex",gap:4,marginBottom:6}}><button aria-pressed={cs==="circle"} style={BT(cs==="circle")} onClick={()=>setCS("circle")}>{L?"Daire":"Circle"}</button><button aria-pressed={cs==="rect"} style={BT(cs==="rect")} onClick={()=>setCS("rect")}>{L?"Kare":"Square"}</button></div>
<Rw l={L?"Yarıçap R (m)":"Radius R (m)"}><input type="number" value={cr} onChange={e=>setCR(+e.target.value)} style={IN} min={1} max={500}/><input type="range" value={cr} onChange={e=>setCR(+e.target.value)} min={1} max={200} style={{flex:1}}/></Rw>
<div style={{fontSize:FS.sm,color:txM,marginTop:4}}>{cc?`${L?"Merkez":"Centre"}: E ${(cc.x+(aP.ox||0)).toFixed(1)}  N ${(cc.y+(aP.oy||0)).toFixed(1)}`:(L?"Merkezi koymak için 2D görünümde bir yere tıklayın.":"Click in the 2D view to place the centre.")}</div>
<button style={{...PB,width:"100%",marginTop:8}} onClick={hClip} disabled={!cc}>{L?"Seçili alanı kes":"Clip to this area"}</button></Sc>)}
{tab==="clip"&&clp&&<Sc t={L?"Alanı kes":"Clip"}><div style={{color:gn2,fontSize:FS.md,marginBottom:6}}>✓ {L?"Kesilen alanla çalışıyorsunuz; bütün hesaplar bu alanda yapılır.":"You are working on the clipped area; every calculation uses it."}</div><div style={{fontSize:FS.sm,color:txM,lineHeight:1.8}}>{[[L?"Biçim":"Shape",cs==="circle"?(L?`Daire, R = ${cr} m`:`Circle, R = ${cr} m`):(L?`Kare, ${2*cr} × ${2*cr} m`:`Square, ${2*cr} × ${2*cr} m`)],[L?"Alan":"Area",`${(cs==="circle"?Math.PI*cr*cr:4*cr*cr).toFixed(0)} m²`],[L?"Nokta":"Points",clp.x.length.toLocaleString(L?"tr-TR":"en-US")],[L?"Rakım":"Elevation",`${aB.z0.toFixed(1)} – ${aB.z1.toFixed(1)} m`],...(aZ?[[L?"Zeminden yükseklik":"Height above ground",`0 – ${nzMax.toFixed(1)} m`]]:[])].map(([k,v])=><div key={k} style={{display:"flex",justifyContent:"space-between"}}><span>{k}</span><span style={{color:tx}}>{v}</span></div>)}</div><button title={L?"Bütün alana döner; bulunan ağaçlar da silinir":"Back to the whole area; the detected trees are cleared too"} style={{...OB,width:"100%",marginTop:10}} onClick={hReset}>{L?"Kesmeyi geri al":"Undo clip"}</button></Sc>}

{tab==="seg"&&(<Sc t={L?"Segmentasyon":"Segmentation"}>
<Rw l={L?"Hücre boyutu (m)":"Cell size (m)"}><input type="number" value={sCell} onChange={e=>setSCell(+e.target.value)} style={IN} min={.1} max={5} step={.1}/></Rw>
<Rw l={L?"En az boy (m)":"Minimum height (m)"}><input type="number" value={sMinH} onChange={e=>setSMinH(+e.target.value)} style={IN} min={.5} max={15} step={.5}/></Rw>
<Rw l={L?"Arama yarıçapı (m)":"Search radius (m)"}><input type="number" value={sSR} onChange={e=>setSSR(+e.target.value)} style={IN} min={.5} max={20} step={.5}/></Rw>
<div style={{marginTop:6,paddingTop:6,borderTop:`1px solid ${bd}`}}>
<div style={{fontSize:FS.sm,color:tx,marginBottom:6,fontWeight:600}}>{L?"Pencere modu":"Window mode"}</div>
<label style={{fontSize:FS.md,color:tx,display:"flex",alignItems:"center",gap:4,marginBottom:3,cursor:"pointer"}}><input type="radio" name="wsMode" checked={!vwsMode} onChange={()=>setVwsMode(false)} style={{margin:0}}/>{L?"Sabit (varsayılan)":"Fixed (default)"}</label>
<label style={{fontSize:FS.md,color:tx,display:"flex",alignItems:"center",gap:4,marginBottom:3,cursor:"pointer"}}><input type="radio" name="wsMode" checked={vwsMode} onChange={()=>setVwsMode(true)} style={{margin:0}}/>VWS (Popescu & Wynne 2004)</label>
{vwsMode&&(<select value={vwsPreset} onChange={e=>setVwsPreset(e.target.value)} style={{...IN,width:"100%",marginTop:3}}><option value="pine">Pine / coniferous</option><option value="deciduous">Deciduous / broadleaved</option><option value="combined">Combined (mixed forest)</option><option value="linear_boreal">Linear (boreal-tuned, empirical)</option><option value="custom">{L?"Özel (site-specific)":"Custom (site-specific)"}</option></select>)}
{vwsMode&&vwsPreset==="custom"&&(<div style={{marginTop:8,padding:10,background:dk,border:`1px solid ${bd}`,borderRadius:8}}>
<div style={{display:"flex",gap:6,marginBottom:4}}>
<label style={{fontSize:FS.sm,color:tx,display:"flex",alignItems:"center",gap:3,cursor:"pointer"}}><input type="radio" name="cvMode" checked={vwsCustom.mode==="linear"} onChange={()=>setVwsCustom({...vwsCustom,mode:"linear"})} style={{margin:0}}/>{L?"Doğrusal":"Linear"}</label>
<label style={{fontSize:FS.sm,color:tx,display:"flex",alignItems:"center",gap:3,cursor:"pointer"}}><input type="radio" name="cvMode" checked={vwsCustom.mode==="quad"} onChange={()=>setVwsCustom({...vwsCustom,mode:"quad"})} style={{margin:0}}/>{L?"Karesel":"Quadratic"}</label>
</div>
<div style={{fontSize:FS.xs,color:txM,marginBottom:4,fontStyle:"italic",lineHeight:1.3}}>{vwsCustom.mode==="linear"?"CW = clamp(a + b·H, min, max)":"CW = a + b·H + c·H²"}</div>
<div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
<div style={{flex:"1 1 40%"}}><span style={{fontSize:FS.xs,color:txM}}>a</span><input type="number" step="0.001" value={vwsCustom.a} onChange={e=>setVwsCustom({...vwsCustom,a:e.target.value})} style={{...IN,width:"100%"}}/></div>
<div style={{flex:"1 1 40%"}}><span style={{fontSize:FS.xs,color:txM}}>b</span><input type="number" step="0.001" value={vwsCustom.b} onChange={e=>setVwsCustom({...vwsCustom,b:e.target.value})} style={{...IN,width:"100%"}}/></div>
{vwsCustom.mode==="quad"&&(<div style={{flex:"1 1 40%"}}><span style={{fontSize:FS.xs,color:txM}}>c</span><input type="number" step="0.0001" value={vwsCustom.c} onChange={e=>setVwsCustom({...vwsCustom,c:e.target.value})} style={{...IN,width:"100%"}}/></div>)}
{vwsCustom.mode==="linear"&&(<><div style={{flex:"1 1 40%"}}><span style={{fontSize:FS.xs,color:txM}}>min (m)</span><input type="number" step="0.5" value={vwsCustom.min} onChange={e=>setVwsCustom({...vwsCustom,min:e.target.value})} style={{...IN,width:"100%"}}/></div>
<div style={{flex:"1 1 40%"}}><span style={{fontSize:FS.xs,color:txM}}>max (m)</span><input type="number" step="0.5" value={vwsCustom.max} onChange={e=>setVwsCustom({...vwsCustom,max:e.target.value})} style={{...IN,width:"100%"}}/></div></>)}
</div></div>)}
</div>
<div style={{marginTop:6,paddingTop:6,borderTop:`1px solid ${bd}`}}>
<div style={{fontSize:FS.sm,color:tx,marginBottom:6,fontWeight:600}}>{L?"Taç projeksiyonu":"Crown projection"}</div>
<select value={crownMode} onChange={e=>setCrownMode(e.target.value)} style={{...IN,width:"100%"}}><option value="bbox">{L?"Sınır kutusu (eski)":"Bounding box (legacy)"}</option><option value="convex">{L?"Dışbükey zarf":"Convex hull"}</option><option value="concave">{L?"İçbükey zarf":"Concave hull"}</option></select>
<div style={{fontSize:FS.xs,color:txM,marginTop:4,lineHeight:1.4,fontStyle:"italic"}}>{L?"Tüm CD/CPA değerleri (bbox + convex) CSV'de listelenir":"All CD/CPA values (bbox + convex) are listed in the CSV"}</div>
</div>
<button style={{...PB,width:"100%",marginTop:12}} onClick={hSeg}>{L?"Ağaçları bul":"Detect trees"}</button>
{segs&&<div style={{color:gn2,fontSize:FS.md,marginTop:4}}>{met?`${met.length} ${L?"ağaç ölçüldü":"trees measured"} (${segs.count} ${L?"segment":"segments"})`:`${segs.count} ${L?"segment":"segments"}`}</div>}
</Sc>)}

{tab==="metrics"&&(<Sc t={L?"Ağaç metrikleri":"Tree metrics"}>{!met?<div style={{fontSize:FS.md,color:txD}}>{L?"Önce Segment sekmesinde ağaçları bulun.":"Detect the trees in the Segment tab first."}</div>:(<>
{(()=>{const apId=met.find(m=>m.speciesId)?.speciesId,ap=SPECIES.find(s=>s.id===apId),oor=ap?met.filter(m=>!Number.isFinite(m.dbhModel)).length:0,dOor=met.filter(m=>m.dbh_oor).length,bOor=met.filter(m=>m.bm_oor).length;return(<>
<div style={{display:"flex",alignItems:"flex-start",gap:6,marginBottom:6,padding:"5px 7px",background:dk,borderRadius:6,borderLeft:`2px solid ${ap?gn2:og}`,fontSize:FS.sm,color:txM,lineHeight:1.5}}>
<div style={{flex:1,minWidth:0}}>{ap&&bInfo?(<>
<span style={{color:gn2,fontWeight:600}}>{spName(ap,L)}</span><br/>
{L?"Çap: ":"DBH: "}<span style={{color:tx}}>{bInfo.dbh||"–"}</span> · {L?"Biyokütle: ":"Biomass: "}<span style={{color:tx}}>{bInfo.model}</span>
{(dOor>0||bOor>0)&&<span style={{color:og}}>{L?` · veri aralığı dışında: ${[dOor?`çapta ${dOor}`:"",bOor?`biyokütlede ${bOor}`:""].filter(Boolean).join(", ")} ağaç`:` · outside the data range: ${[dOor?`DBH ${dOor}`:"",bOor?`biomass ${bOor}`:""].filter(Boolean).join(", ")} tree${dOor+bOor===1?"":"s"}`}</span>}
{dSpread&&dSpread.n>1&&<div style={{color:txD}} title={L?"Türe uyan tüm çap modelleriyle ağaçların ortalama çapı (model belirsizliği).":"Mean tree DBH from every DBH model that fits the species (model uncertainty)."}>{L?`Çap modelleri arası: ortalama DBH ${dSpread.min.toFixed(1)}–${dSpread.max.toFixed(1)} cm (${dSpread.n} model)`:`Across DBH models: mean DBH ${dSpread.min.toFixed(1)}–${dSpread.max.toFixed(1)} cm (${dSpread.n} models)`}</div>}
</>):<span style={{color:og}}>{L?"DBH₁ ve biyokütle için Tür sekmesinde tür ve modelleri seçip Uygula'ya basın.":"For DBH₁ and biomass, choose the species and models in the Sp tab and press Apply."}</span>}</div>
<button style={{...BT(false),padding:"2px 7px",fontSize:FS.sm,whiteSpace:"nowrap"}} onClick={()=>setTab("species")}>{ap?(L?"Değiştir →":"Change →"):(L?"Tür sekmesi →":"Sp tab →")}</button></div>
{sample&&<div style={{fontSize:FS.sm,color:txM,marginBottom:10,...NT}}>{L?<>Örnek veri: DBH₂ arazide ölçülmüş çaptır (<a href={`https://doi.org/${SAMPLE_DOI}`} target="_blank" rel="noopener noreferrer" style={{color:ac}}>FOR-instance</a>, CC BY 4.0). Bu meşcere için Tür sekmesinde Fin sarıçam modeli (Kalliovirta & Tokola 2005, KT-9.1.1, yalnız boydan) seçili gelir: örneğin ayarlarıyla arazi çaplarına en yakın model odur (14 ağaçta ortalama fark yaklaşık 2 cm). Önerilen Avrupa modeli (VAL) ve FORA'nın Türkiye modeli bu meşcerede DBH₁'i belirgin biçimde yüksek verir. Farkı İstatistik sekmesi gösterir.</>:<>Sample data: DBH₂ is the diameter measured in the field (<a href={`https://doi.org/${SAMPLE_DOI}`} target="_blank" rel="noopener noreferrer" style={{color:ac}}>FOR-instance</a>, CC BY 4.0). For this stand the Species tab preselects the Finnish Scots pine model (Kalliovirta & Tokola 2005, KT-9.1.1, from height only): with the sample's settings it is the closest to the field diameters (mean difference about 2 cm over 14 trees). The recommended European model (VAL) and FORA's Turkish model give a clearly higher DBH₁ in this stand. The Stats tab shows the difference.</>}</div>}
{oor>0&&<div style={{fontSize:FS.sm,color:og,marginBottom:6,...WN}}>{L?`${oor} ağaçta çap modeli sonuç vermedi (boy ya da taç modelin geçerli aralığı dışında); DBH₁ ve biyokütle hesaplanamadı (–).`:`${oor} trees got no result from the DBH model (height or crown outside its valid range); DBH₁ and biomass not computed (–).`}</div>}
{met.length>PG&&(()=>{const np=Math.ceil(met.length/PG),pg=Math.min(mPage,np-1),a=pg*PG+1,b=Math.min(met.length,(pg+1)*PG);return(<div style={{display:"flex",alignItems:"center",gap:4,fontSize:FS.sm,color:txM,marginBottom:4}}><button style={{...BT(false),padding:"3px 9px"}} disabled={pg===0} onClick={()=>setMPage(0)} title={L?"İlk sayfa":"First page"}>«</button><button style={{...BT(false),padding:"3px 9px"}} disabled={pg===0} onClick={()=>setMPage(pg-1)}>‹</button><span style={{flex:1,textAlign:"center"}}>{L?`${a}–${b} / ${met.length} ağaç`:`${a}–${b} of ${met.length} trees`}</span><button style={{...BT(false),padding:"3px 9px"}} disabled={pg>=np-1} onClick={()=>setMPage(pg+1)}>›</button><button style={{...BT(false),padding:"3px 9px"}} disabled={pg>=np-1} onClick={()=>setMPage(np-1)} title={L?"Son sayfa":"Last page"}>»</button></div>);})()}
</>);})()}
<div style={{overflowX:"auto"}}><button style={{...OB,marginBottom:8}} onClick={hCSV}>{L?"CSV indir":"Download CSV"}</button> <label style={{fontSize:FS.xs,color:txM,cursor:"pointer",marginRight:4}} title={L?"Türkçe bölge ayarlı Excel için: alanlar ; ile ayrılır, ondalık işareti virgül olur.":"For Excel with a decimal comma (Turkish, most European settings): fields separated by ;, decimal comma."}><input type="checkbox" checked={csvDec} onChange={e=>setCsvDec(e.target.checked)} style={{margin:"0 2px 0 0",verticalAlign:"middle"}}/>{L?"Türkçe Excel":"Decimal comma"}</label> <button style={{...OB,marginBottom:8}} onClick={hPDF} title={L?"Envanter raporu (İngilizce). Alan hesaplandıysa alan ve ağaç yoğunluğu, biyokütle hesaplandıysa karbon sayfası eklenir.":"Inventory report. Includes area and stem density if Area was calculated, and a carbon page if biomass was computed."}>{L?"PDF rapor":"PDF report"}</button>
{(()=>{const t=sel!=null?met.find(m=>m.id===sel):null;return(<div style={{fontSize:FS.sm,color:txM,marginBottom:6,minHeight:18}}>{t?<>{L?"Ağaç ":"Tree "}<b style={{color:CL[(t.id-1)%CL.length]}}>{t.id}</b>{L?" seçili; taç merkezi ":" selected; crown centre "}<span style={{fontFamily:MONO,color:tx}}>X {t.cx.toFixed(1)}, Y {t.cy.toFixed(1)}</span></>:(L?"Bir satıra ya da 2D haritada bir taca tıklayınca ağaç seçilir.":"Click a row, or a crown on the 2D map, to select a tree.")}</div>);})()}
<table style={{width:"100%",borderCollapse:"collapse",fontSize:FS.xs,fontFamily:MONO}}><thead>
<tr style={{fontFamily:FONT,color:txM}}><th/><th colSpan={3} style={{textAlign:"left",padding:"2px 4px",fontWeight:500,borderBottom:`1px solid ${bd}`}}>{L?"FORA'nın tahmini":"FORA's estimates"}</th><th colSpan={3} style={{textAlign:"left",padding:"2px 4px 2px 6px",fontWeight:500,borderBottom:`1px solid ${bd}`,borderLeft:`1px solid ${bd}`}}>{L?"Saha ölçümü (isteğe bağlı)":"Field measurements (optional)"}</th><th/></tr>
<tr>{[["#","",L?"Ağaç no":"Tree ID"],["H","m",L?"Otomatik boy (m)":"Auto height (m)"],["CD","m",L?"Otomatik taç çapı (m)":"Auto crown diameter (m)"],["DBH₁","cm",L?"Model DBH tahmini (cm), tür seçip Uygula'ya basınca dolar":"Modelled DBH (cm), fills after you pick a species and press Apply"],["DBH₂","cm",L?"Sahada ölçülen DBH (cm), elle girilir":"Field-measured DBH (cm), entered by hand"],["H₂","m",L?"Sahada ölçülen boy (m), elle girilir":"Field-measured height (m), entered by hand"],["CD₂","m",L?"Sahada ölçülen taç çapı (m), elle girilir":"Field-measured crown diameter (m), entered by hand"],["N","",L?"Ağaca ait nokta sayısı":"Points in the tree"]].map(([h,u,t])=><th key={h} title={t} style={{textAlign:"left",padding:"4px 3px",borderBottom:`1px solid ${bd}`,color:txD,fontWeight:500,cursor:"help",whiteSpace:"nowrap"}}>{h}{u&&<span style={{fontWeight:400}}> {u}</span>}</th>)}</tr></thead>
<tbody>{met.slice(Math.min(mPage,Math.max(0,Math.ceil(met.length/PG)-1))*PG,(Math.min(mPage,Math.max(0,Math.ceil(met.length/PG)-1))+1)*PG).map((m,i)=>(<tr key={m.id} id={"fa-tree-"+m.id} style={{background:sel===m.id?T.amber+"2e":i%2===0?"transparent":bd+"22",cursor:"pointer"}} onClick={()=>{setSel(sel===m.id?null:m.id);setCMode("segment");}}>
<td style={{padding:"3px",color:CL[(m.id-1)%CL.length],fontWeight:700,boxShadow:sel===m.id?`inset 3px 0 0 ${T.amber}`:"none"}}>{m.id}</td><td style={{padding:"3px"}}>{m.h.toFixed(1)}</td><td style={{padding:"3px"}}>{m.cd.toFixed(1)}</td>
<td style={{padding:"3px",color:gn2}} title={m.speciesId&&!Number.isFinite(m.dbhModel)?(L?"Model aralığı dışında":"Outside model range"):undefined}>{Number.isFinite(m.dbhModel)?m.dbhModel.toFixed(1):"–"}</td>
<td style={{padding:"2px 1px"}}><input value={m.dbhManual} onChange={e=>uMet(m.id,"dbhManual",e.target.value)} style={{...IN,width:54,padding:"2px 5px"}}/></td>
<td style={{padding:"2px 1px"}}><input value={m.hManual} onChange={e=>uMet(m.id,"hManual",e.target.value)} style={{...IN,width:54,padding:"2px 5px"}}/></td>
<td style={{padding:"2px 1px"}}><input value={m.cdManual} onChange={e=>uMet(m.id,"cdManual",e.target.value)} style={{...IN,width:54,padding:"2px 5px"}}/></td>
<td style={{padding:"3px"}}>{m.cnt}</td></tr>))}</tbody></table></div></>)}</Sc>)}

{tab==="area"&&(<Sc t={L?"Alan bazlı metrikler":"Area-based metrics"}>
<div style={{fontSize:FS.xs,color:txM,marginBottom:10,...NT}}>{L?"Persentil ve yoğunluk metrikleri doğrudan noktalardan gelir, ağaçlardan bağımsızdır. ITC bölümü (ağaç sayısı, N/ha) için önce Segment'i çalıştırın. Segment yeniden çalışınca buradaki sonuçlar silinir; tekrar Hesapla'ya basın.":"Percentile and density metrics come straight from the points, independent of trees. The ITC part (tree count, N/ha) needs Segment first. Re-running Segment clears these results; press Calculate again."}</div>
<button style={{...PB,width:"100%",marginBottom:8}} onClick={hArea}>{L?"Hesapla":"Calculate"}</button>
{areaMet&&<><button style={{...OB,width:"100%",marginBottom:6}} onClick={hAreaCSV}>{L?"Alan CSV indir":"Download area CSV"}</button><label style={{fontSize:FS.xs,color:txM,cursor:"pointer",display:"block",marginBottom:8}}><input type="checkbox" checked={csvDec} onChange={e=>setCsvDec(e.target.checked)} style={{margin:"0 3px 0 0",verticalAlign:"middle"}}/>{L?"Türkçe Excel (; ve ondalık virgül)":"Decimal comma (fields separated by ;)"}</label></>}
{areaErr&&<div style={{fontSize:FS.sm,color:og,marginBottom:6,...WN}}>⚠ {areaErr}</div>}
{!areaMet&&!areaErr&&<div style={{fontSize:FS.md,color:txD}}>{L?"Hesapla butonuna tıklayın":"Click Calculate"}</div>}
{areaMet&&(<div style={{fontSize:FS.sm,color:txM,lineHeight:2}}>
<div style={{fontSize:FS.sm,fontWeight:600,color:ac,marginBottom:4}}>{L?"Persentiller":"Percentiles"}</div>
{[["H5",areaMet.h5],["H10",areaMet.h10],["H25",areaMet.h25],["H50",areaMet.h50],["H75",areaMet.h75],["H90",areaMet.h90],["H95",areaMet.h95],["H99",areaMet.h99]].map(([k,v])=><div key={k} style={{display:"flex",justifyContent:"space-between"}}><span>{k}</span><span style={{color:tx}}>{v.toFixed(2)} m</span></div>)}
<div style={{fontSize:FS.sm,fontWeight:600,color:ac,marginTop:8,marginBottom:4}}>{L?"İstatistik":"Statistics"}</div>
{[["Mean",areaMet.h_mean,"m"],["Max",areaMet.h_max,"m"],["SD",areaMet.h_sd,"m"],["CV",areaMet.cv_h,"%"],["Skew",areaMet.skewness,""],["Kurt",areaMet.kurtosis,""],["IQR",areaMet.iqr,"m"]].map(([k,v,u])=><div key={k} style={{display:"flex",justifyContent:"space-between"}}><span>{k}</span><span style={{color:tx}}>{v.toFixed(2)} {u}</span></div>)}
<div style={{fontSize:FS.sm,fontWeight:600,color:ac,marginTop:8,marginBottom:4}}>{L?"Yoğunluk":"Density"}</div>
{[["D1",areaMet.d1],["D3",areaMet.d3],["D5",areaMet.d5],["D7",areaMet.d7],["D9",areaMet.d9],["CC₁.₃",areaMet.cc13]].map(([k,v])=><div key={k} style={{display:"flex",justifyContent:"space-between"}}><span>{k}</span><span style={{color:tx}}>{(v*100).toFixed(1)}%</span></div>)}
<div style={{fontSize:FS.sm,fontWeight:600,color:ac,marginTop:8,marginBottom:4}}>ITC</div>
{areaMet.itc_n===0?<div style={{fontSize:FS.sm,color:txD}}>{L?"Segmentasyon yapılmadı":"No segmentation yet"}</div>:[[L?"Ağaç":"Trees",areaMet.itc_n],["Max",areaMet.itc_max.toFixed(1)+" m"],["Min",areaMet.itc_min.toFixed(1)+" m"],["Mean",areaMet.itc_mean.toFixed(1)+" m"],["N/ha",areaMet.density.toFixed(0)]].map(([k,v])=><div key={k} style={{display:"flex",justifyContent:"space-between"}}><span>{k}</span><span style={{color:tx}}>{v}</span></div>)}
</div>)}</Sc>)}

{tab==="stats"&&(<Sc t={L?"İstatistik":"Statistics"}>{!met?<div style={{fontSize:FS.md,color:txD}}>{L?"Önce Segment sekmesinde ağaçları bulun.":"Detect the trees in the Segment tab first."}</div>:(()=>{
const wH=met.filter(m=>m.hManual!==""&&!isNaN(+m.hManual)),wC=met.filter(m=>m.cdManual!==""&&!isNaN(+m.cdManual)),wDm=met.filter(m=>m.dbhManual!==""&&!isNaN(+m.dbhManual)),wD=wDm.filter(m=>m.dbhModel);
const SB=({l,s,n,why})=>!s?<div style={{fontSize:FS.sm,color:txD,marginBottom:6}}>{l}: {why||(L?`en az 3 saha ölçümü gerekli (şu an ${n})`:`at least 3 field measurements needed (${n} so far)`)}</div>:(
<div style={{marginBottom:10,padding:"8px 10px",background:dk,borderRadius:8}}><div style={{fontSize:FS.sm,fontWeight:600,color:ac,marginBottom:4}}>{l} (n={s.n})</div>
<div style={{fontSize:FS.sm,color:txM,lineHeight:1.8}}>{[["RMSE",s.rmse],["Bias",s.bias],["R²",s.r2],["t",s.t],["p",s.p]].map(([k,v])=>
<div key={k} style={{display:"flex",justifyContent:"space-between"}}><span>{k}</span><span style={{color:k==="p"?(v==="<0.001"?T.error:+v<.05?og:gn2):tx}}>{v}</span></div>)}</div></div>);
return(<><div style={{fontSize:FS.sm,color:txD,marginBottom:8}}>{L?"Metrik tablosuna girdiğin saha ölçümleri FORA'nın tahminleriyle burada karşılaştırılır; her biri için en az 3 değer gerekir.":"The field measurements typed into the Metrics table are compared with FORA's estimates here; each needs at least 3 values."}</div>
<SB l="H" n={wH.length} s={cSt(wH.map(m=>({a:+m.hManual,b:m.h})))}/><SB l="CD" n={wC.length} s={cSt(wC.map(m=>({a:+m.cdManual,b:m.cd})))}/><SB l="DBH" n={wD.length} why={wDm.length>=3&&wD.length<3?(met.some(m=>m.dbhModel)?(L?`${wDm.length} saha ölçümü var ama bu ağaçlardan yalnız ${wD.length} tanesinde DBH₁ var (tür modelinin aralığı dışındaki ağaçlara DBH₁ hesaplanmaz); en az 3 gerekli`:`${wDm.length} field measurements, but only ${wD.length} of those trees have a DBH₁ (trees outside the species model's range get none); at least 3 are needed`):(L?`${wDm.length} saha ölçümü var ama DBH₁ boş; önce Tür sekmesinde bir tür uygulayın`:`${wDm.length} field measurements are there but DBH₁ is empty; apply a species in the Species tab first`)):null} s={cSt(wD.map(m=>({a:+m.dbhManual,b:m.dbhModel})))}/></>);})()}</Sc>)}

{tab==="species"&&(<><Sc t={L?"Tür ve modeller":"Species and models"}>
<div style={{fontSize:FS.xs,color:txM,marginBottom:10,...NT}}>{L?"Türü ve modelleri seçip Uygula'ya bastığında FORA, seçilen çap modeliyle her ağacın göğüs çapını (DBH₁) boyundan ya da boy ve taç çapından tahmin eder, biyokütle modeliyle ağaç biyokütlesini hesaplar ve ikisini de Metrik tablosuna yazar. Karbon biyokütleden hesaplanır.":"When you choose the species and models and press Apply, FORA estimates each tree's diameter at breast height (DBH₁) from its height, or from height and crown diameter, with the chosen DBH model, computes its biomass with the chosen biomass model and writes both to the Metrics table. Carbon is computed from the biomass."}</div>
<select style={{...IN,width:"100%",marginBottom:6}} value={sp} onChange={e=>{setSp(e.target.value);setDCode("");setBCode("");}}>{SPECIES.map(s=><option key={s.id} value={s.id}>{spName(s,L)}</option>)}</select>
{(()=>{const lng=L?"tr":"en",dch=dbhChoice(sp,dCode||null),ch=biomassChoice(sp,DEFAULT_SCOPE,bCode||null);if(!dch||!ch)return null;
const recD=dbhChoice(sp).model.code,recB=biomassChoice(sp).model.code,dm=dch.model,m=ch.model;
const IV={d:"DBH",h:L?"boy":"height",cd:L?"taç":"crown"};
const CROWN_TXT={mean:L?"ortalama taç çapı (sınır kutusu)":"mean crown diameter (bounding box)",max:L?"en büyük taç çapı":"maximum crown diameter",eq:L?"taç alanına eşit dairenin çapı":"diameter of a circle with the crown area",area:L?"taç alanı":"crown area",fora:L?"Araç sekmesinde seçilen taç çapı":"crown diameter set in the Tools tab"};
const short=x=>{const a=x.source.split(/,| vd\.| &/)[0],y=(x.source.match(/\b(19|20)\d\d\b/)||[""])[0];return `${x.code} — ${a}${y&&!a.includes(y)?" "+y:""}`;};
const groups=(list,rec)=>["eu","tr","world"].map(sc=>{const xs=list(sc);return xs.length?<optgroup key={sc} label={SCOPE_LABEL[sc][lng]}>{xs.map(x=><option key={x.code} value={x.code}>{short(x)}{x.code===rec?(L?" (önerilen)":" (recommended)"):""}</option>)}</optgroup>:null;});
const st=x=><span style={{color:/dikkat|İkincil|Site|Web/.test(x.status)?og:gn2}}>{L?x.status:(STATUS_EN[x.status]||x.status)}</span>;
const rngTxt=(r,u)=>r?`${r[0]}–${r[1]} ${u}`:(L?"yayımlanmamış":"not reported");
const box={fontSize:FS.xs,color:txM,padding:"4px 6px",background:dk,borderRadius:6,lineHeight:1.5,marginBottom:8};
const lbl={fontSize:FS.sm,color:tx,fontWeight:600,marginBottom:3};
const VARS=isDbh=>[["d",L?"DBH (cm)":"DBH (cm)"],["h",L?"boy (m)":"height (m)"],["CDmax",L?"en büyük taç çapı (m)":"maximum crown diameter (m)"],["CDe",L?"taç alanına eşit dairenin çapı (m)":"diameter of a circle with the crown area (m)"],["CA",L?"taç alanı (m²)":"crown area (m²)"],["CD",isDbh?(L?"taç çapı (m)":"crown diameter (m)"):(L?"ortalama taç çapı (m)":"mean crown diameter (m)")],["Hdom",L?"üst boy (m)":"top height (m)"]];
const legend=(f,isDbh)=>{const used=VARS(isDbh).filter(([v])=>new RegExp(`(^|[^A-Za-z])${v}([^A-Za-z]|$)`).test(f)).map(([v,t])=>`${v}: ${t}`);
const res=f.startsWith("h = ")?(L?"h'den d sayısal olarak çözülür":"solved numerically for d"):isDbh?(L?"sonuç: DBH (cm)":"result: DBH (cm)"):(L?"sonuç: kuru kütle (kg)":"result: dry mass (kg)");
return [...used,res,...(/\?/.test(f)?[L?"[a ? b : c]: a doğruysa b, değilse c":"[a ? b : c]: b if a holds, otherwise c"]:[])].join(" · ");};
const det=(x,extra,isDbh)=>(<details style={{marginTop:2}}><summary style={{cursor:"pointer",color:txD}}>{L?"Ayrıntı":"Details"}</summary>
<div>{x.formula&&<><div style={{fontFamily:MONO,fontSize:FS.sm,color:tx,background:ac+"14",padding:"3px 5px",borderRadius:6,margin:"2px 0",wordBreak:"break-word"}}>{x.formula}</div><div style={{color:txD,marginBottom:3}}>{legend(x.formula,isDbh)}</div></>}
🌲 {L?x.source:x.source.replace(/ vd\./g," et al.")}{x.doi?<> · {x.doi}</>:null}<br/>{L?`${x.species} · ${x.region}`:x.region}<br/>{L&&x.eq?<span style={{color:txD}}>{"Makalede: "}{x.eq}<br/></span>:null}{L&&x.note?<span style={{color:txD}}>{x.note}<br/></span>:null}{extra}</div></details>);
const applied=bInfo&&bInfo.species===sp&&(bInfo.dbhCode||"")===dCode&&(bInfo.bCode||"")===bCode&&(!dm.stand||(bInfo.stand&&bInfo.stand.hdom===standV.hdom&&bInfo.stand.ddom===standV.ddom));
return(<>
<div style={lbl}>{L?"Çap (DBH) modeli":"DBH model"}</div>
<select style={{...IN,width:"100%",marginBottom:3}} value={dm.code} onChange={e=>setDCode(e.target.value)}>{groups(sc=>dbhModelsFor(sp,sc),recD)}</select>
<div style={{...box,borderLeft:`2px solid ${ac}`}}>
{L?"Girdiler: ":"Inputs: "}{dm.inputs.map(k=>IV[k]).join(" + ")}{dm.crown?` (${CROWN_TXT[dm.crown]})`:""} · {st(dm)}
{dm.d?<> · DBH {rngTxt(dm.d,"cm")}</>:null}{dm.h&&dm.inputs.includes("h")?<> · {IV.h} {rngTxt(dm.h,"m")}</>:null}{dm.c&&dm.inputs.includes("cd")?<> · {IV.cd} {rngTxt(dm.c,dm.crown==="area"?"m²":"m")}</>:null}
{dch.fallback&&<div style={{color:og}}>{L?"Avrupa–Akdeniz'de bu tür için çap modeli yok; Dünya modeli öneriliyor.":"No Europe–Mediterranean DBH model for this species; a world model is recommended."}</div>}
{/^BETA/.test(dm.note||"")&&<div style={{color:og,fontWeight:600}}>⚠ {L?dm.note:(dm.noteEN||"BETA: approximate; not validated for Turkish stands.")}</div>}
{det(dm,null,true)}</div>
{dm.stand&&<div style={{...box,borderLeft:`2px solid ${og}`}}>
<div style={{color:tx,fontWeight:600,marginBottom:3}}>{L?"Meşcere değerleri":"Stand values"}</div>
<div>{L?"Bu model meşcerenin üst boyunu ve üst çapını ister: hektardaki en uzun 100 ağacın ortalama boyu ve çapı (Ercanlı 2015).":"This model needs the stand's dominant height and diameter: the mean height and diameter of the 100 tallest trees per ha (Ercanlı 2015)."}</div>
<div style={{display:"flex",gap:10,flexWrap:"wrap",margin:"5px 0 3px"}}>
<label style={{display:"flex",alignItems:"center",gap:4}}>{L?"Üst boy (m)":"Dominant height (m)"}<input type="number" step="0.1" min="0" style={{...IN,width:70}} value={stand.hdom} placeholder={hdomAuto?hdomAuto.value.toFixed(1):""} onChange={e=>setStand(v=>({...v,hdom:e.target.value}))}/></label>
<label style={{display:"flex",alignItems:"center",gap:4}}>{L?"Üst çap (cm)":"Dominant diameter (cm)"}<input type="number" step="0.1" min="0" style={{...IN,width:70}} value={stand.ddom} onChange={e=>setStand(v=>({...v,ddom:e.target.value}))}/></label></div>
{!(hdIn>1.3)&&hdomAuto&&<div>{L?`Üst boy boş: tespit edilen ağaçlardan ${hdomAuto.value.toFixed(1)} m (en uzun ${hdomAuto.n} ağaç, alan ${hdomAuto.areaHa.toFixed(2)} ha${hdomAuto.src==="bbox"?", sınır kutusu":""}).`:`Dominant height left empty: ${hdomAuto.value.toFixed(1)} m from the detected trees (the ${hdomAuto.n} tallest, area ${hdomAuto.areaHa.toFixed(2)} ha${hdomAuto.src==="bbox"?", bounding box":""}).`}</div>}
{!(ddIn>0)&&<div style={{color:og}}>{L?"Üst çapı gir: üst boydaki ağaçların, yani hektardaki en uzun 100 ağacın sahada ölçülen ortalama çapı (en kalın ağaçların değil). Girilmezse bu model çap vermez.":"Enter the dominant diameter: the field-measured mean DBH of the trees behind the dominant height, the 100 tallest per ha (not the thickest). Without it this model gives no DBH."}</div>}
</div>}
<div style={lbl}>{L?"Biyokütle modeli":"Biomass model"}</div>
<select style={{...IN,width:"100%",marginBottom:3}} value={m.code} onChange={e=>setBCode(e.target.value)}>{groups(sc=>modelsFor(sp,sc),recB)}</select>
<div style={{...box,borderLeft:`2px solid ${gn2}`}}>
{L?"Girdiler: ":"Inputs: "}{m.inputs.map(k=>IV[k]).join(" + ")} · {st(m)} · DBH {rngTxt(m.d,"cm")}{m.h&&m.inputs.includes("h")?<> · {IV.h} {rngTxt(m.h,"m")}</>:null}{m.cf?` · ${L?"log düzeltmesi":"log correction"} ×${m.cf}`:""}<br/>
{L?"Kök: ":"Roots: "}{ch.root?`${ch.root.code} — ${ch.root.source.split(/,| vd\.| &/)[0]}`:(L?"kök modeli yok; IPCC kök/gövde oranı":"no root model; IPCC root-to-shoot ratio")}
{det(m,null,false)}</div>
{met&&bInfo&&!applied&&<div style={{fontSize:FS.sm,color:og,marginBottom:4}}>{L?"Seçim değişti; uygulamak için Uygula'ya basın.":"Selection changed; press Apply to use it."}</div>}
<button style={{...PB,width:"100%"}} onClick={hSp} disabled={!met}>{L?"Uygula":"Apply"}</button>
{met&&bInfo&&applied&&(()=>{const ds=met.filter(x=>Number.isFinite(x.dbhModel)),nB=met.filter(x=>x.bm_total>0).length,mean=ds.length?ds.reduce((a,x)=>a+x.dbhModel,0)/ds.length:null;
return(<div style={{marginTop:6,padding:"6px 8px",background:gn2+"14",border:`1px solid ${gn2}55`,borderRadius:6,fontSize:FS.sm,color:txM,lineHeight:1.5}}>
<div style={{color:gn2,fontWeight:600}}>✓ {L?"Uygulandı":"Applied"}</div>
<div>{L?`DBH₁ hesaplandı: ${ds.length} / ${met.length} ağaç`:`DBH₁ computed: ${ds.length} / ${met.length} trees`}{mean!=null?(L?`, ortalama ${mean.toFixed(1)} cm`:`, mean ${mean.toFixed(1)} cm`):""}</div>
<div>{L?`Biyokütle: ${nB} ağaç (karbon aşağıda)`:`Biomass: ${nB} trees (carbon below)`}</div>
<button style={{...BT(false),marginTop:4,padding:"2px 8px",fontSize:FS.sm}} onClick={()=>setTab("metrics")}>{L?"Ağaç tablosunda gör →":"See the tree table →"}</button>
</div>);})()}
</>);})()}
{!met&&<div style={{fontSize:FS.sm,color:txD,marginTop:4}}>{L?"Önce Segment sekmesinde ağaçları bulun; Uygula ondan sonra açılır.":"Detect the trees in the Segment tab first; Apply is enabled after that."}</div>}</Sc>
{carb&&<Sc t={L?"Karbon tahmini (IPCC)":"Carbon estimate (IPCC)"}><div style={{fontSize:FS.sm,color:txM,lineHeight:1.8}}>
{[[L?"Biyokütlesi olan ağaç":"Trees with biomass",`${carb.treesWithBiomass} / ${met.length}`],[L?"Yer üstü biyokütle":"Above-ground biomass",`${carb.agb_t.toFixed(2)} t`],[L?"Yer altı biyokütle":"Below-ground biomass",`${carb.bgb_t.toFixed(2)} t`],[L?"Karbon stoku":"Carbon stock",`${carb.carbon_tC.toFixed(2)} t C`],[L?"CO₂ eşdeğeri":"CO₂ equivalent",`${carb.co2eq_tCO2.toFixed(2)} t CO₂e`],
...(carb.carbonPerHa_tC!=null?[[L?"Yer üstü biyokütle / ha":"Above-ground biomass / ha",`${(carb.agb_t/(areaMet.area/10000)).toFixed(1)} t/ha`],[L?"Karbon / ha":"Carbon / ha",`${carb.carbonPerHa_tC.toFixed(2)} t C/ha`],[L?"CO₂e / ha":"CO₂e / ha",`${carb.co2PerHa_tCO2.toFixed(2)} t CO₂e/ha`]]:[])].map(([k,v])=>
<div key={k} style={{display:"flex",justifyContent:"space-between"}}><span>{k}</span><span style={{color:tx}}>{v}</span></div>)}</div>
{carb.carbonPerHa_tC==null&&<div style={{fontSize:FS.xs,color:txD,marginTop:2}}>{L?"Hektar başına değerler için Alan sekmesinde Hesapla'ya basın.":"For per-hectare values, press Calculate in the Area tab."}</div>}
{carb.treesWithBiomass<met.length&&<div style={{fontSize:FS.sm,color:og,marginTop:6,...WN}}>{L?`${met.length-carb.treesWithBiomass} ağacın biyokütlesi yok (modelin boy aralığı dışında). Bu ağaçlar toplamlara dahil değil; gerçek stok daha yüksek olabilir.`:`${met.length-carb.treesWithBiomass} trees have no biomass (outside the model's height range). They are not in the totals, so the true stock may be higher.`}</div>}
<div style={{display:"flex",flexWrap:"wrap",gap:8,alignItems:"center",fontSize:FS.sm,color:txM,marginTop:8}}>
<label title={L?"Kök/gövde oranı (yer altı / yer üstü biyokütle). Boş bırakılırsa otomatik: kök modeli olan türde kök modeli, diğerlerinde IPCC 2006 Tablo 4.4. Değer yazarsanız tüm ağaçlara o oran uygulanır.":"Root-to-shoot ratio (below- / above-ground biomass). Empty = automatic: the root model where the species has one, otherwise IPCC 2006 Table 4.4. A typed value is applied to every tree."} style={{display:"flex",alignItems:"center",gap:3}}>{L?"Kök/gövde R":"Root:shoot R"}<input type="number" step="0.01" min="0" max="2" value={cOpt.r} placeholder={String(rAuto.value)} onChange={e=>setCOpt({...cOpt,r:e.target.value})} style={{...IN,width:60,padding:"3px 5px"}}/></label>
<label title={L?"Kuru biyokütlenin karbon oranı. Boş bırakılırsa otomatik: IPCC 2006 Tablo 4.3 (iğne yapraklı 0.51, geniş yapraklı 0.48).":"Carbon fraction of dry biomass. Empty = automatic: IPCC 2006 Table 4.3 (conifers 0.51, broadleaves 0.48)."} style={{display:"flex",alignItems:"center",gap:3}}>{L?"Karbon oranı CF":"Carbon fraction CF"}<input type="number" step="0.01" min="0" max="1" value={cOpt.cf} placeholder={String(cfAuto.value)} onChange={e=>setCOpt({...cOpt,cf:e.target.value})} style={{...IN,width:60,padding:"3px 5px"}}/></label>
{(cOpt.r!==""||cOpt.cf!=="")&&<button style={{...BT(false),fontSize:FS.xs,padding:"3px 8px"}} onClick={()=>setCOpt({cf:"",r:""})}>{L?"Otomatiğe dön":"Automatic"}</button>}</div>
{(!cfOk||!rOk)&&<div style={{fontSize:FS.xs,color:og,marginTop:2}}>{L?"Geçersiz değer; otomatik değer kullanılıyor.":"Invalid value; using the automatic value."}</div>}
<div style={{fontSize:FS.xs,color:txM,marginTop:6,lineHeight:1.6}}>
<div>{L?"Yer altı: ":"Below-ground: "}{useRootModel&&bInfo?.root?(L?`kök modeli ${bInfo.root} (${carb.treesWithRootModel} ağaç)${carb.treesWithRootModel<carb.treesWithBiomass?`, diğerleri R = ${rV}`:""}`:`root model ${bInfo.root} (${carb.treesWithRootModel} trees)${carb.treesWithRootModel<carb.treesWithBiomass?`, others R = ${rV}`:""}`):`R = ${rV} (${rUser?(L?"sizin değeriniz":"your value"):(L?rAuto.labelTR:rAuto.label)})`}</div>
<div>{L?"Karbon oranı: ":"Carbon fraction: "}{cfV} ({cfUser?(L?"sizin değeriniz":"your value"):(L?cfAuto.labelTR:cfAuto.label)})</div>
{bSpread&&bSpread.n>1&&<div title={bSpread.rows.map(r=>`${r.code}: ${r.agb_t.toFixed(2)} t (${r.trees})`).join("\n")}>{L?`Model aralığı (yer üstü): ${bSpread.min_t.toFixed(2)}–${bSpread.max_t.toFixed(2)} t, bu türe uyan ${bSpread.n} model`:`Model spread (above-ground): ${bSpread.min_t.toFixed(2)}–${bSpread.max_t.toFixed(2)} t across ${bSpread.n} models for this species`}</div>}
{cSpread&&cSpread.n>1&&<div title={cSpread.rows.map(r=>`${r.code}${r.root?" + "+r.root:""}: ${r.carbon_tC.toFixed(2)} t C (${r.trees})`).join("\n")}>{L?`Model aralığı (karbon): ${cSpread.min_tC.toFixed(2)}–${cSpread.max_tC.toFixed(2)} t C, ${(cSpread.min_tC*44/12).toFixed(2)}–${(cSpread.max_tC*44/12).toFixed(2)} t CO₂e`:`Model spread (carbon): ${cSpread.min_tC.toFixed(2)}–${cSpread.max_tC.toFixed(2)} t C, ${(cSpread.min_tC*44/12).toFixed(2)}–${(cSpread.max_tC*44/12).toFixed(2)} t CO₂e`}</div>}
</div>
<div style={{fontSize:FS.xs,color:txM,marginTop:10,...NT}}>{L?"Yöntem: yer altı = kök modeli ya da yer üstü × R; karbon = (yer üstü + yer altı) × CF; CO₂e = karbon × 44/12. Yer üstü biyokütle seçilen modelden (Tür sekmesi). Otomatik katsayılar: IPCC 2006, Cilt 4, Tablo 4.3–4.4 (ılıman ormanlar); R meşcerenin hektar başına yer üstü biyokütlesine göre değişir, alan hesaplanmadıysa orta sınıf kullanılır.":"Method: below-ground = root model or above-ground × R; carbon = (above + below) × CF; CO₂e = carbon × 44/12. Above-ground biomass from the chosen model (Species tab). Automatic coefficients: IPCC 2006, Vol. 4, Tables 4.3–4.4 (temperate forests); R depends on the stand's above-ground biomass per hectare, and the middle class is used until the area is calculated."}</div>
<div style={{fontSize:FS.xs,color:og,marginTop:6,fontWeight:600}}>{L?"Tahmini değerlerdir (IPCC yöntemi); saha ölçümüyle doğrulanmamıştır.":"Estimated values (IPCC methodology); not validated with field measurements."}</div>
</Sc>}</>)}

{tab==="transect"&&(<Sc t={L?"Kesit":"Transect"}>
<button style={{...PB,width:"100%",marginBottom:6}} onClick={()=>{setTMode(true);setTP1(null);setTP2(null);setTData(null);}}>{L?"Kesit çiz":"Draw transect"}</button>
{tP1&&!tP2&&<div style={{fontSize:FS.sm,color:og}}>{L?"İlk nokta kondu; ikinciyi tıklayın.":"First point set; click the second."}</div>}
{tData&&<div style={{fontSize:FS.sm,color:gn2}}>✓ {L?`Kesitte ${tData.length.toLocaleString("tr-TR")} nokta var.`:`${tData.length.toLocaleString("en-US")} points in the transect.`}</div>}
<button style={{...OB,width:"100%",marginTop:6}} onClick={()=>{setTP1(null);setTP2(null);setTData(null);}}>{L?"Kesiti sil":"Clear transect"}</button>
<div style={{fontSize:FS.xs,color:txM,marginTop:10,...NT}}>{L?"Kesit çiz'e basın, sonra 2D görünümde çizginin iki ucunu tıklayın. Dikey kanopi profili görünümün altında çizilir; 1,3 m çizgisi de gösterilir.":"Press Draw transect, then click the two ends of the line in the 2D view. The vertical canopy profile is drawn below the view, with the 1.3 m line."}</div></Sc>)}
</div></div></div></div>);}
function Sc({t,children}){return(<div className="fa-sc"><div style={{fontSize:FS.lg,fontWeight:600,color:"var(--fa-text)",marginBottom:10}}>{t}</div>{children}</div>);}
function Rw({l,children}){return(<div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}><span style={{fontSize:FS.sm,color:"var(--fa-muted)",minWidth:128}}>{l}</span>{children}</div>);}
