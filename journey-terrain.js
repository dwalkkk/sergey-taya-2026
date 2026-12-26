// Coastal clearings. The same shoreline drives rendering, routing and collisions.
(() => {
  const regions=[
    [2740,864,274,92], [2460,2080,206,93], [1260,357,282,58]
  ];
  function shore(x,y){
    for(const [cx,cy,w,h] of regions){
      if(Math.abs(x-cx)>w+70 || Math.abs(y-cy)>h+70)continue;
      return (Math.hypot((x-cx)/w,(y-cy)/h)-1)*h+4*Math.sin(x/22)+2*Math.cos(y/9);
    }
    return Infinity;
  }
  function paint(c,x0,y0,w,h){
    const fill=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)};
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      const X=x0+2*x,Y=y0+2*y,d=shore(X,Y);
      const n=((X*739+Y*191)^(X*Y*37))>>>2;
      if(d<0){
        const foam=d>-3||((n%43===1||n%53===1)&&d<-8);
        fill(x,y,2,2,d>-6?'#86e2d3':d>-17?'#49c7c4':d>-33?'#239db3':'#257ea2');
        if(foam)fill(x,y,2+n%4,1,'#dcfff0');
      }else if(d<24+n%6){
        fill(x,y,2,2,Y<500?'#e1f4ff':d<6?'#dda466':n%9?'#ffdc98':'#f1bc73');
      }else if(X>2450&&X<3030&&Y>745&&Y<1260){
        const dx=Math.abs(X-2740),dy=Math.abs(Y-1040);
        const path=dx<39+Math.sin(Y/14)*3||dy<33+Math.sin(X/20)*4;
        const edge=Math.min(X-2450,3030-X,Y-745,1260-Y);
        if(edge<12+n%19)continue;
        if(path){
          const row=Math.floor(Y/12),u=(X+row*36)%96;
          const seam=Y%12===0 || u===0;
          fill(x,y,2,2,seam?"#986342":row%3?"#d99e61":"#d69a58");
          if(Y%12===4)fill(x,y,2,1,"#efbb7f");
          if(n%7===0)fill(x,y,3,1,"#b47a4e");
          if(u===4&&Y%12===8)fill(x,y,1,1,"#724135");
        }
      }
    }
  }
  // Horizontal spans cover the same cells as paint(), including shallow water.
  // Vehicles, door transfers and both types of walking share these colliders.
  function addBanks(add){
    for(const [cx,cy,w,h] of regions){
      for(let y=cy-h-12;y<=cy+h+12;y+=8){
        let start=null;
        for(let x=cx-w-48;x<=cx+w+48;x+=4){
          const wet=shore(x,y)<2 || shore(x,y+4)<2;
          if(wet && start===null)start=x;
          if(!wet && start!==null){add(start-2,y-2,x+2,y+8,"coast");start=null}
        }
      }
    }
  }
  Object.assign(Journey,{shore,paint,addBanks});
})();
