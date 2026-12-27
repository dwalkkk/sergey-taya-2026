// A daydream after the last page of Taya and Sergey's diary.
// World units match the 32-pixel walking sprites. The horizon stays fixed as
// the viewport widens, so no portrait, phone or ultrawide crops the couple.
(() => {
  'use strict';
  const scenes = [
    {
      title:'Йошкар-Ола · Давай помечтаем',
      line:'Таюш, помнишь, как мы по вечерам играли в «Длинную дорогу»? А теперь глянь, на чём поедем!',
      reply:'Сесть в Lamborghini',
      alt:'Серёжа и Тая у золотистой Lamborghini на набережной Йошкар-Олы.'
    },
    {
      title:'Длинная дорога · В закат',
      line:'Знаешь, какой поворот я сейчас проехал? На аэропорт. В этот раз тебя не надо провожать.',
      reply:'А куда мы едем, бусик?',
      alt:'Машина едет вдоль воды. Солнце садится между холмами.'
    },
    {
      title:'У калитки · Поздний вечер',
      line:'Домой. Завтра проснёмся, и я смогу сказать «доброе утро» прямо тебе на ухо. Сладких снов, Таюша.',
      reply:'Розовых слонов',
      alt:'Серёжа и Тая у домика с тёплыми окнами. Над озером мерцают звёзды.'
    }
  ];
  const theme = `
    .epilogue-overlay{position:fixed;inset:0;box-sizing:border-box;width:100%;height:100%;
      max-width:none;max-height:none;padding:0;border:0;margin:0;color:#fff4dc;
      background:#1b172b;font:clamp(12px,min(2vw,3.8dvh),21px)/1.5 var(--font-pixel,monospace)}
    .epilogue-overlay[open]{display:grid;grid-template-rows:minmax(0,1fr) auto}
    .epilogue-overlay::backdrop{background:#1b172b}
    .epilogue-overlay canvas{display:block;width:100%;height:100%;image-rendering:pixelated}
    .epilogue-overlay button{align-self:center;cursor:pointer;touch-action:manipulation;
      color:inherit;background:#2e2744;font:inherit;border:2px solid #695777;
      box-shadow:0 3px #100e20;min-height:42px;padding:.4em .8em}
    .epilogue-overlay button:focus-visible{outline:2px solid #a6f2e5;outline-offset:3px}
    .epilogue-overlay button:active{transform:translateY(2px);box-shadow:none}
    .epilogue-overlay .drive-years{position:absolute;inset:0;z-index:2;display:grid;place-items:center;
      color:#ffcb86;background:#181325;font-size:1.75em;opacity:0;pointer-events:none}
    .epilogue-overlay .drive-years.visible{opacity:1;pointer-events:auto;transition:opacity .65s ease .55s}
    .epilogue-overlay .drive-top{position:absolute;z-index:1;top:max(10px,env(safe-area-inset-top));
      left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));
      display:flex;align-items:center;justify-content:space-between}
    .epilogue-overlay .drive-top button{width:42px;padding:0;font:24px/1 system-ui}
    .epilogue-overlay .drive-top span{padding:.35em .8em;background:#1a152dcf;border-left:3px solid #ffbd74;font-size:.86em}
    .epilogue-overlay .drive-foot{display:flex;align-items:center;justify-content:center;gap:1.1em;
      padding:.75em max(16px,env(safe-area-inset-right)) max(1em,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
      border-top:3px solid #cc8365;background:#211b33}
    .epilogue-overlay .drive-words{flex:1;max-width:39em;line-height:1.55}
    .epilogue-overlay .drive-words b{display:block;font-weight:400;color:#ffcb86}
    .epilogue-overlay .drive-actions{display:grid;justify-items:stretch;gap:.45em;flex:none}
    .epilogue-overlay .drive-actions nav{display:flex;gap:.5em;justify-content:center}
    .epilogue-overlay nav button{min-width:40px;padding:.25em .6em;min-height:36px;font-size:.8em}
    .epilogue-overlay button[aria-current=step]{border-color:#ffbe7b;color:#ffce86}
    .epilogue-overlay .drive-go{background:#ffcb80;border-color:#ffe8b1;color:#291c35}
    @media(max-width:600px) and (orientation:portrait){
      .epilogue-overlay .drive-foot{flex-direction:column;align-items:stretch}
    }
    @media(max-height:360px){
      .epilogue-overlay .drive-foot{gap:.65em;padding-top:.45em;padding-bottom:max(.45em,env(safe-area-inset-bottom))}
      .epilogue-overlay .drive-actions{gap:.25em}
      .epilogue-overlay .drive-go{min-height:34px}
      .epilogue-overlay nav button{min-height:30px}
    }`;

  let state;
  const round = Math.round;
  const mod = (x, n) => ((x % n) + n) % n;
  const wrap = (x, w, pad=32) => mod(x+pad,w+2*pad)-pad;
  const noise = i => mod(Math.sin(31.3*i+73)*1738.19,1);
  function paint(c, w, scene, sec) {
    const mid = Math.floor(w/2), night = scene===2, drive = scene===1;
    const distance = drive ? Math.floor(sec*85) : 0;
    const r=(x,y,width,height,color)=>{
      c.fillStyle=color;
      c.fillRect(round(x),round(y),round(width),round(height));
    };
    const dot=(x,y,col)=>r(x,y,1,1,col);
    const disc=(x,y,radius,col)=>{
      for(let j=-radius;j<=radius;j++){
        const d=Math.floor(Math.sqrt(radius*radius-j*j));
        r(x-d,y+j,2*d+1,1,col);
      }
    };
    const grad=(y,h,colors)=>{
      const fill=c.createLinearGradient(0,y,0,y+h);
      colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v));
      r(0,y,w,h,fill);
    };
    const sky=[
      ['#493879','#b95d8c','#fa9177','#ffd39a','#ffde97'],
      ['#292658','#8d457b','#ec6571','#ff994c','#ffc976'],
      ['#11162f','#202655','#41427a','#955382','#e98272']
    ];
    grad(0,103,sky[scene]);
    const sun=mid+(drive?68:-88);
    if(night){
      for(let i=1;i<w*.28;i++){
        const x=noise(i)*w,y=noise(i+300)*80;
        const hot=Math.sin(sec*1.4+i*2)>.78;
        if(hot && i%10===1){r(x-1,y,3,1,'#eed0ac');r(x,y-1,1,3,'#eed0ac')}
        dot(x,y,hot?'#fff5b4':'#aea4c5');
      }
      disc(sun,44,21,'#b3acfa0e');disc(sun,44,15,'#a584ff19');
      disc(sun,44,10,'#ffe7b0');disc(sun+4,41,9,'#303162');
    }else{
      const y=drive?80+Math.min(17,sec*.65):66;
      for(let i=4;i>0;i--)disc(sun,y,18+i*6,'#ffd9781c');
      disc(sun,y,18,'#fff5bd');
      for(let j=3;j<18;j+=4)r(sun-19,y+j,40,1,'#ffb665');
    }
    for(let i=0;i<Math.ceil(w/47);i++){
      const x=wrap(i*53+noise(i)*20-distance*.025-sec*.6,w,55),y=20+noise(i+30)*51;
      const col=night?'#644675':'#e17b89', light=night?'#995c83':'#ffb588';
      for(let j=0;j<6;j++){
        const span=round(8+noise(i+j)*21);
        r(x-span+j,y+j,span*2,1,j===5?light:col);
      }
      r(x-44,y+7,27,1,light);r(x+32,y+4,10,1,light);
    }
    // Two independently moving ridges and the last lights on the far bank.
    for(let x=0;x<w;x++){
      const a=x+distance*.043,b=x+distance*.11;
      const y=round(85+6*Math.sin(a*.051)+3*Math.sin(a*.12)+7*Math.cos(a*.023));
      const z=round(91+4*Math.sin(b*.043)+5*Math.cos(b*.083));
      r(x,y,1,103-y,night?'#493960':drive?'#bc5362':'#a35a79');
      r(x,z,1,103-z,night?'#242046':'#673f66');
      if(noise(Math.floor(b))>.92)dot(x,99,'#ffbf6a');
    }
    if(!scene){
      // Narrow gabled houses along the Bruges embankment.
      for(let x=-10;x<w+20;x+=17){
        const id=(x+10)/17;
        if(x>sun-45 && x<sun+36)continue;
        const top=round(69+noise(id)*14),tone=['#763856','#994656','#8c475b','#733f5b'][id%4];
        r(x,top,16,103-top,tone);r(x+13,top,3,103-top,'#562e52');
        for(let j=0;j<8;j++){
          r(x+j,top-j,16-2*j,2,'#4e3054');
          r(x+j+1,top-j+1,2,1,'#d67562');
        }
        r(x+7,top-5,2,3,'#ffb16a');
        for(let k=top+4;k<98;k+=6)for(let l=2;l<13;l+=4){
          r(x+l,k,2,3,noise(x+k+l)>.45?'#fdba6f':'#442c4e');
        }
        r(x,top+1,15,1,'#c66862');
        if(id%7===1){
          r(x+6,top-17,3,11,'#42264e');r(x+7,top-22,1,7,'#42264e');
          r(x+7,top-21,5,2,'#e8665e');
        }
      }
    }
    grad(103,46,night?['#805781','#272853','#212040']:['#e98872','#914f72','#43375e']);
    for(let i=0;i<w*.8;i++){
      const x=wrap(noise(i)*w+3*Math.sin(sec+i)-distance*.18,w,5),y=104+noise(i+400)*36;
      r(x,y,2+noise(i+710)*9,1,night?'#c8809d47':'#ffa9796b');
    }
    for(let j=0;j<36;j++){
      const len=(3+noise(j)*19)*(1+j*.018);
      r(sun-len/2+Math.sin(sec*2+j)*6,103+j,len,1,night?'#ffe9b068':j%3?'#ffd280':'#ffad62');
    }
    if(!night) {
      r(0,133,w,6,'#31203c');
      r(0,135,w,2,'#96535b');
      for(let i=-1;i<w/23+2;i++){
        const x=i*23-mod(distance*.84,23);
        r(x,119,4,14,'#482b46');r(x,119,1,14,'#c5635f');
        r(x+10,122,2,12,'#482b46');
      }
      r(0,118,w,3,'#452644');r(0,117,w,1,'#ffb372');
      r(0,126,w,1,'#633848');
      grad(139,41,['#60405b','#48334d','#231e37']);
      r(0,140,w,1,'#ffa477');
      for(let i=-1;i<w/57+2;i++)r(i*57-mod(distance,57),168,29,2,'#cc8c7f');
      for(let i=0;i<w/4;i++)r(wrap(noise(i)*w-distance,w,3),145+noise(i+4)*31,3,1,'#f3a38422');
      for(let i=-4;i<=4;i++){
        const x=mid+i*185-mod(distance*.83,185)+(drive?30:40);
        r(x,82,3,58,'#37203a');r(x,96,1,41,'#996267');
        r(x-2,133,7,7,'#33213f');r(x-4,83,11,3,'#33213f');r(x-5,73,13,2,'#33213f');
        r(x-3,75,9,8,'#542c46');r(x-2,75,7,7,'#ffbd68');r(x,75,3,6,'#fff1c3');
        for(let k=0;k<4;k++)r(x-4+k,72-k,11-2*k,1,'#38243d');
        disc(x+1,78,13,'#ffad5713');disc(x+1,78,8,'#ffc25225');
      }
    } else {
      r(0,137,w,43,'#202339');
      for(let j=0;j<w;j++)r(j,134+noise(j)*4,1,6,'#22223b');
      for(let j=0;j<230;j++)r(noise(j)*w,141+noise(j+55)*38,noise(j+81)*4,1,'#48405b');
      for(let i=0;i<Math.ceil(w/22);i++){
        const x=round(i*22+noise(i)*10);
        if(Math.abs(x-mid+65)>92)pine(x,141,round(46+noise(i+61)*65));
      }
      for(let x=0;x<w;x++){
        const d=x-mid;
        if(d>20 && d<156)continue;
        if(d>-95 && d<0)continue;
        r(x,130,1,2,'#483145');r(x,136,1,2,'#493149');
        if(x%8<4){
          r(x,127,1,15,'#35253e');r(x,127,1,1,'#855767');
          if(x%8===0)r(x,129,1,13,'#674052');
        }
      }
      house(mid+45,139);
      r(mid+25,129,3,20,'#603341');r(mid+20,124,13,9,'#342239');
      r(mid+20,123,12,2,'#d87767');r(mid+21,125,10,6,'#a0474c');
      r(mid+22,126,5,1,'#ffe4b9');r(mid+29,121,1,8,'#492440');r(mid+29,121,4,3,'#ec7568');
      for(let j=0;j<42;j++){
        r(mid+70-j*1.3,139+j,26+j*1.35,1,'#674857');
        dot(mid+74+noise(j)*14-j*.38,139+j,'#bb7770');
      }
      for(let j=0;j<35;j++){
        const x=noise(j)*w+6*Math.sin(sec+j),y=127+noise(j+101)*43+Math.cos(j+sec)*4;
        if(Math.sin(j+sec*1.4)>.1){
          disc(x,y,2,'#f8cb5536');dot(x,y,'#ffe9aa');
        }
      }
    }
    function pine(x,y,h){
      r(x-2,y-h+10,5,h-10,'#17192e');
      for(let j=0;j<h-10;j++){
        const span=round((.24+.07*Math.sin(j*.35))*j+noise(x+j)*3);
        r(x-span,y-h+j,span*2,1,'#17192e');
        r(x-span,y-h+j,noise(j)*5,1,'#393354');
      }
    }
    function house(x,y){
      r(x+54,y-79,10,28,'#542d40');r(x+53,y-79,12,4,'#a74e51');
      for(let i=0;i<5;i++){
        const f=mod(i*5+sec*3,25);
        r(x+55-f*.63+Math.sin(f*.4)*3,y-81-f,8+f*.23,4,'#d7b3bf4d');
      }
      r(x,y-48,86,48,'#281d32');
      for(let j=0;j<10;j++){
        r(x+1,y-47+j*4,84,3,'#653649');r(x+2,y-47+j*4,81,1,'#96504c');
      }
      for(let j=0;j<33;j++){
        r(x-8+j,y-49-j,102-2*j,1,'#241a35');
        r(x-5+j,y-49-j,95-2*j,1,j%5===0?'#914555':'#5f324c');
        r(x+j,y-52-j,2,2,'#ef8e67');
        if(j%5!==0)for(let k=0;k<8;k++){
          const tx=7*k+12+j%2;
          if(tx>j-4 && tx<86-j)dot(x+tx,y-49-j,'#894359');
        }
      }
      for(let j=0;j<25;j++){
        r(x+10+j,y-48-j,49-2*j,1,'#2f2039');
        if(j%4===0)r(x+12+j,y-48-j,45-2*j,1,'#4d2d42');
        r(x+9+j,y-49-j,3,2,'#d5735a');
        r(x+56-j,y-49-j,3,2,'#994851');
      }
      r(x+26,y-67,15,15,'#1f192c');r(x+25,y-53,17,2,'#b56350');
      r(x+28,y-65,11,11,'#ffd978');r(x+33,y-65,1,11,'#61324b');r(x+28,y-60,11,1,'#61324b');
      for(const wx of [x+9,x+60]){
        r(wx-2,y-35,20,24,'#342039');r(wx,y-33,16,19,'#ffb35a');r(wx,y-30,16,12,'#ffe8a0');
        r(wx+7,y-33,2,19,'#794356');r(wx,y-27,16,2,'#794356');r(wx-2,y-13,20,2,'#d3684f');
        disc(wx+8,y-25,18,'#ffb85715');
      }
      r(x+40,y-42,5,5,'#ffb35a');disc(x+42,y-39,11,'#ffb8571d');
      r(x+32,y-37,21,36,'#321f32');r(x+34,y-35,17,31,'#893e40');
      r(x+37,y-31,11,12,'#ffd684');r(x+36,y-14,2,2,'#ffda78');
      r(x+29,y-4,27,4,'#ac6154');r(x+26,y-1,33,3,'#613b50');
      r(x-6,y-45,97,2,'#281b35');
      for(let j=0;j<14;j++){
        r(x+j*7,y-43,2,3,j%2?'#ff8e72':'#ffce70');
        disc(x+j*7,y-42,4,'#ffbf6b20');
      }
    }
    function couple(center,feet){
      for(const [id,direction,x] of [['st-sergey',2,center-9],['st-taya',1,center+9]]){
        const actor=document.getElementById(id);
        if(!actor?.naturalWidth)continue;
        r(x-11,feet-1,22,3,'#1b142c94');
        c.drawImage(window.Journey?.hero?.(actor)||actor,0,direction*32,32,32,x-20,feet-39,40,40);
      }
      const lift=round(2*Math.sin(sec*2));
      ['01100110','11111111','11111111','01111110','00111100','00011000'].forEach((row,j)=>{
        for(let i=0;i<row.length;i++)if(row[i]==='1')dot(center+i-4,feet-45+lift+j,'#ff6d86');
      });
      dot(center-2,feet-44+lift,'#ffd6b1');
    }
    if(!night) {
      const offset=drive?round(Math.sin(sec*.52)*16):-32;
      car(mid+offset-71,161);
      if(!drive)couple(mid+73,161);
    }else couple(mid-30,154);

    function car(x,y){
      c.save();
      c.translate(x,y);
      const ink='#1a1629';
      // Body contours are successive horizontal scan lines from roof to sill.
      const bounds=[
        [56,82],[52,86],[49,89],[45,92],[42,95],[39,98],[36,101],
        [32,104],[28,107],[24,110],[20,113],[9,115],[4,119],[2,123],
        [2,127],[3,130],[4,133],[4,136],[5,138],[5,139],[4,140],[4,141],
        [4,142],[5,143],[5,143],[6,143],[6,142],[4,141],[4,142],[7,144],[14,144]
      ];
      r(1,-5,147,4,'#1b142b8f');r(17,-4,115,4,'#171227');
      bounds.forEach(([a,b],j)=>{
        r(a,-36+j,b-a,1,ink);
        const col=j<6?'#ffc04a':j<14?'#f7872b':j<20?'#ffbc27':j<24?'#ed7415':j<29?'#ce4c20':ink;
        r(a+2,-36+j,b-a-4,1,col);
        if(j<14)r(b-5,-36+j,4,1,'#ffe48e');
      });
      r(0,-29,26,2,ink);r(0,-30,24,1,'#ffe189');r(10,-27,4,3,ink);
      for(let j=0;j<10;j++){
        const a=53-j*2,b=82+3*j;
        r(a,-34+j,b-a,1,ink);
        if(j>0&&j<9){
          r(a+3,-34+j,b-a-6,1,j<4?'#5c526e':'#334258');
          r(62-j,-34+j,2,1,ink);r(82+j*3,-34+j,3,1,'#ffcf6a');
          r(73-j*2,-34+j,5,1,'#ac96a3');
        }
      }
      if(drive){
        disc(78,-29,3,'#291d31');disc(76,-26,4,'#291d31');
        disc(85,-29,3,'#241c2a');disc(84,-26,4,'#241c2a');
      }
      r(94,-27,7,3,ink);r(95,-27,5,1,'#ffe076');
      r(4,-22,14,4,ink);r(5,-21,10,2,'#ff4357');r(5,-21,6,1,'#ffb095');
      r(5,-15,14,4,ink);r(8,-13,8,1,'#77607a');
      for(let j=0;j<6;j++){
        r(33+j*2,-22+j,64-j*2,1,j<2?'#ffe269':'#ffa521');
        r(46+j,-21+j,12-j,1,'#663131');
        r(46+j,-20+j,8-j,1,'#2a192a');
        r(118+j*3,-22+j,9,1,ink);r(120+j*3,-22+j,5,1,'#fff6b8');
        r(129-j,-13+j,10+j,1,ink);
        r(58+j*5,-12-j,30-j*4,1,'#ffd64b');
      }
      r(54,-10,42,2,'#793329');r(42,-8,55,2,'#ef7f24');r(60,-20,7,1,'#843927');
      r(141,-14,2,1,'#fff7dd');
      for(const hub of [30,110]){
        disc(hub,-12,14,ink);
        disc(hub,-12,12,'#30283e');disc(hub,-12,11,ink);
        disc(hub,-12,8,'#c7a6a4');disc(hub,-12,7,'#34273f');
        for(let k=0;k<5;k++){
          const a=k*Math.PI*.4+distance*.06;
          for(let l=2;l<=7;l++){
            r(hub+l*Math.cos(a)-1,-12+l*Math.sin(a)-1,2,2,'#aa8d8a');
          }
        }
        disc(hub,-12,2,'#ffb336');
      }
      c.restore();
    }
  }
  function start(onExit,options={}) {
    if(state)return;
    const root=document.createElement('dialog');
    root.className='epilogue-overlay';
    root.setAttribute('aria-label','В закат вдвоём');
    root.innerHTML=`
      <style>${theme}</style>
      <div class="drive-years" aria-live="polite"></div>
      <canvas width="448" height="180" role="img"></canvas>
      <div class="drive-top"><span></span><button aria-label="Закрыть">×</button></div>
      <div class="drive-foot">
        <div class="drive-words" aria-live="polite"><b>Серёжа</b><span></span></div>
        <div class="drive-actions">
          <nav aria-label="Сцены"></nav>
          <button class="drive-go"></button>
        </div>
      </div>`;
    const canvas=root.querySelector('canvas'), ctx=canvas.getContext('2d');
    const next=root.querySelector('.drive-go'),nav=root.querySelector('nav');
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let scene=0, begin=0, last=-Infinity;
    const signal=new AbortController();
    const st=state={root,signal,raf:0,focus:document.activeElement};
    window.__mdEpilogueOpen=true;
    function frame(time){
      if(state!==st)return;
      if(time-last>1000/30){
        const width=Math.max(320,Math.min(960,round(180*canvas.clientWidth/Math.max(1,canvas.clientHeight))));
        if(canvas.width!==width)canvas.width=width;
        ctx.imageSmoothingEnabled=false;
        paint(ctx,width,scene,motion.matches?0:(time-begin)/1000);
        last=time;
      }
      st.raf=requestAnimationFrame(frame);
    }
    function exit(farm){
      if(state!==st)return;
      stop();
      if(farm&&options.onContinueToFarm)options.onContinueToFarm();
      else onExit?.(farm);
    }
    function select(i){
      if(st.leaving||i<0||i>=scenes.length)return;
      scene=i;begin=performance.now();last=-Infinity;
      const item=scenes[i];
      root.querySelector('.drive-top span').textContent=item.title;
      canvas.setAttribute('aria-label',item.alt);
      root.querySelector('.drive-words span').textContent=item.line;
      next.textContent=item.reply;
      next.setAttribute('aria-label',i===2?item.reply+' · На дачу':item.reply);
      Array.from(nav.children).forEach((el,j)=>el.setAttribute('aria-current',j===i?'step':'false'));
    }
    function advance(){
      if(st.leaving)return;
      if(scene<scenes.length-1)return select(scene+1);
      if(motion.matches)return exit(true);
      st.leaving=true;
      root.querySelector('.drive-words b').textContent='Тая';
      root.querySelector('.drive-words span').textContent='Розовых слонов, бусик.';
      const years=root.querySelector('.drive-years');
      years.textContent='Через 60 лет';
      years.classList.add('visible');
      st.timer=setTimeout(()=>exit(true),1800);
    }
    scenes.forEach((s,i)=>{
      const b=document.createElement('button');
      b.textContent=i+1;
      b.setAttribute('aria-label','Сцена '+(i+1)+': '+s.title);
      b.addEventListener('click',()=>select(i));
      nav.append(b);
    });
    next.addEventListener('click',advance);
    root.querySelector('.drive-top button').onclick=()=>exit(false);
    root.oncancel=e=>{e.preventDefault();exit(false)};
    window.addEventListener('keydown',e=>{
      if(state!==st)return;
      e.stopImmediatePropagation();
      if(e.altKey||e.ctrlKey||e.metaKey||e.key==='Tab')return;
      if(['Enter',' '].includes(e.key)&&document.activeElement?.tagName==='BUTTON'){
        if(e.repeat)e.preventDefault();
        return;
      }
      e.preventDefault();
      if(e.repeat)return;
      if(e.key==='Escape')exit(false);
      else if(['ArrowRight','Enter',' '].includes(e.key))advance();
      else if(e.key==='ArrowLeft')select(scene-1);
      else if(/^[123]$/.test(e.key))select(+e.key-1);
    },{capture:true,signal:signal.signal});
    document.body.append(root);
    select(0);
    root.showModal();
    next.focus({preventScroll:true});
    frame(begin);
  }
  function stop(){
    if(!state)return;
    const old=state;
    state=null;
    window.__mdEpilogueOpen=false;
    clearTimeout(old.timer);
    old.signal.abort();
    cancelAnimationFrame(old.raf);
    old.root.close();old.root.remove();
    if(old.focus?.isConnected)old.focus.focus({preventScroll:true});
  }
  window.Epilogue={start,stop,isOpen:()=>Boolean(state)};
})();
