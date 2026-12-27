// A keepsake map of the year. Positions follow the story, not geographic scale.
window.RouteAtlas=(()=>{
  const points=[[53,51],[150,48],[254,55],[350,49],[342,118],[243,116],[146,124],[48,115],[54,185],[154,181],[254,189],[353,182]];
  const art=['home','cabin','airport','camp','pine','pier','yoshka','moscow','station','yoshka','studio','home'];
  function draw(canvas,completed,active){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    c.imageSmoothingEnabled=false;
    const r=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),a,b)};
    let seed=812;
    const random=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296*n)|0;
    const coast=(x,y)=>Math.min(x-14+6*Math.sin(y*.156),w-x-14+5*Math.sin(.165*y),y-6+Math.sin(x*.1)*5,h-y-9+5*Math.sin(x*.136),
      Math.hypot((x-210)*.44,y-88)-12, Math.hypot((x-100)*.36,y-157)-10,
      Math.hypot((x-299)*.35,y-152)-11);
    for(let x=0;x<w;x+=2)for(let y=0;y<h;y+=2){
      const a=coast(x,y)+random(3),f=y/2+8*Math.sin(x/47)+4*Math.sin(y/9);
      let color=a<-6?'#296783':a<-2?'#3796a2':a<0?'#99e4cc':a<3?'#fad38a':a<5?'#ce945d':
        f<20?'#b7d5d9':f<42?'#9ac97c':f<68?'#73b87c':f<92?'#dfaa5b':'#dfccbd';
      r(x,y,2,2,color);
      if(!random(8))r(x,y,random(4)+1,1,a<0?'#bbf5d378':'#fff3a961');
    }
    for(let k=0;k<200;k++){
      const x=8+random(w-16),y=8+random(h-16);
      if(coast(x,y)<6||points.some(([a,b])=>Math.abs(x-a)<28&&Math.abs(y-b+8)<26))continue;
      const green=y>142?'#a95338':'#27604f',high=y>142?'#ffcd54':'#8aba60';
      r(x-1,y-4,2,5,'#673c3d');r(x-3,y,8,2,'#302d4933');
      for(let j=0;j<7;j++){
        r(x-(j>>1),y-9+j,1+2*(j>>1),2,green);
        r(x-(j>>1),y-9+j,1+(j>>1),1,j<2?'#fff5cd':high);
      }
    }
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i];
      for(let step=0;step<40;step++){
        const f=step/40,dx=x+(u-x)*f,dy=y+(v-y)*f;
        const a=dx+Math.sin(f*Math.PI)*(Math.abs(x-u)<30?(x>200?24:-23):0);
        const b=dy+Math.sin(f*Math.PI*2)*4;
        r(a-2,b-2,5,5,'#77503d');r(a-1,b-1,3,3,i<=completed?'#ffbb51':'#ebd3a6');
      }
    }
    points.forEach(([x,y],j)=>{
      c.save();c.translate(x,y-3);c.scale(.37,.37);RouteArt.draw(c,art[j],0,0);c.restore();
      if(j===active){
        r(x+16,y-30,1,16,'#3e213a');r(x+17,y-30,11,7,'#9b2743');r(x+17,y-30,9,5,'#ff4962');r(x+17,y-30,9,1,'#ffb47d');
      }
    });
  }
  return {draw,points};
})();
