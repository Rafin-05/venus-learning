'use client';
import {useEffect,useRef} from 'react';

type Particle={x:number;y:number;vx:number;vy:number;r:number;color:string;phase:number};

const DARK_COLORS=['167,139,250','96,165,250','251,191,36','45,212,191'];
const LIGHT_COLORS=['124,58,237','37,99,235','217,119,6','13,148,136'];

/* Option B whole-website background: a delicate constellation of moving
   particles joined by fine lines. It sits behind all page content, adapts
   to the dark/light theme. Reduced-motion users get a slower drift
   rather than a frozen background, so the animation stays visible. */
export default function ConstellationBackground(){
  const canvasRef=useRef<HTMLCanvasElement|null>(null);

  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;

    let width=0;
    let height=0;
    let particles:Particle[]=[];
    let frame=0;
    let light=document.documentElement.dataset.theme==='light';
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const seed=()=>{
      const count=Math.min(110,Math.max(45,Math.round((width*height)/16000)));
      const colors=light?LIGHT_COLORS:DARK_COLORS;
      particles=Array.from({length:count},(_,i)=>({
        x:Math.random()*width,
        y:Math.random()*height,
        vx:(Math.random()<.5?-1:1)*(.28+Math.random()*.34),
        vy:(Math.random()<.5?-1:1)*(.22+Math.random()*.30),
        r:Math.random()*1.8+1,
        color:colors[i%colors.length],
        phase:Math.random()*Math.PI*2,
      }));
    };

    const resize=()=>{
      const dpr=Math.min(window.devicePixelRatio||1,2);
      width=window.innerWidth;
      height=window.innerHeight;
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
      canvas.style.width=`${width}px`;
      canvas.style.height=`${height}px`;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      seed();

    };

    const draw=(time:number)=>{
      ctx.clearRect(0,0,width,height);
      const linkDistance=130;
      for(let i=0;i<particles.length;i++){
        const p=particles[i];
        {
          const speed=reduced?.35:1;
          p.x+=p.vx*speed;
          p.y+=p.vy*speed;
          if(p.x<-10)p.x=width+10;
          if(p.x>width+10)p.x=-10;
          if(p.y<-10)p.y=height+10;
          if(p.y>height+10)p.y=-10;
        }
        for(let j=i+1;j<particles.length;j++){
          const q=particles[j];
          const dx=p.x-q.x;
          const dy=p.y-q.y;
          const distance=Math.hypot(dx,dy);
          if(distance<linkDistance){
            const alpha=(1-distance/linkDistance)*(light?.30:.40);
            ctx.strokeStyle=`rgba(${p.color},${alpha})`;
            ctx.lineWidth=1;
            ctx.beginPath();
            ctx.moveTo(p.x,p.y);
            ctx.lineTo(q.x,q.y);
            ctx.stroke();
          }
        }
      }
      for(const p of particles){
        const twinkle=.35+.65*Math.abs(Math.sin(time/450+p.phase));
        ctx.fillStyle=`rgba(${p.color},${(light?.75:1)*twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
        ctx.fill();
      }
      frame=window.requestAnimationFrame(draw);
    };

    const themeObserver=new MutationObserver(()=>{
      const nextLight=document.documentElement.dataset.theme==='light';
      if(nextLight!==light){
        light=nextLight;
        seed();
        
      }
    });
    themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

    resize();
    window.addEventListener('resize',resize);
    frame=window.requestAnimationFrame(draw);

    return()=>{
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize',resize);
      themeObserver.disconnect();
    };
  },[]);

  return <canvas ref={canvasRef} className="constellation-background" aria-hidden="true"/>;
}
