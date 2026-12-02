import { useEffect, useRef } from 'react';
import { surface, environment } from '../../lib/sculpture.mjs';

export default function Sculpture() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const media = matchMedia('(min-width: 760px) and (prefers-reduced-motion: no-preference)');
    let disposed = false;
    let cleanup: (() => void) | undefined;
    let generation = 0;
    async function start() {
      const run = ++generation;
      cleanup?.();
      cleanup = undefined;
      if (!node || !media.matches || (navigator as Navigator & {connection?: {saveData?: boolean}}).connection?.saveData) return;
      const THREE = await import('three');
      if (disposed || run !== generation || !node || !media.matches) return;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'}); }
      catch { return; }
      const positions:number[]=[], colors:number[]=[], indices:number[]=[];
      const ribs=96, slices=32;
      for(let i=0;i<ribs;i++){
        const first = positions.length/3;
        for(const side of [0,.84]) for(let j=0;j<=slices;j++){
          const {p,n}=surface((i+side)*Math.PI*2/ribs,j*2*Math.PI/slices);
          const light=environment(n[0],n[1],n[2]);
          positions.push(...p);
          const color=new THREE.Color().setRGB(light*.98,light*.99,light,THREE.SRGBColorSpace);
          colors.push(color.r,color.g,color.b);
        }
        for(let j=0;j<slices;j++){
          const a=first+j,b=a+slices+1;
          indices.push(a,b,b+1,a,b+1,a+1);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);
      const material = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
      const mesh = new THREE.Mesh(geometry,material);
      const scene=new THREE.Scene(); scene.add(mesh);
      const camera=new THREE.OrthographicCamera(-2.25,2.25,2.25,-2.25,.1,20);
      camera.position.z=6;
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
      renderer.setSize(node.clientWidth,node.clientHeight,false);
      const canvas=renderer.domElement;
      canvas.setAttribute('aria-hidden','true');
      node.appendChild(canvas);
      let px=0,py=0,frame=0;
      const draw=()=>{frame=0; mesh.rotation.set(py*.13,px*.24,Math.min(scrollY/1200,.48)); renderer.render(scene,camera);};
      const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};
      const pointer=(e:PointerEvent)=>{px=e.clientX/innerWidth*2-1;py=e.clientY/innerHeight*2-1;schedule();};
      const observer=new ResizeObserver(()=>{renderer.setSize(node.clientWidth,node.clientHeight,false);schedule();});
      observer.observe(node);
      window.addEventListener('pointermove',pointer,{passive:true});
      window.addEventListener('scroll',schedule,{passive:true});
      const lost=()=>{node.classList.remove('ready');canvas.hidden=true;};
      canvas.addEventListener('webglcontextlost',lost);
      draw(); node.classList.add('ready');
      cleanup=()=>{cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('pointermove',pointer);window.removeEventListener('scroll',schedule);canvas.removeEventListener('webglcontextlost',lost);canvas.remove();node.classList.remove('ready');geometry.dispose();material.dispose();renderer.dispose();};
    }
    const refresh=()=>{void start().catch(()=>{});};
    refresh(); media.addEventListener('change',refresh);
    return ()=>{disposed=true;media.removeEventListener('change',refresh);cleanup?.();};
  },[]);
  return <div className="sculpture" aria-hidden="true" ref={host}><img src="/assets/fold-study.png" width="760" height="760" alt="" fetchPriority="high" /></div>;
}

