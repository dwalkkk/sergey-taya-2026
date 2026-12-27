window.StoryRoute=(()=>{
  const el=document.getElementById('screen-route'),world=RouteWorld,chapters=ST_CHAPTERS;
  const key='st_promenade_1';
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const short=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const side=[
    ['1 ноября 2024 · «Звёздный»','Таюш, мы познакомились в «Орлёнке». Потом я уехал в Йошкар-Олу, ты в Иркутск. Больше года мы просто переписывались. А потом ты спросила про Машуко.'],
    ['Бусик','Ты зовёшь меня так, и я сразу знаю, что всё хорошо.'],
    ['Два вечера','Знаешь, что я делал, пока ты собирала вещи? Сгибал проволоку и приклеивал лепестки. А у машины долго держал букет за спиной.'],
    ['Снова «Орлёнок»','В «Звёздном» мы познакомились, а в «Солнечный» приехали уже вместе. Я всё ещё помню, как мы ждали результаты.'],
    ['В перерывах','Я думал, ты уже давно догадалась, почему я вечно хожу к одному и тому же дереву.'],
    ['Поменялись местами','У выхода в Казани я искал тебя в толпе. А в Иркутске моя очередь выйти и увидеть, как ты меня ждёшь.'],
    ['На рукавах','На моём мятном рукаве вышита твоя T с сердечком. На твоём шоколадном — моя S.'],
    ['Перед вспышкой','Я первый начинаю кривляться, ты вытягиваешь губы. Всё. Опять ни одного серьёзного кадра.'],
    ['В пути','Даже когда у тебя в поезде пропадает сеть, я всё равно тебе пишу. На станции всё придёт сразу.'],
    ['Когда идём рядом','Я иду слева и первым беру тебя за руку. А ты поправляешь кудри, когда они лезут мне в глаза.'],
    ['7 ноября','Смотрю на торт, а там я. Маленький. В колпачке. Таюша, как ты вообще это придумала?'],
    ['Последний поворот','Хочешь, придумаем продолжение? Пусть хоть сегодня на дороге не будет ни одного поворота к аэропорту.']
  ];
  el.innerHTML=`
    <canvas id="rt-world" aria-label="Прогулка. Нажми на предмет под стрелкой или иди к нему стрелками клавиатуры."></canvas>
    <div id="rt-top">
      <button id="rt-index"><span class="rt-book"></span><span>Маршрут <b></b></span></button>
      <div id="rt-place"><span></span><strong></strong></div>
      <div class="rt-tools">
        <button id="rt-audio" aria-label="Звук"><img src="media/sprites/ui/sound_on.png" alt=""></button>
        <button id="rt-home" aria-label="В меню"><img src="media/sprites/ui/arrow_left.png" alt=""></button>
      </div>
    </div>
    <div id="rt-bottom">
      <button id="rt-note" aria-label="Записка Серёжи"><span>✉</span> Записка</button>
      <button id="rt-walk" class="rt-hot"></button>
      <button id="rt-hug"><img src="media/sprites/ui/heart.png" alt=""> Обнять</button>
    </div>
    <div id="rt-layer" hidden></div>`;
  const $=s=>el.querySelector(s),layer=$('#rt-layer'),cv=$('#rt-world'),ctx=cv.getContext('2d');
  const keys=new Set(),cache=new Map();
  let api,save,i,ch,map,x,y,cam,frame=0,last=0,mode='walk',dir='down',moving=false,step=0,walk=null,action=null;
  let hug=0,cleanup,active=false,interrupted=null,clock=0,focus=null;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(key));
      if(data&&Number.isInteger(data.done)&&data.done>=0&&data.done<=12&&Number.isInteger(data.i)&&data.i>=0&&data.i<=Math.min(data.done,11))return data;
    }catch{}
    return {i:0,done:0};
  }
  function persist(){try{localStorage.setItem(key,JSON.stringify(save))}catch{}}
  function started(){try{return !!localStorage.getItem(key)}catch{return !!save}}
  function begin(){save=read();persist()}
  function reset(){save=null;interrupted=null;try{localStorage.removeItem(key)}catch{}}
  function leave(){
    active=false;cancelAnimationFrame(frame);frame=0;last=0;
    clear();keys.clear();walk=null;action=null;
  }
  function enter(links){
    api=links;active=true;save=save||read();
    for(let n=0;n<save.done;n++)if(!api.albums.has(n))api.unlock(n);
    scene(save.i);
    if(!frame)frame=requestAnimationFrame(loop);
  }
  function background(n){
    if(!cache.has(n))cache.set(n,world.build(n));
    return cache.get(n);
  }
  function travel(n){
    const from=i;
    scene(n);
    if(reduce.matches)return;
    const sheet=document.createElement('div');
    sheet.className='rt-transfer';
    sheet.innerHTML='<div><canvas width="400" height="215"></canvas><i></i><strong></strong></div>';
    sheet.querySelector('strong').textContent=short[n]+' · '+chapters[n].title;
    RouteAtlas.draw(sheet.querySelector('canvas'),save.done,n);
    el.append(sheet);
    const pin=sheet.querySelector('i');
    const [x0,y0]=RouteAtlas.points[from],[x1,y1]=RouteAtlas.points[n];
    const path=Array.from({length:25},(_,j)=>{
      const f=j/24;
      const a=x0+(x1-x0)*f+Math.sin(f*Math.PI)*(Math.abs(x1-x0)<30?(x0>200?24:-23):0);
      const b=y0+(y1-y0)*f+Math.sin(f*2*Math.PI)*4;
      return {left:a/4+'%',top:b/2.15+'%'};
    });
    pin.animate(path,{duration:840,delay:140,easing:'ease-in-out',fill:'both'});
    const fade=sheet.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.84},{opacity:0}],{duration:1480});
    fade.onfinish=()=>sheet.remove();
    sheet.onpointerdown=()=>sheet.remove();
  }
  function clear(){
    $('.rt-transfer')?.remove();
    if(typeof cleanup==='function')cleanup();
    cleanup=null;layer.replaceChildren();layer.hidden=true;mode='walk';
    el.classList.remove('rt-overlay','rt-speaking');
    keys.clear();walk=null;action=null;focus=null;
  }
  function scene(n){
    clear();i=n;ch=chapters[n];map=background(n);
    save.i=n;persist();hug=0;dir='down';moving=false;
    joined=false;
    x=map.x<320?354:326;y=world.lane(x,n);cam=x;
    $('#rt-hug').lastChild.textContent=apart()?' Сердечко':' Обнять';
    $('#rt-place span').textContent=ch.date+'   ·   '+String(i+1).padStart(2,'0')+'/12';
    $('#rt-place strong').textContent=ch.place;
    $('#rt-index b').textContent=save.done+'/12';
    $('#rt-note span').textContent=save.notes?.includes(i)?'✓':'✉';
    $('#rt-walk').textContent=(save.done>n?(n===11?'К финалу':'Дальше · '+short[n+1]):ch.goal)+'  ›';
    api.nature(map.season);
    if(!reduce.matches)cv.animate([{opacity:.25},{opacity:1}],{duration:420});
    refresh();
  }
  // At a distance the second voice belongs to the chat. He enters the
  // frame in Kazan, and again only after the station countdown.
  let joined=false;
  function apart(){return i===0||i===1||(i===8&&!joined)}
  function refresh(){
    const ratio=cv.clientWidth/Math.max(1,cv.clientHeight);
    const w=clamp(Math.round(ratio*240),340,720);
    if(cv.width!==w||cv.height!==240){cv.width=w;cv.height=240;ctx.imageSmoothingEnabled=false}
    const left=clamp(Math.round(cam-w/2),0,world.W-w);
    ctx.setTransform(1,0,0,1,-left,0);ctx.imageSmoothingEnabled=false;
    world.draw(ctx,map,left,clock,reduce.matches);
    if(!save.notes?.includes(i)){
      const nx=noteX(),ny=world.lane(nx,i)-3;
      ctx.fillStyle='#45264266';ctx.fillRect(nx-9,ny+3,19,3);
      ctx.fillStyle='#733644';ctx.fillRect(nx-8,ny-8,16,11);
      ctx.fillStyle='#ffeab9';ctx.fillRect(nx-7,ny-7,14,9);
      ctx.fillStyle='#d07b66';
      for(let j=0;j<7;j++){ctx.fillRect(nx-7+j,ny-7+Math.floor(j/1.5),2,1);ctx.fillRect(nx+5-j,ny-7+Math.floor(j/1.5),2,1)}
      ctx.fillStyle='#c13b52';ctx.fillRect(nx-1,ny-4,3,3);
      ctx.fillStyle='#fffcc5';const a=reduce.matches?0:Math.round(Math.sin(clock*3)*2);
      ctx.fillRect(nx+7,ny-14+a,1,7);ctx.fillRect(nx+5,ny-11+a,5,1);
    }
    const p=PixelSprites;
    const dx=hug?6:11;
    const k=moving?Math.floor(step/5)%4:0;
    for(const sign of [-1,1]){
      if(sign===-1&&apart())continue;
      const reunion=i===2&&!joined&&sign===-1;
      const a=reunion?map.x-10:Math.round(x+(apart()||i===2&&!joined?0:dx*sign)),b=reunion?world.lane(map.x-10,i):Math.round(y);
      ctx.fillStyle='#37203c47';ctx.fillRect(a-7,b-1,15,3);ctx.fillRect(a-5,b+2,11,1);
      const face=reunion?'left':hug&&!apart()?(sign===1?'left':'right'):dir;
      const stride=reunion?0:k;
      if(sign===1&&i===3&&document.getElementById('st-flag').naturalWidth){
        const row=['down','left','right','up'].indexOf(face);
        ctx.drawImage(document.getElementById('st-flag'),[0,1,0,3][k]*32,row*32,32,32,a-16,b-30,32,32);
      }else p.drawCharacter(ctx,sign===1?'dasha':'misha',a-8,b-23,1,stride,map.season,false,face,{t:clock});
    }
    const lift=hug?Math.round((1.7-hug)*8):0;
    if(hug||(!apart()&&(i!==2||joined)))p.drawPixelHeart(ctx,Math.round(x)-4,Math.round(y)-36-lift,1,'#f14669','#ffbdc3');
    if(hug&&apart())p.drawPixelHeart(ctx,Math.round(x)+6,Math.round(y)-32-lift*2,1,'#fe8390','#ffeff0');
    if(walk&&!action){
      ctx.fillStyle='#fff9cd';ctx.fillRect(walk.x-4,walk.y,9,1);ctx.fillRect(walk.x,walk.y-3,1,7);
    }
    cv.dataset.left=left;
  }
  function loop(now){
    if(!active)return;
    frame=requestAnimationFrame(loop);
    const dt=Math.min(.055,(now-(last||now))/1000);
    if(dt<.015&&last)return;
    last=now;clock+=dt;
    if(document.hidden||window.innerHeight>window.innerWidth||!document.getElementById('sound-settings-panel').classList.contains('hidden'))return;
    if(hug>0)hug=Math.max(0,hug-dt);
    const pressed=(a,b)=>+(keys.has(a)||keys.has(b));
    let vx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft');
    let vy=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
    moving=false;
    if(mode==='walk'&&!hug){
      if(vx||vy){walk=null;action=null}
      if(walk){vx=walk.x-x;vy=walk.y-y}
      const dist=Math.hypot(vx,vy),speed=dt*88;
      if(walk&&dist<=speed+.1){
        x=walk.x;y=walk.y;walk=null;dir='down';
        const fn=action;action=null;if(fn)fn();
      }else if(dist){
        moving=true;step+=speed;
        dir=Math.abs(vx)>Math.abs(vy)?(vx<0?'left':'right'):(vy<0?'up':'down');
        x=clamp(x+vx*speed/dist,26,world.W-26);
        y=clamp(y+vy*speed/dist,158,203);
      }
    }
    cam+=(x-cam)*(1-Math.exp(-7*dt));
    if(mode==='walk'||mode==='dialogue'||Math.abs(x-cam)>.25)refresh();
  }
  function go(){
    if(mode!=='walk')return;
    $('.rt-transfer')?.remove();
    hug=0;
    if(save.done>i){return advance()}
    approach();
  }
  function approach(){
    const target=(i===2&&!joined)?map.x-18:map.x+(map.x<x?23:-23);
    walk={x:target,y:world.lane(target,i)};
    action=()=>{
      dir=map.x<x?'left':'right';
      if(i===2){joined=true;hug=1.7}
      resume();
    };
  }
  function advance(){
    interrupted=null;api.sound('page');
    if(i===11)api.finale();else travel(i+1);
  }
  function mount(type,html){
    clear();mode=type;el.classList.add('rt-overlay');
    if(type==='dialogue')el.classList.add('rt-speaking');
    layer.innerHTML=html;layer.hidden=false;
    const back=$('.rt-back');if(back)back.onclick=clear;
  }
  const exit='<button class="rt-back" aria-label="Вернуться на прогулку">×</button>';
  function bind(fn){
    const btn=$('.rt-next');
    if(btn){btn.onclick=fn;focus=btn}
  }
  function talk(line,fn,more='Дальше ›'){
    const girl=line.who==='Тая';
    mount('dialogue',`<section class="rt-panel rt-talk" aria-live="polite">${exit}<canvas width="24" height="27"></canvas>
    <div><strong>${line.who}</strong><p></p></div><button class="rt-hot rt-next">${more}</button></section>`);
    $('.rt-talk p').textContent=line.text;
    if(apart()){
      $('.rt-talk').classList.add('rt-chat',girl?'rt-me':'rt-him');
      $('.rt-talk strong').textContent=girl?'Вы':'Серёжа';
    }else if(i!==2||joined){dir='down'}
    const face=$('.rt-talk canvas').getContext('2d');
    const src=document.getElementById(girl?(i===3?'st-flag':'st-taya'):'st-sergey');
    face.drawImage(Journey.hero(src),4,0,24,27,0,0,24,27);
    bind(()=>{api.sound('click');fn()});
  }
  function resume(){
    if(interrupted?.i===i)return interrupted.play();
    play(0);
  }
  function keep(fn){interrupted={i,play:fn}}
  function play(pos){
    keep(()=>play(pos));
    if(pos===ch.beats.length)return choice();
    const cut=[4,2,4,4,4,3,4,3,-1,4,4,-1][i];
    talk(ch.beats[pos],()=>pos+1===cut?game(cut):play(pos+1));
  }
  function game(cut){
    keep(()=>game(cut));
    mount('game','<div class="rt-challenge"><div id="rt-game"></div><button id="rt-pass">Пропустить задание ›</button></div>');
    let complete=false;
    function done(){if(complete||mode!=='game')return;complete=true;api.sound('confirm');
      if(cut<0){
        if(i===8){joined=true;hug=1.7;$('#rt-hug').lastChild.textContent=' Обнять'}
        finish();
      }else play(cut)}
    $('#rt-pass').onclick=done;
    cleanup=RouteGames.start(i,$('#rt-game'),done);
  }
  function choice(){
    keep(choice);
    mount('dialogue',`<section class="rt-panel rt-choice">${exit}<strong></strong><div><button></button><button></button></div></section>`);
    $('.rt-choice strong').textContent=ch.choice.prompt;
    $('.rt-choice div').querySelectorAll('button').forEach((btn,n)=>{
      const opt=ch.choice.options[n];btn.textContent=opt.label;
      btn.onclick=()=>{
        api.sound('click');
        const reply=()=>talk({who:'Серёжа',text:opt.reply},()=>i===8||i===11?game(-1):finish());
        keep(reply);reply();
      };
    });
  }
  function finish(){
    interrupted=null;
    if(i===save.done){save.done++;persist()}
    api.unlock(i);
    $('#rt-index b').textContent=save.done+'/12';
    $('#rt-walk').textContent=i===11?'К финалу ›':'Дальше · '+short[i+1]+' ›';
    const m=LOVE_DATA.months[i],cover=m.cover||m.memories[0]?.id;
    const img=cover?`<img alt="Открыть воспоминания" src="media/thumbs/${cover}.jpg">`:'<canvas width="38" height="48"></canvas>';
    mount('finish',`<section class="rt-panel rt-finish">${exit}
      <button class="rt-photo" title="Открыть календарь">${img}<span>${short[i]}</span></button>
      <div><small>${ch.date}  ·  ${i+1} / 12</small><h2>${ch.title}</h2><p></p>
      <div class="rt-actions"><button id="rt-album">${m.memories.length?'Фото и видео':'Календарь'}</button>
      <button class="rt-hot rt-next">${i===11?'Открыть финал':short[i+1]} ›</button></div></div></section>`);
    if(!cover){
      const ctx=$('.rt-photo canvas').getContext('2d');
      if(i===11){ctx.translate(19,15);ctx.scale(.53,.53);world.prop(ctx,i,0,24)}
      else world.prop(ctx,i,19,32);
    }
    $('.rt-finish p').textContent=ch.ending;
    $('.rt-photo').onclick=$('#rt-album').onclick=()=>api.album(i);
    bind(advance);
  }
  function noteX(){return map.x<320?491:179}
  function findNote(){
    if(save.notes?.includes(i))return note();
    hug=0;
    const nx=noteX();
    walk={x:nx,y:world.lane(nx,i)};
    action=note;
  }
  function note(){
    save.notes=Array.from(new Set([...(save.notes||[]),i]));
    persist();$('#rt-note span').textContent='✓';api.sound('page');
    const [title,text]=side[i];
    mount('note',`<section class="rt-panel rt-letter">${exit}<small>Записка от Серёжи</small><h2>${title}</h2><p>${text}</p><button class="rt-hot rt-next">Вернуться</button></section>`);
    bind(clear);
  }
  function index(){
    mount('index',`<section class="rt-panel rt-atlas">${exit}
      <header><h2>Наш маршрут</h2><span>${save.done} / 12</span><small>Письма · ${save.notes?.length||0}/12</small></header>
      <div id="rt-chapters"><canvas width="400" height="215"></canvas></div>
      <div class="rt-actions"><button id="rt-replay">30 декабря 2025</button><button id="rt-archive">Альбомы</button><button id="rt-extra">Свободная прогулка</button></div>
      </section>`);
    RouteAtlas.draw($("#rt-chapters canvas"),save.done,i);
    chapters.forEach((v,n)=>{
      const b=document.createElement('button');
      b.dataset.n=n;
      const [x,y]=RouteAtlas.points[n];
      b.style.left=(x/4)+'%';b.style.top=(y/2.15)+'%';
      b.title=v.title+' · '+v.place;b.setAttribute('aria-label',short[n]+' · '+b.title);
      b.textContent=(n<save.done?'✓ ':'')+short[n];
      b.disabled=n>save.done;
      b.classList.toggle('rt-now',n===i);
      b.classList.toggle('rt-done',n<save.done);

      b.onclick=()=>{interrupted=null;scene(n);if(n<save.done)approach()};
      $('#rt-chapters').append(b);
    });
    $('#rt-replay').onclick=()=>{clear();STStory.show(null,()=>{})};
    const albums=[...api.albums].sort((a,b)=>a-b);
    $('#rt-archive').disabled=!albums.length;
    $('#rt-archive').onclick=()=>api.album(albums.includes(i)?i:albums.at(-1));
    $('#rt-extra').onclick=api.freeWalk;
  }
  $('#rt-walk').onclick=go;
  $('#rt-index').onclick=index;
  $('#rt-note').onclick=findNote;
  $('#rt-home').onclick=apiCall('home');
  $('#rt-audio').onclick=apiCall('audio');
  function apiCall(method){return e=>api[method](e.currentTarget)}
  $('#rt-hug').onclick=()=>{walk=null;action=null;hug=1.7;api.sound('confirm')};
  cv.addEventListener('pointerdown',e=>{
    if(mode!=='walk'||!e.isPrimary)return;
    e.preventDefault();hug=0;
    const b=cv.getBoundingClientRect();
    const a=Math.round((e.clientX-b.left)*cv.width/b.width)+Number(cv.dataset.left);
    const z=Math.round((e.clientY-b.top)*240/b.height);
    if(Math.abs(a-noteX())<18&&Math.abs(z-world.lane(noteX(),i))<22)return findNote();
    if(Math.abs(a-map.x)<32&&z<=map.y+16)return approach();
    if(Math.abs(a-x)<25&&z>=y-32&&z<y+3){$('#rt-hug').click();return}
    walk={x:clamp(a,26,world.W-26),y:clamp(z,158,203)};action=null;
  });
  const control=/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/;
  window.addEventListener('keydown',e=>{
    if(!active||document.querySelector('dialog[open]')||!document.getElementById('sound-settings-panel').classList.contains('hidden'))return;
    if($('.rt-transfer')){$('.rt-transfer').remove();e.preventDefault();return}
    if(e.key==='Escape'){
      e.preventDefault();if(mode==='walk')index();else clear();return;
    }
    if(mode==='game')return;
    if(mode==='walk'&&control.test(e.code)){keys.add(e.code);e.preventDefault();return}
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    if(mode==='walk'&&e.code==='KeyE'&&Math.abs(x-noteX())<20){findNote();return}
    if($('.rt-choice')&&['1','2'].includes(e.key)){$('.rt-choice div').children[Number(e.key)-1].click();return}
    if(e.key==='Enter'||e.code==='Space'||e.code==='KeyE'){
      if(e.target.closest('button')&&e.target.matches(':focus-visible')&&e.code!=='KeyE'&&mode==='walk')return;
      e.preventDefault();if(mode==='walk')go();else focus?.click();
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>keys.clear());
  return {enter,leave,started,begin,reset};
})();
