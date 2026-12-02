import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { surface, environment } from '../src/lib/sculpture.mjs';

const size = 760, scale = 2, width = size * scale;
const raster = new Uint8Array(width * width * 4);
const depth = new Float32Array(width * width).fill(-Infinity);
const project = (u,v) => {
  const {p,n}=surface(u,v);
  const light=environment(...n);
  return [(p[0]/4.5+.5)*width,(.5-p[1]/4.5)*width,p[2],light];
};
function triangle(a,b,c) {
  const denom=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if(Math.abs(denom)<.001)return;
  const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))), x1=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0])));
  const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))), y1=Math.min(width-1,Math.ceil(Math.max(a[1],b[1],c[1])));
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
    const l=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/denom;
    const m=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/denom, k=1-l-m;
    if(Math.min(l,m,k)<0)continue;
    const index=y*width+x, z=l*a[2]+m*b[2]+k*c[2];
    if(z<depth[index])continue;
    depth[index]=z;
    const shade=Math.round(255*(l*a[3]+m*b[3]+k*c[3]));
    raster.set([shade*.98,shade*.99,shade,255],index*4);
  }
}
for(let i=0;i<96;i++) for(let j=0;j<64;j++){
  const u=i*2*Math.PI/96, u2=(i+.84)*2*Math.PI/96,v=j*2*Math.PI/64,v2=(j+1)*2*Math.PI/64;
  const a=project(u,v),b=project(u2,v),c=project(u2,v2),d=project(u,v2);
  triangle(a,b,c);triangle(a,c,d);
}
const scan=Buffer.alloc(size*(size*4+1));
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const sums=[0,0,0,0];
  for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){
    const i=((y*scale+dy)*width+x*scale+dx)*4;
    for(let k=0;k<4;k++) sums[k]+=raster[i+k];
  }
  const idx=y*(size*4+1)+1+x*4, coverage=sums[3]/255;
  if(coverage)for(let k=0;k<3;k++)scan[idx+k]=sums[k]/coverage;
  scan[idx+3]=sums[3]/(scale*scale);
}
function chunk(type,data){
  const buf=Buffer.alloc(12+data.length);buf.writeUInt32BE(data.length);buf.write(type,4);data.copy(buf,8);
  let crc=0xffffffff; for(const byte of buf.subarray(4,-4)){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  buf.writeUInt32BE((crc^0xffffffff)>>>0,buf.length-4);return buf;
}
const hdr=Buffer.alloc(13); hdr.writeUInt32BE(size);hdr.writeUInt32BE(size,4);hdr[8]=8;hdr[9]=6;
const dir=new URL('../public/assets/',import.meta.url);mkdirSync(dir,{recursive:true});
writeFileSync(new URL('fold-study.png',dir),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]));

