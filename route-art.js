// Route landmarks. One opaque pixel per source pixel, feet at (70,100).
window.RouteArt = (() => {
  const cache = new Map();
  function paint(kind) {
    const tile = document.createElement('canvas');
    tile.width=140; tile.height=100;
    const c=tile.getContext('2d');
    const ink='#332a3b',deep='#222338',slate='#49506b',stone='#897783',
      ivory='#fff0c8',pearl='#fff9e6',sand='#deae7a',gold='#ffbc52',
      red='#ce4343',wine='#793344',copper='#b76042',navy='#284260',
      blue='#367493',aqua='#8ed6d6',spruce='#205961',mint='#51aa99';
    let seed=127;
    function roll(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)}
    const r=(x,y,w,h,t)=>{if(w>0&&h>0){c.fillStyle=t;c.fillRect(Math.floor(x),Math.floor(y),Math.floor(w),Math.floor(h))}};
    const dot=(x,y,t)=>r(x,y,1,1,t);
    function line(x,y,a,b,t,w=1){
      const size=Math.max(Math.abs(x-a),Math.abs(y-b),1);
      for(let i=0;i<=size;i++)r(Math.round(x+(a-x)*i/size),Math.round(y+(b-y)*i/size),w,w,t);
    }
    function box(x,y,w,h,t,edge=ink){r(x,y,w,h,edge);r(x+1,y+1,w-2,h-2,t)}
    function disk(x,y,a,t){
      for(let j=-a;j<=a;j++){const v=Math.floor(Math.sqrt((a+.25)**2-j*j));r(x-v,y+j,2*v+1,1,t)}
    }
    function band(x,y,w,top=ivory,face=sand,shadow='#884e47'){
      r(x,y,w,1,top);r(x,y+1,w,1,face);r(x+1,y+2,w-2,1,shadow);
    }
    function wall(x,y,w,h,t,pattern='brick'){
      box(x,y,w,h,t);r(x+1,y+1,2,h-2,'#fff5b72b');r(x+w-4,y+1,3,h-2,'#2d173c3d');
      for(let j=2;j<h-1;j+=3)for(let k=3+j%2*3;k<w-7;k+=6){
        const n=roll(10),v=x+k,u=y+j;
        if(pattern==='log'){r(v-2,u,6,1,'#44142755');r(v-1,u+1,roll(5)+1,1,'#ffffbb36')}
        else if(n<4){r(v,u,3+roll(2),1,n<2?'#57173629':'#fffec133');dot(v-1,u-1,'#0f12332b')}
      }
    }
    function roof(x,y,w,h,rise,palette){
      const [dark,mid,light]=palette;
      for(let i=0;i<h;i++){
        const a=Math.round((h-i-1)*rise/(h-1)),l=x+a,span=w-a*2;
        r(l,y+i,span,1,ink);
        if(i===0)continue;
        r(l+1,y+i,span-2,1,i%4===0?dark:mid);
        r(l+1,y+i,Math.min(3,span-2),1,light);
        r(l+span-4,y+i,3,1,dark);
        for(let j=l+5+(i>>2)%2*4;j<l+span-4;j+=8){
          if(i%4===1)r(j-1,y+i,3+roll(3),1,light);
          if(i%4===3)dot(j+1,y+i,dark);
        }
      }
      r(x,y+h,w,2,ink);r(x+2,y+h,w-4,1,dark);
    }
    const sea=['#243951','#33647a','#6fa5ae'],berry=['#742c43','#b04248','#f78059'],
          fir=['#163d49','#24665f','#5baf82'];
    function glass(x,y,w,h,lit=true){
      const a=lit?['#a75238','#e58b41','#ffc960','#fff3b3']:['#253254','#34567b','#4a899b','#92d6d3'];
      r(x,y,w,h,a[0]);r(x,y+1,w,h-1,a[1]);r(x,y+Math.floor(h*.46),w,Math.ceil(h*.54),a[2]);
      r(x,y+h-2,w,2,a[3]);r(x+1,y+1,1,h-2,a[3]);r(x+2,y+2,1,Math.min(h-2,3),a[3]);
      if(w>5){r(x+w-2,y+1,1,h-2,'#44224538');line(x+w-4,y+4,x+w-2,y+2,a[3])}
    }
    function pane(x,y,w,h,lit=true,trim=ivory){
      r(x-1,y-1,w+2,h+4,'#301d3866');box(x-1,y-1,w+2,h+2,ink,trim);
      glass(x+1,y+1,w-2,h-2,lit);
      r(x,y+Math.floor(h*.36),w,1,ink);if(w>6)r(x+(w>>1),y,1,h,ink);
      r(x-2,y+h,w+4,1,trim);r(x-1,y+h+1,w+2,1,'#ac765d');
    }
    function arch(x,y,w,h,t){
      const a=Math.floor(w/2);
      for(let i=-a;i<=a;i++){const m=a-Math.round(Math.sqrt(a*a-i*i));r(x+a+i,y+m,1,h-m,t)}
    }
    function clock(x,y,a){
      disk(x,y,a+1,ink);disk(x,y,a,gold);disk(x,y,a-1,deep);disk(x,y,a-2,ivory);
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6;
        dot(x+Math.round(Math.cos(angle)*(a-2)),y+Math.round(Math.sin(angle)*(a-2)),ink);
      }
      line(x,y,x-2,y-2,ink);line(x,y,x+3,y-2,ink);dot(x,y,red);
    }
    function step(x,y,w){
      for(let j=0;j<3;j++){r(x-2*j,y+j*2,w+4*j,2,slate);r(x-2*j,y+j*2,w+4*j,1,j===2?'#ad9ca0':'#d7c6ba')}
    }
    function door(x,y,w,h){
      box(x,y,w,h,'#663343');glass(x+2,y+2,w-4,h-7,false);
      r(x+(w>>1),y+1,1,h-2,ink);r(x+1,y+h-4,w-2,1,copper);r(x+1,y+1,w-2,1,sand);
      r(x+w-3,y+h-8,1,2,gold);
    }
    function planter(x,y,size=9){
      box(x,y,size+2,5,copper);r(x,y,size+2,1,sand);
      for(let j=0;j<size+4;j++){
        const a=x-1+roll(size+2),b=y-1-roll(3);
        r(a,b,3,3,'#2c5351');r(a,b,2,2,roll(2)?'#6a9c45':'#97be54');
      }
      for(let j=1;j<size;j+=3){const v=y-roll(3);r(x+j,v-2,2,2,red);dot(x+j,v-2,'#ffb586')}
    }
    function lamp(x,y){
      r(x,y,1,17,ink);r(x-2,y+15,5,2,ink);r(x-1,y+12,3,3,slate);
      r(x-2,y-4,5,6,ink);r(x-1,y-3,3,4,gold);r(x-1,y-3,2,3,ivory);
      r(x-3,y-5,7,1,ink);r(x-2,y-6,5,1,slate);r(x-1,y-7,3,1,ink);dot(x,y-8,gold);
    }
    function flag(x,y,t,shadow){
      r(x,y,1,24,ink);dot(x,y-1,gold);
      for(let i=0;i<14;i++){
        const u=y+Math.round(Math.sin(i*.42)*1.3);
        r(x+i+1,u,1,7,i>6?shadow:t);dot(x+i+1,u,i>6?t:'#ffedbb');
      }
    }
    const glyph={
      О:[14,17,17,17,17,17,14],Р:[30,17,17,30,16,16,16],Л:[7,9,9,9,9,9,17],
      Ё:[31,16,16,30,16,16,31],Н:[17,17,17,31,17,17,17],К:[17,18,20,24,20,18,17],
      Ь:[16,16,16,30,17,17,30],В:[30,17,17,30,17,17,30],З:[30,1,1,14,1,1,30],А:[14,17,17,31,17,17,17]
    };
    function label(x,y,word,t){
      [...word].forEach((letter,j)=>{
        const u=x+j*6;
        if(letter==='Ё'){dot(u+1,y-2,t);dot(u+3,y-2,t)}
        glyph[letter].forEach((row,i)=>{for(let k=0;k<5;k++)if(row&(16>>k))dot(u+k,y+i,t)});
      });
    }
    function station(){
      wall(7,48,126,43,'#c57651');roof(4,36,132,14,13,sea);band(5,52,130);
      for(const x of [10,23,36,94,107,120]){
        arch(x-1,57,11,26,ivory);arch(x,58,9,24,ink);arch(x+1,59,7,22,aqua);
        pane(x+1,64,7,16,roll(4)>0);r(x+4,59,1,5,navy);
      }
      for(const x of [8,25,109,128]){r(x,73,3,20,ink);r(x+1,73,1,20,mint);r(x-1,89,5,4,navy)}
      for(const x of [2,89]){roof(x,66,49,6,5,fir);band(x,73,49,mint,spruce,navy)}
      wall(46,34,48,57,'#edb36f');band(44,40,52);band(45,56,50);
      for(const x of [51,84]){
        for(let j=0;j<6;j++){
          r(x,59+j*4,5,1,'#fff4c178');r(x,60+j*4,4,1,'#ce804d');
        }
      }
      for(const x of [47,89]){r(x,43,4,47,ivory);r(x+3,43,1,47,sand);r(x-1,83,6,7,stone)}
      roof(42,19,56,19,25,sea);
      box(51,44,39,11,navy,ink);label(53,46,'ВОКЗАЛ',ivory);
      clock(70,30,9);r(70,10,1,10,ink);disk(70,10,1,gold);
      arch(57,60,27,30,ivory);arch(59,62,23,29,navy);arch(61,64,19,28,aqua);
      for(let j=-2;j<3;j++)line(70,74,70+j*4,64+Math.abs(j)*2,navy);
      door(59,73,12,18);door(70,73,12,18);step(56,90,29);
      for(const x of [2,101]){band(x,92,37,'#c3c4c0',stone,slate);r(x+1,90,35,2,'#a69b90')}
      lamp(14,79);lamp(125,79);planter(31,90);planter(99,90);
    }
    function camp(){
      for(const x of [22,104]){
        flag(x+6,10,red,wine);wall(x,37,14,54,'#ec9967');
        for(const y of [51,66,81])band(x-1,y,16,ivory,sand,copper);
        r(x+2,40,5,46,ivory);r(x+8,40,1,46,'#fff7dd');
        box(x-3,85,20,8,spruce);band(x-3,85,20,aqua,mint,navy);
        box(x-5,91,24,4,navy);r(x-4,92,22,1,mint);
        r(x+1,35,12,6,ink);
      }
      // A rising sun behind two swept wings.
      for(let i=0;i<16;i++){
        const x=70+Math.round(20*Math.cos(i*Math.PI/8)),y=31+Math.round(20*Math.sin(i*Math.PI/8));
        line(70,31,x,y,'#b55b40',3);line(70,31,x,y,gold,2);
      }
      disk(70,31,16,wine);disk(70,31,15,gold);disk(70,31,12,'#ffe585');
      for(let i=0;i<3;i++){
        line(38+i*6,22+i*6,70,34+i*3,navy,4);line(100-i*6,22+i*6,70,34+i*3,navy,4);
        line(38+i*6,22+i*6,70,34+i*3,ivory,2);line(100-i*6,22+i*6,70,34+i*3,ivory,2);
      }
      for(const x of [17,100]){roof(x,33,23,5,5,sea);band(x,40,23);r(x+1,43,21,3,mint)}
      for(let j=0;j<70;j++){
        const y=49+Math.round(Math.sin(j*Math.PI/69)*11);
        dot(35+j,y,navy);
        if(j%8===2)for(let i=0;i<5;i++)r(33+j+(i>>1),y+i,5-(i>>1)*2,1,[gold,red,mint][(j>>3)%3]);
      }
      box(32,35,76,19,navy);box(33,36,74,15,ivory,sand);r(34,37,72,1,pearl);
      label(50,41,'ОРЛЁНОК',navy);
      for(const x of [41,99]){disk(x,44,3,copper);disk(x,44,2,gold);dot(x-1,43,pearl)}
      for(const x of [5,120])planter(x,89,13);
    }

    function moscow(){
      for(const x of [3,91]){
        wall(x,67,46,26,'#ac4340');
        for(let i=0;i<5;i++){
          const a=x+i*9;
          box(a,60,8,9,'#bf5241');r(a+2,61,4,2,ink);r(a+3,62,2,2,ink);
          r(a+1,60,2,1,'#ffb87d');r(a+5,60,2,1,'#ffb87d');
          arch(a,73,7,18,wine);arch(a+1,74,5,17,'#973541');
          r(a+3,75,1,6,'#562e46');
          for(let k=0;k<3;k++){
            const l=a+1+roll(3),t=82+k*3;
            r(l,t,3,1,'#c25346');r(l+1,t+1,2,1,'#8a3543');
          }
        }
        band(x,68,46,'#f78860',red,wine);band(x,90,46,stone,slate,ink);
      }
      roof(57,9,27,26,13,fir);r(70,5,1,7,sand);
      ['....1....','...111...','111111111','.1111111.','..11111..','..11.11..','.11...11.'].forEach((row,j)=>[...row].forEach((v,k)=>{if(v==='1')dot(66+k,2+j,j<3?'#fb784e':red)}));
      wall(54,34,33,27,'#ad4542');
      for(const x of [53,82]){
        box(x,32,6,26,ivory);roof(x-1,24,8,9,3,fir);r(x+2,35,2,17,wine);
        dot(x+2,23,gold);
      }
      clock(70,45,10);
      disk(70,45,8,navy);
      for(let j=0;j<12;j++){
        const angle=j*Math.PI/6;
        dot(70+Math.round(Math.cos(angle)*7),45+Math.round(Math.sin(angle)*7),gold);
      }
      line(70,45,67,42,ivory);line(70,45,74,43,ivory);dot(70,45,gold);
      wall(46,59,49,35,'#c85742');band(44,59,53);band(45,65,51);
      for(let x=45;x<96;x+=6){box(x,55,4,6,ivory);r(x+1,56,2,3,sand)}
      for(const x of [49,85]){
        r(x,68,6,23,ivory);r(x+4,68,1,23,sand);r(x+2,70,2,9,wine);box(x-1,87,8,6,stone);
      }
      arch(57,68,27,26,ivory);arch(59,70,23,24,wine);arch(61,72,19,22,deep);
      for(let j=0;j<5;j++)r(64+j*3,78,1,16,slate);
      r(61,82,19,1,slate);r(61,89,19,1,slate);
      band(58,93,25,stone,slate,ink);lamp(28,78);lamp(111,78);
    }
    function yoshka(){
      const palette=['#ba5452','#dda468','#47978c','#c56c53'];
      for(let i=0;i<4;i++){
        const x=6+32*i,y=[42,29,39,33][i],w=32;
        wall(x,y,w,91-y,palette[i]);
        for(let j=0;j<5;j++){
          const width=30-j*5,left=x+Math.floor((w-width)/2);
          wall(left,y-5-j*4,width,8,palette[i]);band(left-1,y-5-j*4,width+2);
        }
        r(x+15,y-26,1,5,ink);dot(x+15,y-27,gold);
        arch(x+12,y-11,7,10,ivory);arch(x+13,y-10,5,9,navy);
        band(x,y+1,w);
        for(let j=0;j<2;j++){
          const u=x+5+j*14;
          for(let yy=68;yy>=y+4;yy-=18)pane(u,yy-9,8,11,roll(3)>0);
          arch(u-2,76,11,15,ivory);arch(u-1,77,9,14,ink);
          if(j===1)door(u,81,7,11);else glass(u,80,7,10,false);
        }
        band(x,73,w);band(x,55,w);r(x+29,y+4,2,83-y,'#3b1b4255');
      }
      band(3,91,134,ivory,stone,ink);
      for(let i=0;i<21;i++){r(7+i*6,89,1,7,ink);dot(7+i*6,88,ivory)}
      r(7,90,121,1,slate);r(7,93,121,1,ink);
      lamp(12,80);lamp(124,80);planter(25,92,12);planter(100,92,12);
    }
    function cabin(){
      wall(16,44,106,48,'#995a41','log');band(15,86,109);band(15,90,109,stone,slate,ink);
      for(const x of [17,22,112,117])for(let i=0;i<10;i++){
        r(x,47+i*4,4,3,copper);r(x+1,47+i*4,2,1,sand);r(x,50+i*4,4,1,'#693444');
      }
      wall(93,20,10,14,'#90534d');box(91,18,14,4,copper);
      roof(9,24,120,21,21,fir);band(9,47,120,aqua,spruce,navy);
      for(let j=0;j<30;j++){const x=10+j*4;r(x,48,3,3,ivory);dot(x+1,51,sand);dot(x+1,49,mint)}
      for(const x of [28,49,88]){
        box(x-1,58,18,24,navy);box(x,57,16,22,mint);
        pane(x+3,59,10,17,true);band(x-2,77,20);band(x-1,80,18,aqua,mint,navy);
        for(let j=0;j<9;j++){
          const yy=57-Math.round(Math.sin(j*Math.PI/8)*4);
          r(x-1+j*2,yy,2,59-yy,mint);r(x-1+j*2,yy,2,1,ivory);dot(x-1+j*2,yy+1,navy);
        }
        for(const u of [x,x+15])for(let j=0;j<4;j++)r(u,60+j*4,1,2,ivory);
        r(x+6,54,4,3,ivory);dot(x+7,53,gold);
      }
      door(69,61,15,29);roof(66,55,21,5,4,sea);step(68,89,18);
      for(let i=0;i<24;i++){
        const y=16+i;
        r(44-i,y,2*i+1,1,ink);
        if(i>1)r(46-i,y,2*i-3,1,i%3?'#a4624b':'#804239');
      }
      for(const s of [-1,1]){
        line(44,13,44+s*26,39,navy,3);line(44,13,44+s*26,39,aqua,2);
        for(let j=0;j<8;j++)r(44+s*(j*3+3),21+j*3,1,3,ivory);
      }
      pane(41,28,7,10,false);band(19,40,52);lamp(11,78);planter(104,89,11);
    }
    function studio(){
      wall(19,39,100,54,'#cf8361');roof(14,22,110,18,16,berry);band(15,42,108);
      for(const x of [31,86]){
        roof(x-4,17,28,13,13,sea);box(x,29,20,11,'#ebaf7a');
        pane(x+5,30,10,9,false);
      }
      box(23,54,92,37,spruce);r(24,56,90,32,mint);
      for(const x of [27,82]){
        box(x-1,59,30,25,ivory);glass(x+1,61,26,20,true);
        for(let j=0;j<3;j++){
          const k=x+5+j*8;
          r(k,61,1,6,ink);r(k-2,66,5,2,copper);r(k-1,68,3,2,pearl);
          r(k-2,76,4,5,'#bc5a40');r(k-3,75,6,2,spruce);r(k-1,73,3,3,mint);
        }
        for(const a of [9,18])r(x+a,60,1,22,ink);
        r(x,70,28,1,ink);band(x-2,82,32);
      }
      door(60,58,18,34);step(57,91,24);
      for(let j=0;j<14;j++){
        const h=j>9?2:0;
        for(let i=0;i<16;i++){
          const x=21+6*i-Math.round(j*.45)+Math.floor(i*j/18);
          r(x,47+j,8,1,i%2?j<9?ivory:sand:j<9?'#dd5051':'#a32e48');
          if(j===13){r(x+1,61,5,h,i%2?ivory:red);r(x+1,63,5,1,ink)}
        }
      }
      r(21,46,97,1,ink);r(16,56,107,1,wine);
      for(let x=16;x<123;x+=7)r(x,58,1,4,'#75364750');
      box(55,30,28,15,spruce);box(56,31,26,13,navy,sand);
      r(63,35,10,5,ivory);r(64,39,8,2,ivory);box(72,35,5,4,navy,ivory);r(61,41,14,1,gold);
      r(65,33,1,1,pearl);r(69,32,1,2,pearl);
      lamp(11,79);lamp(127,79);planter(21,89,16);planter(99,89,14);
      box(86,83,10,13,sand);box(87,84,8,10,navy);r(89,86,4,1,ivory);r(89,89,3,1,ivory);
    }

    function home(){
      const snow='#ecffff',ice='#a5c4db';
      wall(17,35,105,58,'#996167');band(16,87,107,ice,slate,ink);
      for(const x of [30,95]){wall(x,12,10,16,'#985451');box(x-2,10,14,4,stone);r(x-2,10,14,2,snow)}
      roof(10,18,119,19,14,sea);
      for(let j=0;j<14;j++){
        const span=Math.min(92-j*7,roll(9)+6);
        r(24+j*7,18,span,1,snow);r(24+j*7,19,span,1,ice);
      }
      for(let i=0;i<111;i++){
        const j=31+Math.round(Math.cos(i*.25)*2);
        r(14+i,j,1,39-j,snow);r(14+i,38,1,2,ice);
        if(roll(7)===0)r(14+i,39,1,1+roll(4),snow);
      }
      band(12,40,115,slate,navy,ink);
      for(const x of [23,45,82,103]){
        for(const y of [47,69]){
          pane(x,y,12,14,roll(5)>0,sand);r(x-2,y+14,16,2,snow);
          r(x+4,y+14,4,1,ice);r(x-4,y,2,14,spruce);r(x+14,y,2,14,spruce);
        }
      }
      door(62,68,15,24);step(60,91,19);
      roof(55,61,29,6,6,sea);r(56,65,27,2,snow);r(59,64,10,1,snow);
      arch(63,45,13,15,ivory);arch(64,46,11,14,navy);arch(65,47,9,12,gold);r(69,47,1,12,wine);r(65,51,9,1,wine);
      for(let i=0;i<110;i++){
        const y=40+Math.round(Math.abs(Math.sin(i/17))*5);
        dot(14+i,y,ink);if(i%4===0)r(14+i,y+1,2,2,[gold,red,aqua,pearl][(i/4)%4]);
      }
      for(const x of [10,85]){
        for(let i=0;i<10;i++){
          const a=x+i*4,h=roll(4)+2;
          r(a,94-h,6,h+1,ice);r(a,94-h,6,h,snow);
        }
      }
      lamp(12,78);lamp(128,78);
    }
    function pine(x,y,h){
      const size=Math.round(h*.21);
      r(x-1,y-h+5,3,h-5,'#533441');r(x-1,y-8,1,8,'#b16f51');
      for(let i=3;i>=0;i--){
        const top=y-h+Math.round(i*h*.16),a=Math.max(2,Math.round(size*(.53+i*.16)));
        for(let j=0;j<=a;j++){
          const v=top+Math.round(j*1.35);
          r(x-j,v,2*j+1,4,navy);
          r(x-j,v,2*j+1,2,spruce);
          r(x-j,v,j+1,2,'#367b65');
          if(j%2===0)r(x-j,v,1+roll(2),2,'#79aa62');
          if(j>2)dot(x+roll(j)-2,v+2,'#599658');
          if(j===a)for(let k=-j;k<=j;k+=3){
            const q=v+roll(4);
            r(x+k,q,1,2,navy);r(x+k,q-1,2,2,spruce);
            dot(x+k,q-1,'#669660');
          }
        }
      }
    }
    function pier(){
      for(const [x,y,h] of [[11,85,41],[124,84,59],[111,86,40],[28,77,64],[37,81,44]])pine(x,y,h);
      const rock=(x,y,w,h)=>{
        let offset=0;
        for(let k=0;k<h;k++){
          offset=roll(3)-1;
          const a=Math.round((w*.35+Math.min(k/h,.5)*w*1.04)/2),m=x+Math.round((k/h-.5)*5);
          r(m-a+offset,y+k,2*a,1,slate);
          r(m-a+offset,y+k,Math.floor(a*1.35),1,'#a67f73');
          r(m-a+offset,y+k,Math.floor(a*.8),1,'#d7aa83');
          if(k%3===0)r(m-a+offset+2,y+k,roll(5)+1,1,'#ffe0a6');
          if(k>h*.25)r(m+Math.round(Math.sin(k/5)*2),y+k,1+roll(2),1,'#785969');
          if(k<4)r(m-a+offset,y+k,2*a,1,k<2?'#ffe9b6':'#edc28a');
          if(k>h*.8)r(m-a+offset,y+k,2*a,1,'#372a4340');
        }
      };
      rock(89,39,35,46);rock(62,14,38,71);rock(45,34,23,51);rock(74,49,21,36);
      for(const [x,y] of [[61,18],[52,38],[91,41],[73,54],[41,52],[62,69]]){
        let a=x;
        for(let i=0;i<13;i++){
          if(i%3===0)a+=roll(4)-2;
          dot(a,y+i,'#6944569a');dot(a+1,y+i,'#fff6d078');
          if(i===4)line(a,y+i,a+4,y+i+2,'#64365175');
        }
      }
      for(let i=0;i<14;i++)rock(10+i*9,79-roll(4),10+roll(12),9);
      pine(99,84,34);pine(21,83,27);
      for(let i=0;i<7;i++){
        const w=i*2+36;
        r(70-w,82+i*2,w*2,2,'#774951');r(70-w,82+i*2,w*2,1,'#d49560');
        r(70-w+roll(w),82+i*2,roll(14)+3,1,sand);
      }
      for(const x of [24,42,96,114]){
        box(x-2,76,5,21,'#774146');r(x-1,77,1,17,sand);r(x-2,76,5,1,ivory);
        r(x-2,80,5,1,gold);
      }
      for(const x of [24,96])for(let i=0;i<18;i++)dot(x+i,80+Math.round(3*Math.sin(i/18*Math.PI)),ink);
    }
    function airport(){
      // Plane climbing over the glass terminal.
      for(let j=0;j<20;j++){
        const dy=Math.floor(j*.35);
        r(32+j,35-dy,2,1,'#e9ffff80');
        r(36+j,39-dy,2,1,'#e9ffff80');
      }
      const plane=[
        '                       nnnn',
        '                   nnnnaaan',
        '                nnnwwaaaan',
        '    rrr        nwwwaaaaann',
        '     rrr       nwwaaaann',
        '     rrrr     nwwaaann            nnnnnnn',
        '      rrrr   nwwaaann          nnnwwwwwwwnn',
        '      rrrrrnnwwwwwnnnnnnnnnnnnnwwwwwwbbbbwwn',
        '      rrwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwn',
        '    nnnwwwnnwnnwnnwnnwnnwnnwnnwnnwwwwwwwrrrn',
        '    nwwwwwwwwwwwwwwwwwwwwwwwwwwwwrrrrrrrrrn',
        '     nrrrrrrrrrrrrrwwwwwwwwrrrrrrrrrrraann',
        '    nwwnnnaaaaaaaaawwwwwwwnaaaaannnnnnnn',
        '   nwwn   nnnnnnnnwwwwwwwnnnnnnn',
        '   nnn          nwwwwwaann',
        '               nwwwwaaan',
        '             nnwwwwaann',
        '            nwwwwaann',
        '          nnnwwraann',
        '         nrrrrrann',
        '       nnrrrrann',
        '       nnnnnnn'
      ];
      const color={n:navy,w:pearl,a:'#9abcd1',b:blue,r:red};
      plane.forEach((row,j)=>[...row].forEach((v,k)=>{if(v!==' ')dot(50+k,19+j-Math.round(k*.21),color[v])}));
      // Control tower and antennae.
      r(23,11,1,16,navy);r(31,16,1,12,navy);r(20,16,7,1,slate);disk(23,10,1,red);
      wall(19,31,16,44,'#98a9af');r(22,33,3,33,pearl);r(28,33,2,30,blue);
      for(let i=0;i<5;i++){
        r(15+i,37+i,24-i*2,1,navy);r(16+i,37+i,22-i*2,1,slate);
      }
      box(14,26,26,12,navy);glass(15,27,24,8,false);
      for(let j=0;j<5;j++)r(17+j*5,27,1,9,navy);
      roof(11,21,32,5,6,sea);band(13,27,28,pearl,slate,navy);
      for(const x of [51,110]){
        r(x,39,2,15,slate);r(x,39,1,15,ivory);box(x-4,38,10,3,sand);
        for(let i=0;i<3;i++)r(x-3+i*3,39,2,1,pearl);
      }
      wall(8,54,123,40,'#b3c4c8');
      for(const x of [12,87]){
        box(x,62,40,26,slate);glass(x+1,63,38,24,false);
        for(let j=0;j<5;j++){
          const a=x+j*8;
          r(a,62,1,26,navy);r(a+1,63,1,24,'#c6eadc9a');
          line(a+2,74,a+6,70,'#f2ffff70');
          if(j%2)line(a+3,84,a+6,81,'#f2ffff93');
        }
        for(const y of [69,79])r(x,y,40,1,navy);
        band(x-1,87,42,pearl,stone,slate);
      }
      for(let i=0;i<128;i++){
        const y=45+Math.round(7*Math.sin(i*Math.PI/128));
        r(6+i,y,1,61-y,navy);r(6+i,y+1,1,58-y,blue);
        if(i%5===0)r(6+i,y+1,1,58-y,'#97c3c6');
        r(6+i,y+1,1,2,ivory);
      }
      band(5,60,130,pearl,'#c0d0ce',navy);
      for(const x of [8,48,88,128]){
        r(x,61,3,31,slate);r(x,62,2,29,pearl);r(x-1,89,5,4,navy);
      }
      box(48,49,44,14,navy);box(49,50,42,12,ivory,blue);
      label(52,53,'КАЗАНЬ',navy);
      box(52,64,35,29,navy);glass(54,65,31,10,true);r(68,65,2,10,navy);
      for(let i=0;i<3;i++)door(53+i*11,76,11,17);
      roof(47,70,45,5,6,sea);band(46,75,47,ivory,blue,navy);step(52,92,35);
      planter(19,90,16);planter(105,90,16);
    }
    function memoryPine(){
      // Fir boughs are layered from the base up, with dappled sun from the left.
      const shades=['#273247','#224851','#235b54','#337464','#599665','#8eb863','#c1cc73'];
      for(let j=0;j<6;j++){
        const a=53+roll(31),b=90+roll(3);
        line(70,80,a,b,ink,4);line(70,80,a,b,copper,2);
      }
      for(let j=0;j<59;j++){
        const d=Math.round(5+j*.05+Math.max(0,j-51)*.65),x=69+Math.round(Math.sin(j*.1)*1.5);
        r(x-d,j+33,d*2,1,ink);r(x-d+1,j+33,d*2-3,1,'#653746');
        r(x-d+2,j+33,d,1,'#955343');r(x-d+2,j+33,2,1,'#c37a49');
        if(roll(2)===1)dot(x-2+roll(5),j+33,ink);
      }
      line(66,70,49,55,ink,4);line(68,69,49,55,copper,2);
      line(73,67,92,52,ink,4);line(74,67,92,52,copper,2);
      for(let layer=5;layer>=0;layer--){
        const top=5+layer*8,w=9+layer*6,mid=70+(layer%2?1:-1);
        for(let j=0;j<=w;j++){
          const v=top+Math.floor(Math.pow(j/w,.78)*(12+layer*1.35));
          for(const s of [-1,1]){
            const a=mid+s*j,b=v+Math.floor(Math.sin(j*.55+s*layer)*1.8);
            const h=10+roll(4);
            r(a,b,1,h,shades[0]);r(a,b,1,h-2,shades[1]);
            r(a,b,1,6+roll(3),shades[2]);r(a,b,1,2+roll(3),shades[3]);
            if(j%4===0){
              r(a-1,b-1,3,2,shades[3]);r(a-1,b-2,2,2,shades[s<0?5:4]);
              if(s<0)dot(a-1,b-2,shades[6]);
              r(a,b+5,1,4,shades[2]);
              r(a,b+2,2,2,shades[4]);
            }else if(j%2===0)dot(a,b+4,shades[4]);
          }
        }
        const level=top+6;
        for(let j=0;j<4+layer;j++){
          const a=mid+roll(w)-Math.round(w*.5),b=level+roll(3)+Math.round(Math.abs(a-mid)*.75);
          r(a,b,3,2,shades[3]);r(a,b,2,1,shades[4]);
        }
      }
      // Painted heart plaque cut to the silhouette of the bark.
      const heart=['  #####   #####  ',' ####### ####### ','#################','#################','#################','#################',' ############### ',' ############### ','  #############  ','   ###########   ','    #########    ','     #######     ','      #####      ','       ###       ','        #        '];
      heart.forEach((row,j)=>[...row].forEach((v,k)=>{if(v==='#')r(61+k,65+j,3,3,wine)}));
      heart.forEach((row,j)=>[...row].forEach((v,k)=>{if(v==='#')dot(62+k,66+j,j<2?'#f98570':'#de3f53')}));
      r(66,69,9,2,pearl);r(69,70,3,7,pearl);r(65,68,1,2,'#ffb09c');dot(64,68,pearl);
      for(const x of [45,51,86,94]){
        const v=91+roll(3);r(x,v-3,6,4,spruce);r(x+1,v-4,3,4,'#699854');
        r(x+1,v-4,2,2,ivory);dot(x+2,v-3,gold);
      }
    }
    const assets={airport,pine:memoryPine,station,camp,moscow,yoshka,cabin,studio,home,pier};
    if(Object.hasOwn(assets,kind)){
      const shade=(x,w)=>{
        r(x+4,90,w-8,8,'#2c24472e');r(x,92,w,4,'#2c24471c');
        r(x+8,93,w-16,3,'#201e342b');
      };
      if(kind==='camp'){shade(3,41);shade(96,41)}
      else if(kind==='pine')shade(38,64);
      else shade(4,132);
      assets[kind]();
    }
    return tile;
  }
  return {
    draw(ctx,kind,x,y){
      if(!cache.has(kind))cache.set(kind,paint(kind));
      ctx.drawImage(cache.get(kind),Math.round(x)-70,Math.round(y)-100);
    }
  };
})();
