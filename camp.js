// World art is composed at the same two-world-unit pixel pitch as the ground.
// Diary thumbnails stay in Journey.tile and never get stretched onto the map.
window.Camp = (() => {
  const cache=new Map();
  function paint(c,id,x,y){
    if(!cache.has(id)){
      const el=document.createElement("canvas");
      el.width=112;el.height=96;
      const ctx=el.getContext("2d");
      ctx.translate(56,85);
      const r=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
      const dark="#45302b", light="#fff0c2", brass="#edb34e";
      function beam(x,y,w,h){
        r(x,y,w,h,dark);r(x+1,y+1,w-2,h-2,"#805034");
        r(x+1,y+1,w-3,h-4,"#b77548");r(x+1,y+1,w-3,1,"#e5ac6c");
        for(let i=3;i<w-5;i+=9)r(x+i,y+2+i%Math.max(1,h-5),4,1,"#985634");
      }
      function flag(x,y){
        r(x-1,y,2,23,"#40333a");r(x-1,y,1,22,"#ffe6b4");r(x-2,y-2,4,3,brass);
        for(let i=1;i<=13;i++){
          const v=y+1+Math.round(1.3*Math.sin(i/2));
          r(x+i,v,1,8,"#8b293a");r(x+i,v,1,6,i<6?"#ea4d45":"#bb2f44");r(x+i,v,1,1,"#ff9861");
        }
      }
      if(id==="gate"){
        for(const x of [-28,28]){
          for(let i=0;i<8;i++)r(x-8+i,-3+i,17,1,"#432d3838");
          flag(x,-72);
          for(let i=0;i<4;i++)r(x+4+i,-49-i,1,48,"#765743");
          r(x-6,-50,12,50,dark);r(x-5,-49,10,47,"#bc9062");r(x-5,-49,8,47,"#eed7a1");
          r(x-5,-46,1,41,light);
          for(let j=-31;j<-7;j+=4){
            r(x-4,j,9,1,"#d1ae79");r(x+(j%8===-3?1:-2),j,1,4,"#d1ae79");
          }
          beam(x-8,-10,16,10);beam(x-7,-50,14,9);
          for(let k=0;k<2;k++){
            r(x-6,-19+k*3,12,3,"#a13239");r(x-5,-19+k*3,8,1,"#f86a49");
          }
          r(x-3,-32,6,9,dark);r(x-2,-30,4,5,brass);r(x-1,-30,2,4,light);
        }
        for(let i=-38;i<=38;i++){
          const top=-60+Math.floor(Math.abs(i)*.27);
          r(i,top,1,8,"#283e40");r(i,top+1,1,5,i%4?"#38877c":"#24655f");
          r(i,top+1,1,1,"#8fc5a6");r(i,top+6,1,1,"#163f45");
        }
        for(let i=-8;i<=8;i++){
          const h=Math.round(Math.sqrt(65-i*i));
          r(i,-56-h,1,2*h+1,"#a35328");r(i,-56-h+1,1,2*h-1,brass);
          if(h>4)r(i,-56-h+2,1,2,"#ffe997");
        }
        beam(-37,-48,74,16);
        r(-34,-46,68,11,"#583931");r(-33,-45,66,9,"#205761");
        const glyphs=[[14,17,17,17,17,17,14],[30,17,17,30,16,16,16],[7,9,9,9,9,9,17],[31,16,16,30,16,16,31],[17,17,17,31,17,17,17],[14,17,17,17,17,17,14],[17,18,20,24,20,18,17]];
        glyphs.forEach((g,i)=>g.forEach((line,j)=>{
          for(let k=0;k<5;k++)if(line&(16>>k))r(-26+i*8+k,-44+j,1,1,light);
        }));
        r(-2,-46,1,1,light);r(0,-46,1,1,light);
        for(const x of [-32,30])r(x,-42,2,2,brass);
        for(let i=-22;i<=22;i++){
          const h=-32+Math.round(5*(1-i*i/484));
          r(i,h,1,1,dark);
          if(Math.abs(i)<20)r(i,h+1,1,4-Math.abs((i+21)%6-3),["#c44440","#ffcc53","#fff1cd"][Math.floor((i+21)/6)%3]);
        }
      } else if(id==="boat"){
        for(let i=-21;i<=21;i++){
          const a=Math.abs(i);
          r(i,-2,1,Math.max(1,5-Math.floor(a/5)),"#12476d88");
          const h=Math.floor(a*a/75);
          r(i,-8,1,9-h,dark);r(i,-7,1,7-h,"#a04436");r(i,-7,1,2,light);
        }
        r(-2,-45,2,37,dark);r(-2,-44,1,35,"#cf985b");
        r(-1,-45,9,3,"#da3844");r(5,-44,5,3,"#ad2938");
        for(let i=0;i<30;i++){
          const w=2+Math.floor(i*.54);
          r(-2-w,-40+i,w,1,"#b99579");r(-1-w,-40+i,w-2,1,i%10===9?"#e1c6a9":"#fff2d6");
          if(i>6){r(1,-40+i,w-3,1,"#a63e39");r(1,-40+i,w-4,1,i%9<3?"#ffbb7a":"#f26447")}
        }
        r(-25,0,9,1,"#aff8ee");r(6,2,14,1,"#7ad8e6");
      } else if(id==="rock"){
        for(let i=-34;i<=34;i++){
          const h=Math.floor(Math.max(38-Math.abs(i+10)*1.5,26-Math.abs(i-15)*1.3,4)+Math.sin(i*1.8)*1.6);
          r(i,-h,1,h,"#484150");r(i,-h+1,1,h-2,i<-10||i>4&&i<15?"#c69575":"#866466");
          r(i,-h+1,1,2+Math.abs(i%4),"#edcb99");
          if(i%5===0)r(i,-h+4,1,Math.floor(h*.55),"#725966");
          r(i,-2,1,2,i%5?"#6acecf":"#d4f7e6");
        }
      }
      cache.set(id,el);
    }
    c.drawImage(cache.get(id),x-112,y-170,224,192);
  }
  return {paint};
})();
