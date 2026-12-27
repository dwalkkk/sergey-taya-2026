// The shore is a hard edge. All foot positions are on the promenade below it.
window.RouteWorld = (() => {
  const W=720,H=240, clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const palettes=[
    ['#21234f','#6565a0','#ffb19b','#544f84','#39396a','#514f87','#9991c3','#b2c4df','#8397b8','#dce8f6'],
    ['#4e679e','#acbddd','#ffe5c5','#777da1','#53587c','#6082ab','#a7c7d7','#dbe7ee','#99b1c9','#fff9ed'],
    ['#477fb3','#9ed8e0','#fff3cd','#7998a8','#516783','#49a2bb','#9ad7d0','#9cbd73','#739354','#cee792'],
    ['#3683ae','#76d3e2','#ffeaaa','#648ca4','#446783','#1e9fa8','#5bcfc3','#94c962','#669b58','#c8ed7e'],
    ['#38729f','#ffad8b','#ffe492','#9f6b83','#724c70','#bf7580','#edac81','#9cb957','#70894b','#cfda67'],
    ['#2d6ca8','#83d3f0','#ffefcc','#648cb0','#405f84','#187ca7','#52bfcd','#a7be60','#74905a','#e8d879'],
    ['#6c477c','#ef8b99','#ffcf98','#975673','#5e4066','#8c5580','#e18c93','#829f5c','#526c4e','#d1c668'],
    ['#20589b','#79c7e4','#fff1bb','#8894b0','#585b85','#4492bc','#7ccdd1','#a5c158','#6e9453','#e8dd75'],
    ['#242244','#805e8b','#ed8e85','#67466a','#413359','#594772','#ab6989','#97834f','#695844','#d8a75c'],
    ['#736ca8','#ffb28e','#ffdf9c','#ae7082','#6f4a66','#a8657b','#efa078','#d9974b','#a55f42','#ffc857'],
    ['#2a2348','#6f4776','#f88b82','#623d61','#402c53','#523961','#a95d76','#8c695a','#6a4b54','#ee9557'],
    ['#36255b','#e56476','#ffd289','#995076','#5d3c64','#ac5473','#ff9070','#d3c1cd','#a38fa8','#ffedd7']
  ];
  const buildings=['home','cabin','airport','camp','camp','pier','yoshka','moscow','station','yoshka','studio','home'];
  const seasons=['winter','winter','spring','spring','summer','summer','summer','summer','autumn','autumn','autumn','winter'];
  function rand(seed){return n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296*n)|0}
  const create=(w=W,h=H)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  function brush(c){
    const r=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(Math.round(x),Math.round(y),w,h)};
    const disk=(x,y,rx,ry,t)=>{for(let j=-ry;j<=ry;j++){const a=Math.round(rx*Math.sqrt(1-j*j/(ry*ry)));r(x-a,y+j,2*a+1,1,t)}};
    return [r,disk];
  }
  function landscape(i){
    const bg=create(),c=bg.getContext('2d'),[r,disk]=brush(c),rnd=rand(27+i*249);
    if(i===1||i===6){RouteRoom.draw(c,i);return bg}
    const [top,sky,haze,far,near,deep,sea,grass,shade,light]=palettes[i];
    const season=seasons[i],snow=season==='winter',night=[0,8,10,11].includes(i),wild=i>=3&&i<=5;
    const att=window.PixelSprites;
    const sunX=398+(i%3)*15;
    function gradient(y,h,...colors){
      const gr=c.createLinearGradient(0,y,0,y+h);
      colors.forEach((v,k)=>gr.addColorStop(k/(colors.length-1),v));
      c.fillStyle=gr;c.fillRect(0,y,W,h);
    }
    gradient(0,98,top,sky,haze);
    if(night)for(let k=0;k<155;k++){
      const x=rnd(W),y=rnd(61);r(x,y,1,1,k%3?'#fff5d998':'#fff4cf');
      if(k%17===0){r(x-1,y,3,1,'#ffecbb7d');r(x,y-1,1,3,'#fffadaaf')}
    }
    for(let k=4;k>0;k--)disk(sunX,61,13+k*6,13+k*6,'#ffe9b219');
    disk(sunX,61,night?11:14,night?11:14,'#fff6ce');
    if(i===0||i===8)disk(sunX+4,58,9,9,'#8674a6');
    for(let j=0;j<20;j++){
      const x=rnd(W),y=25+rnd(48),width=rnd(55)+22;
      for(let k=0;k<6;k++){
        const xx=x+rnd(width),w=6+rnd(22),h=rnd(8)+1;
        r(xx,y-h,w,h,night?'#ffd3c82c':'#fff7dd55');r(xx+3,y-h-2,w-5,2,'#fffce735');
      }
      r(x,y,width+5,1,'#fff2c7a6');r(x-6,y+3,width>>1,1,'#fff1c784');
    }
    for(let j=0;j<2;j++)for(let x=0;x<W;x++){
      const d=(wild?22:8)*(Math.sin(x*.022+j*3)+.42*Math.cos(x*.058)+.16*Math.sin(x*.145));
      const y=Math.floor(78+9*j+d+rnd(3));
      r(x,y,1,100-y,j?near:far);
      if(i===5&&y<64)r(x,y,1,Math.floor((64-y)*.38)+rnd(3),'#d0e3e3');
    }
    if(!wild){
      for(let x=0;x<W;){
        const w=10+rnd(18),h=8+rnd(17),y=99-h;
        r(x,y,w,h,near);r(x,y-2,w-2,2,near);r(x+1,y+1,w-4,h-1,far);
        if(rnd(4)===1)r(x+4,y-8,2,7,near);
        for(let a=2;a<w-3;a+=4)for(let b=y+3;b<98;b+=5)
          r(x+a,b,2,3,rnd(5)<2?(night?'#ffcd82':'#ffdba2'):near);
        x+=w+1;
      }
      for(const x of [72,327,503,601]){
        r(x-6,75,13,24,near);r(x-8,75,17,2,far);
        disk(x,73,6,6,near);r(x,58,1,12,near);r(x-1,62,3,1,haze);
        for(let k=0;k<3;k++)r(x-4+k*4,79,1,6,haze);
      }
    }else{
      for(let x=0;x<W;x+=3){
        const h=4+rnd(10);
        for(let k=0;k<h;k++)r(x-(k>>2),99-h+k,1+2*(k>>2),1,'#274c61');
      }
    }
    r(0,98,W,2,near);gradient(100,40,deep,sea,deep);
    for(let k=0;k<930;k++){
      const x=rnd(W),y=100+rnd(37);
      r(x,y,1+rnd(9),1,Math.abs(x-sunX)<rnd(30)?'#ffefbbad':k%4?'#ffe9d242':'#26214329');
    }
    if([0,2,6,7,9,10].includes(i))for(let x=307;x<680;x+=51){
      for(let a=-25;a<=25;a++){
        let y=103+Math.floor(a*a/70);
        r(x+a,101,1,y-100,near);
      }
      r(x-25,99,51,2,near);r(x-25,97,51,1,near);
      for(let k=-25;k<=25;k+=5)r(x+k,98,1,2,near);
      r(x-25,90,1,9,near);r(x-26,89,3,3,'#ffdd9e');
    }
    if(i===2||i===8)RouteTransport.draw(c,i);
    // Shore wall, ironwork, walkway inlaid with patterned pavers.
    r(0,130,W,110,grass);r(0,130,W,2,shade);r(0,132,W,1,light);
    if(!wild&&i!==2&&i!==8){
      r(0,121,W,2,'#483952');r(0,120,W,1,'#d7ad87');
      for(let x=0;x<W;x+=5)r(x,123,1,8,'#524057');
      for(let x=0;x<W;x+=40){
        r(x,119,5,14,'#483952');r(x,119,3,13,'#937478');r(x-1,117,7,3,'#675261');r(x-1,117,7,1,'#ffe1a0');
      }
    }
    for(let j=0;j<2400;j++){
      const x=rnd(W),y=134+rnd(108);
      r(x,y,1+rnd(4),1,j%2?shade+'64':light+'b0');
      if(!snow&&j%13===0){r(x,y,1,3,shade);r(x-1,y,3,1,j%3?'#fff5cb':'#ee92ac')}
    }
    const road=snow?['#8e93b1','#b5bbd1','#c4cce1','#d2d7e8']:wild?['#ac714c','#dd9863','#e8ac71','#f8c989']:['#97645c','#c68c75','#d9a080','#ecc096'];
    for(let x=0;x<W;x++){
      const a=lane(x,i),k=rnd(4);
      r(x,a-17-k,1,38+k+rnd(3),road[0]);r(x,a-16,1,35,road[1]);
      for(let y=a-15;y<a+18;y++){
        const row=Math.floor(y/6),col=Math.floor((x+row*7)/15);
        const t=(col*31+row*13)%11;
        if(y%6!==0&&(x+row*7)%15!==0)r(x,y,1,1,road[t<4?2:t<9?3:1]);
        if(rnd(28)===0)r(x,y,1,1,'#ffefd686');
      }
      r(x,a-17,1,1,road[3]);r(x,a+18,1,1,road[3]);
    }
    // Individual compositions put the player between the landmark and the keepsake.
    const buildingX=[232,239,216,265,185,225,230,220,202,215,221,228][i];
    for(const x of [30,107,571,639,693]){
      att.drawPineTree(c,x,144,2,season);
      att.drawRoundTree(c,x+26,148,1,season);
    }
    disk(buildingX,145,67,6,'#241e422e');
    window.RouteArt?.draw(c,buildings[i],buildingX,145);
    if(i===5)RouteArt.draw(c,'cabin',554,145);
    if(i===10||i===7)RouteArt.draw(c,i===10?'moscow':'studio',569,145);
    if(i===4)RouteArt.draw(c,'pine',427,153);
    for(const x of [82,150,300,525,653]) {
      if(x===300&&i===3||x===525&&[5,7,10].includes(i))continue;
      if(x===300||x===150||x===525)att.drawStreetlamp(c,x,150,1,0);
      else att.drawBench(c,x,149,1,false,0);
      att.drawBush(c,x-14,151,1,season);
    }
    if(![3,4,7,11].includes(i))att.drawBench(c,427,154,1,false,0);
    for(let x=0;x<W;x+=16+rnd(14)){
      if(x>303&&x<480)continue;
      if(snow)att.drawSnowMound(c,x,148+rnd(5),1);
      else att.drawFlowers(c,x,151+rnd(3),1,season);
    }
    // A close bank of foliage, deliberately kept below both characters' feet.
    for(let x=0;x<W;x+=10+rnd(19)){
      const y=222+rnd(19);
      att.drawBush(c,x,y,1+rnd(2),season);
      if(!snow)att.drawFlowers(c,x-7,y+3,1,season);
    }
    for(const x of [5,157,556,712])att.drawPineTree(c,x,246,1,season);
    if(night||i===6||i===9){
      r(0,130,W,110,night?'#21154743':'#c0415d18');
      for(const x of [150,300,525]){
        const gr=c.createRadialGradient(x,135,0,x,135,29);
        gr.addColorStop(0,'#ffce8080');gr.addColorStop(1,'#ffb34600');c.fillStyle=gr;c.fillRect(x-30,105,60,60);
      }
    }
    return bg;
  }
  function lane(x,i){return Math.round(177+6*Math.cos(x/62+i*.77)+2*Math.sin(x/26))}
  // Hand-placed props; the same drawings are used for the stamps in the travel book.
  function prop(c,i,x,y){
    c.save();c.translate(x,y);
    const [r,d]=brush(c),ink='#332238',white='#fff3d4',gold='#ffd46b',red='#d64354',mint='#6bdbbd';
    const box=(x,y,w,h,t)=>{r(x,y,w,h,ink);r(x+1,y+1,w-2,h-2,t)};
    const phone=()=>{
      box(-5,-16,10,16,'#637ba1');r(-3,-14,6,11,'#8de6ed');r(-2,-13,4,2,white);r(-1,-9,4,2,'#357eb0');r(-1,-2,2,1,white);
    };
    if(i===0||i===8)phone();
    if(i===1){
      for(const a of [-4,4]){d(a,-15,2,5,ink);d(a,-15,1,4,white)}
      d(0,-10,7,6,ink);d(0,-10,6,5,white);
      r(-3,-11,1,2,ink);r(3,-11,1,2,ink);r(-1,-9,2,1,red);
      box(-8,-7,16,8,'#ea7798');r(-6,-6,11,2,'#ffc4c7');r(-1,-4,2,3,gold);
    }
    if(i===2){
      for(let j=0;j<10;j++){r(-9+j,-13+j,20-j*2,2,ink);r(-8+j,-13+j,18-j*2,1,j%2?'#f1ae93':white)}
      for(const [x,y] of [[-5,-17],[0,-19],[6,-17],[-9,-13],[9,-13],[-3,-14],[4,-13],[-6,-10],[1,-10]]){
        d(x,y,3,3,'#9b3856');d(x,y-1,3,2,'#ff7090');r(x-1,y-2,2,2,'#ffd3c2');
      }
      r(-4,-5,9,2,red);r(-1,-3,3,3,'#417454');
    }
    if(i===3){
      r(-5,-38,3,39,ink);r(-4,-37,1,37,gold);d(-4,-39,2,2,gold);
      for(let k=0;k<19;k++){const a=Math.round(2*Math.sin(k*.3));r(k-2,-35+a,1,15,ink);r(k-2,-34+a,1,13,k<10?red:'#a92947');r(k-2,-23+a,1,1,gold)}
      r(4,-31,2,6,gold);r(2,-29,6,2,gold);
    }
    if(i===4){
      for(const a of [-4,4]){d(a,-10,6,6,ink);d(a,-10,5,5,red)}
      for(let k=0;k<9;k++){r(-9+k,-9+k,19-k*2,1,ink);r(-8+k,-9+k,17-k*2,1,red)}
      r(-4,-12,9,2,white);r(-1,-11,3,7,white);
    }
    if(i===5){
      for(let j=-15;j<=15;j++){
        const h=Math.max(2,Math.round(20-Math.abs(j+3)*1.5),12-Math.abs(j-7));
        r(j,-h,1,h,ink);r(j,1-h,1,h-2,j<-4||j>2&&j<7?'#d48855':'#925663');r(j,1-h,1,2,white);
      }
      r(-16,-2,34,2,'#4fc4bc');
    }
    if(i===6){
      box(-9,-14,18,13,'#c56294');r(-7,-12,14,9,'#f596b6');r(-11,-2,22,3,ink);r(-10,-2,20,1,white);
      r(-1,-10,2,5,white);r(1,-9,2,3,white);
    }
    if(i===7){
      box(-12,-27,25,28,'#b14b56');box(-10,-25,21,6,gold);r(-9,-18,14,17,'#61446a');r(6,-16,4,8,'#e1ad62');
      for(let a=-9;a<4;a+=4)r(a,-18,2,14,'#975074');
      r(7,-14,2,2,white);r(-3,-24,7,3,ink);r(0,-23,1,1,white);
    }
    if(i===9){
      d(0,-9,10,10,ink);d(0,-9,8,8,'#c4874d');d(0,-8,7,7,ink);d(0,-6,6,8,'#d7b086');
      for(let a of [-10,5]){box(a,-10,6,11,'#675065');r(a+2,-7,2,4,white)}
    }
    if(i===10){
      r(-12,-1,25,2,ink);box(-10,-11,21,10,red);d(0,-10,10,3,'#a52243');
      for(let k=-8;k<10;k+=4){r(k,-10,1,6,white);r(k,-18,1,6,gold);r(k,-19,2,3,'#fff0ad')}
      r(-9,-9,19,1,white);r(-9,-5,19,1,white);
    }
    if(i===11){
      for(let j=-33;j<=33;j++){
        const h=Math.max(3,Math.min(11,10-Math.round(Math.abs(j)*.15)),Math.min(18,26-Math.abs(j+4)));
        r(j,-h,1,h-2,ink);r(j,-h+1,1,h-5,'#eda82e');
        if(h>11)r(j,-h+2,1,h-10,j<-1?'#42607a':'#7199ab');
        r(j,-7,1,2,'#ffda65');
      }
      for(const a of [-21,21]){d(a,-4,6,6,ink);d(a,-4,3,3,'#a1a1b5');d(a,-4,2,2,ink)}
      r(26,-7,7,2,white);r(-33,-9,6,2,red);
    }
    c.restore();
  }
  const targets=[253,423,420,411,427,261,427,420,426,424,424,421];
  function build(i){
    const bg=landscape(i),ctx=bg.getContext('2d'),x=targets[i];
    const y=[3,4,5,7,11].includes(i)?153:146;
    if(i===0)PixelSprites.drawBench(ctx,x,154,1,false,0);
    if(i!==4&&i!==5)prop(ctx,i,x,y);
    return {bg,x,y,season:seasons[i],i};
  }
  function draw(c,map,cam,time,reduce){
    const {bg,i,x,y}=map;
    c.drawImage(bg,0,0);
    const [r,d]=brush(c);
    const t=reduce?0:time,win=seasons[i]==='winter';
    if(i!==1&&i!==6)for(let k=0;k<105;k++){
      const a=Math.round((k*131+Math.sin(k+t*.6)*8+W)%W),b=(k*43+Math.floor(t*(4+k%8)))%H;
      if(win)r(a,b,k%5===0?2:1,1,'#fffbf5bf');
      else if(k%3===0)r(a,b,2,1,seasons[i]==='autumn'?'#ffbf5fb0':'#fff4bfaa');
      if(a>314&&a<488&&i!==8&&i!==2&&!(i===4&&a>375)&&k%4===0){
        r(a,112+k%7,3,1,'rgba(255,244,198,'+(.34+.32*Math.sin(k+t*1.6))+')');
      }
    }
    if(i===9&&!reduce){
      for(let j=0;j<175;j++){
        const sx=(j*179+720-Math.floor(time*23)%720)%720,sy=(j*53+Math.floor(time*140))%240;
        r(sx,sy,1,3,'#e1faff59');r(sx-1,sy+3,1,2,'#ddeeff40');
        if(sy>=167&&sy<=194&&j%3===0)r(sx-2,sy+4,5,1,'#fff6dc88');
      }
    }
    if(cam===null)return;
    const tip=y-([17,21,23,42,90,34,16,29,18,22,21,22][i])-6+Math.round(2*Math.sin(3*t));
    for(let j=0;j<6;j++){
      r(x-6+j,tip+j,13-j*2,2,'#3f263c');r(x-5+j,tip+j,11-j*2,1,'#ffd25a');
    }
    r(x-5,tip-1,11,1,'#fff1c8');
  }
  return {W,H,lane,build,draw,prop,seasons,targets};
})();
