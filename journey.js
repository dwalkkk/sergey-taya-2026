// 32 × 32 world tiles. All coordinates below are integer source pixels.
window.Journey = (() => {
  const names = ['Петербург · Нева','Иркутск','Йошкар-Ола · Набережная','Орлёнок · Солнечный','Иркутск · Встреча','Байкал · Ольхон','Йошкар-Ола','Москва','В пути','Йошкар-Ола · Осень','Москва · Вечер','Новый год'];
  const atlas = new Map();
  const ink='#302942', cream='#fff2ca', gold='#ffbd51', red='#d93c50', blue='#305077', teal='#288e95';
  function tile(id) {
    if(atlas.has(id)) return atlas.get(id);
    const el=document.createElement('canvas');
    el.width=el.height=32;
    const c=el.getContext('2d');
    const r=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const dot=(x,y,color)=>r(x,y,1,1,color);
    function flag(x,y) {
      r(x,y,1,14,ink);dot(x,y-1,gold);
      r(x+1,y,4,3,red);r(x+4,y+1,2,3,'#ac274b');r(x+1,y,3,1,'#ff8366');
    }
    function roof(x,y,w,color) {
      for(let i=0;i<w/2;i++){
        r(x+i,y-i,w-2*i,2,ink);
        r(x+i+1,y-i+1,w-2*i-2,1,color);
        dot(x+i+1,y-i,cream);
      }
    }
    function pane(x,y){
      r(x,y,4,6,ink);r(x+1,y+1,2,4,gold);r(x+1,y+1,1,2,cream);
      r(x,y+3,4,1,'#965545');r(x-1,y+6,6,1,cream);
    }
    function clock(x,y){
      r(x-3,y-3,7,7,ink);r(x-2,y-2,5,5,cream);
      r(x,y-2,1,3,ink);r(x,y,2,1,ink);
    }
    if(id==='icon'){
      ['#292449','#494073','#996092','#ed867b','#ffc477','#ffdf94','#409eac','#245679'].forEach((col,i)=>r(0,i*4,32,4,col));
      for(const [x,y] of [[3,5],[26,7],[8,2],[22,3]]){r(x-1,y,3,1,cream);r(x,y-1,1,3,cream)}
      ['0110110','1111111','1111111','0111110','0011100','0001000'].forEach((row,y)=>[...row].forEach((v,x)=>{if(+v)dot(13+x,3+y,'#ff4767')}));
      dot(14,4,'#ffdec6');
      for(const girl of [false,true]){
        const x=girl?17:3, y=girl?14:12, hair=girl?'#995133':'#522735',hi=girl?'#dc9554':'#844338';
        r(x+1,y+10,10,9,ink);r(x,y+12,12,8,ink);r(x+1,y+13,10,7,girl?'#70414a':'#76bca6');
        r(x+4,y+11,4,3,cream);r(x,y+1,12,girl?14:8,ink);r(x+1,y,10,12,ink);
        r(x+1,y+1,10,girl?13:7,hair);r(x+2,y+4,8,7,'#ffbf90');r(x+3,y+10,6,2,'#ffbf90');
        for(const a of [3,8]){r(x+a,y+6,1,2,ink);dot(x+a,y+7,girl?'#624030':'#138aff')}
        r(x+5,y+9,2,1,'#b65150');
        if(girl){
          for(let i=0;i<5;i++){r(x+1,y+1+i,5-i,1,hi);r(x+6+i,y+1+i,5-i,1,hi)}
          r(x+1,y+6,1,6,hi);r(x+10,y+6,1,5,hi);
        }else for(const [a,b] of [[-1,2],[1,0],[4,-1],[7,0],[9,2],[4,2],[1,2]]){
          r(x+a,y+b,4,3,hair);r(x+a+1,y+b-1,2,2,hair);r(x+a+1,y+b,2,1,hi);
        }
      }
    } else if(id===3){
      flag(3,3);flag(24,3);
      for(const x of [2,24]){
        r(x,13,6,17,ink);r(x+1,14,4,15,'#cb7648');r(x+1,15,2,13,cream);
        r(x-1,27,8,3,ink);r(x,27,6,2,teal);r(x,19,6,2,red);
      }
      for(let i=0;i<6;i++)r(1+i*2,13-i,30-4*i,3,ink);
      for(let i=0;i<6;i++)r(2+i*2,13-i,28-4*i,2,teal);
      r(1,14,30,3,ink);r(2,14,28,2,cream);r(5,16,22,1,gold);
      for(let i=-4;i<=4;i++){const h=Math.round(Math.sqrt(17-i*i));r(16+i,9-h,1,h*2+1,gold)}
      r(14,6,4,2,cream);r(15,1,2,2,gold);r(9,5,2,2,gold);r(21,5,2,2,gold);
      // Hand-lettered ОРЛЁНОК on a 27-pixel fascia.
      r(0,10,32,9,ink);r(1,11,30,7,'#fff0bb');
      const letters=[[7,5,5,5,7],[7,5,7,4,4],[3,5,5,5,5],[7,4,6,4,7],[5,5,7,5,5],[7,5,5,5,7],[5,5,6,5,5]];
      letters.forEach((rows,i)=>rows.forEach((bits,j)=>{
        for(let b=0;b<3;b++)if(bits&(4>>b))dot(2+4*i+b,12+j,blue);
      }));
      dot(14,10,cream);dot(16,10,cream);
      for(let i=0;i<5;i++){const x=9+3*i,y=19+Math.min(i,4-i);r(x,y,3,1,ink);dot(x+1,y+1,i%2?red:gold)}
    } else if(id==="star"){
      flag(15,2);
      for(let i=0;i<19;i++){
        const w=Math.min(i,14);
        r(15-w,10+i,2*w+2,2,ink);
        r(16-w,10+i,2*w,1,i%4===0?'#62b9c3':'#397993');
      }
      r(4,23,24,7,ink);r(5,24,22,5,'#bc6b45');
      pane(6,23);pane(22,23);r(13,22,6,8,ink);r(14,23,4,7,blue);
      ['0001000','0011100','1111111','0111110','0011100','0100010'].forEach((row,j)=>[...row].forEach((bit,i)=>{if(+bit)dot(12+i,14+j,gold)}));
    } else if(id===5 || id==='boat'){
      for(let i=0;i<7;i++)r(i%3,24+i,31-i%4,1,[blue,teal,'#70e1d2'][i%3]);
      if(id===5){
        for(let x=2;x<30;x++){
          const h=Math.round(Math.max(19-Math.abs(x-12)*1.6,13-Math.abs(x-22)*1.4))+x%3;
          r(x,26-h,1,h,ink);r(x,27-h,1,h-2,x<12||x>17&&x<22?'#dc9974':'#81556a');r(x,27-h,1,2,cream);
        }
      } else {
        r(15,4,1,21,ink);flag(15,4);
        for(let i=0;i<12;i++){r(14-i,10+i,i+1,1,cream);r(17,10+i,1+Math.floor(i*.7),1,'#ff7359')}
        r(2,23,27,2,ink);r(5,25,21,2,'#ad5342');r(7,27,16,1,ink);
      }
    } else if(id===8||id===4){
      r(0,28,32,2,ink);for(let x=3;x<30;x+=7)r(x,25,4,3,ink);
      r(1,14,30,12,ink);r(3,12,26,2,ink);r(2,15,28,10,cream);r(2,22,28,2,red);
      for(let x=3;x<29;x+=5){r(x,16,4,5,blue);r(x,16,3,2,'#7fd2de')}
      r(23,15,6,10,ink);r(24,16,4,5,gold);r(24,21,4,4,red);
    } else if(id===11 || id==='pine'){
      r(14,22,4,9,ink);
      for(let k=0;k<3;k++)for(let i=0;i<9;i++){
        const w=i+2*k,y=4+k*6+i;
        r(15-w,y,2*w+2,3,ink);r(16-w,y,2*w,2,i<4?'#5eb487':'#247365');
        if(id===11 && i%3===2)r(15-w+k*4,y,2,2,k%2?red:gold);
      }
      if(id===11){r(13,3,6,2,gold);r(15,1,2,6,gold)}
    } else if(id===0||id===7||id===10||id==='station'){
      const wall=id===0?'#64aea9':id==='station'?'#d68a51':'#c44c42';
      r(0,18,32,12,ink);r(1,19,30,10,wall);r(0,18,32,2,cream);
      for(const x of [2,7,21,26])pane(x,21);
      r(10,11,12,19,ink);r(11,11,10,18,wall);roof(9,12,14,id===0?gold:'#287975');
      r(15,2,2,5,gold);r(14,3,4,1,gold);clock(16,16);
      r(13,23,6,7,ink);r(14,22,4,3,ink);r(14,24,4,5,blue);r(15,24,1,5,gold);
    } else {
      const colors=['#da6851','#e6a656','#579e9d','#9d6077'];
      for(let k=0;k<2;k++){
        const x=1+k*15,y=k?13:17;
        r(x,y,15,30-y,ink);r(x+1,y,13,29-y,colors[(id+k)%4]);
        roof(x-1,y,16,k?blue:red);
        for(const a of [2,9])pane(x+a,y+3);
        r(x+5,25,5,5,ink);r(x+6,26,3,3,blue);
        if(k)r(x+6,y-3,3,3,gold);
      }
    }
    atlas.set(id,el);return el;
  }
  function draw(c,id,x,y,s=3){
    c.save();c.imageSmoothingEnabled=false;
    c.drawImage(tile(id),Math.round(x)-16*s,Math.round(y)-30*s,32*s,32*s);c.restore();
  }
  return {names,tile,draw};
})();
{
  let hero;
  Journey.hero = image => {
    if(image.id!=="st-sergey")return image;
    if(hero)return hero;
    hero=document.createElement("canvas");
    hero.width=hero.height=128;
    const c=hero.getContext("2d");
    c.drawImage(image,0,0);
    function eye(x,y,side){
      c.fillStyle="#183a65";c.fillRect(x,y,2,1);
      c.fillStyle="#52bbff";c.fillRect(x,y+1,2,1);
      c.fillStyle="#ceefff";c.fillRect(x+side,y+1,1,1);
    }
    for(const offset of [0,32,64,96]){
      if(offset!==64){eye(offset+13,11,0);eye(offset+17,11,1)}
      eye(offset+12,42,1);eye(offset+17,74,0);
    }
    return hero;
  };
}
