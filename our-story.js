(() => {
  const panel = document.createElement('dialog');
  panel.className = 'st-scene';
  document.body.append(panel);
  // The pillow, cheek, arm and quilt share the same baseline on both beds.
  function bedroom(canvas,girl){
    const c=canvas.getContext('2d');
    if(girl){c.translate(160,0);c.scale(-1,1)}
    const p=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)};
    const [dark,wall,shade,cloth,fold,edge]=girl?
      ['#291c36','#603950','#48304a','#994d68','#c87484','#ffa59a']:
      ['#101a32','#273b60','#1e2d4d','#315481','#4478a1','#84b4c6'];
    p(0,0,160,60,wall);
    for(let x=0;x<160;x+=8)p(x,0,1,55,shade+'88');
    p(90,1,57,34,dark);
    if(girl){
      p(92,3,53,30,'#302638');p(94,4,50,1,'#514058');p(96,31,2,1,'#ff8366');
    }else{
      p(92,3,53,30,'#142146');
      for(let i=0;i<17;i++)p(93+i*17%51+i%3,4+i*i%15,1,1,'#d4dafa');
      for(let i=0;i<7;i++){
        const y=13+i*5%11,x=93+7*i;
        p(x,y,7,33-y,'#36456a');p(x,y,7,1,'#95a7c7');
        for(let j=y+3;j<32;j+=4)p(x+2,j,2,2,(j+i)%3?'#ffc886':'#607295');
      }
      p(116,2,2,32,cloth);p(91,13,55,1,cloth);p(88,34,61,2,edge);
    }
    for(let i=0;i<16;i++){
      const x=4+i*10,y=Math.round(1+5*Math.abs(Math.sin(i*.42)));
      p(x-5,y,10,1,dark);p(x,y,1,3,'#cb7757');p(x-1,y+2,3,2,i%2?'#ffde90':'#ffa280');
    }
    // Lamp, headboard, mattress and angled pillow.
    p(0,43,23,17,dark);p(0,44,22,2,'#b5765e');p(10,31,2,12,'#ffc075');
    for(let i=0;i<8;i++)p(5-(i>>2),24+i,12+(i>>2)*2,1,i===7?'#ffe9b0':'#ed9357');
    p(24,22,6,38,dark);p(25,23,4,35,'#82505a');
    p(29,48,131,12,dark);p(30,49,130,7,'#b4a0b2');
    for(let j=0;j<34;j++){
      const y=28+Math.floor(j/4);
      p(30+j,y,1,49-y,'#bda7b7');p(30+j,y,1,11,'#ffebd4');
      if(j===5||j===6)p(30+j,y+6,1,4,'#ecd0bf');
    }
    const ink='#281a2c',skin='#ffbf99',shadow='#d78075',hair=girl?'#925036':'#552d2c',
          curl=girl?'#cf8152':'#844332',shine=girl?'#f2ad71':'#aa5c3c';
    function art(x,y,rows,colors){
      rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(colors[v])p(x+i,y+j,1,1,colors[v])}));
    }
    if(girl)for(let i=0;i<6;i++){
      p(32+i*3,27+i,10,14,ink);p(32+i*3,27+i,9,12,hair);
      p(32+i*3,34+i,4,2,curl);p(32+i*3,30+i,3,1,shine);
    }
    p(53,36,19,9,skin);p(56,37,23,13,girl?'#e98dad':'#fff4e9');
    art(40,19,[
      '      #######',
      '    ##ccccccc##',
      '  ##ccllccchhcc##',
      ' #hcccchhccccchhc#',
      ' #ccchhhhhhhccchhh#',
      '#hchhhchhhhhhchhh#',
      '#hhhhchhhhsSSSSSS#',
      '#hhhhhchhsSSSSSSS#',
      '#hhhhhhhsSSSS###SL#',
      '#hhhhhhhsSSSSSSSSL#',
      ' #hhhhhsSSSSS#WW#L#',
      ' #hhSSShSSSSSWBE#L#',
      ' #hhSsSSSSSSSWBBLSL#',
      '  #hhSSSSSSpppSSSSS#',
      '  #hhhssSSSSSSSSSL#',
      '   #hhhsSSSSSSSmm#',
      '    #hhsSSSSSSSSL#',
      '     #hssSSSSSSL#',
      '      ##sssssss#'
    ],{'#':ink,h:hair,c:curl,l:shine,s:shadow,S:skin,L:'#ffe1bf',p:'#f49782',W:'#fff8eb',E:ink,B:girl?'#774333':'#369de5',m:'#a14b51'});
    if(!girl)for(const [x,y] of [[40,22],[44,19],[50,18],[55,21],[40,27],[51,23]]){
      p(x,y,5,4,hair);p(x+1,y-1,3,2,curl);p(x+1,y,2,1,shine);
    }
    p(49,39,12,8,girl?'#e98dad':'#fff4e9');
    // Forearm coming up from the duvet, fingers around the lit screen.
    for(let j=0;j<10;j++){
      p(77-j,32+j,7,3,shadow);p(77-j,32+j,5,2,skin);
    }
    art(73,24,[
      '######',' #Laa#',' #Laa#',' #Laa#',' #Laa#','  #LaS#','  #LSS#','  #LSS#','  #LSS#','   ##SS','   SSSS'
    ],{'#':ink,L:'#c0ffff',a:'#516786',S:skin});
    for(let x=57;x<160;x++){
      const y= Math.round(39+11*Math.exp(-(x-57)/5)+2*Math.sin(x*.17)+2*Math.cos(x*.09));
      p(x,y,1,60-y,cloth);p(x,y,1,2,fold);p(x,y,1,1,edge);
      if(x%16<2)p(x,y+2,1,56-y,fold);
      if(x%16===2)p(x,y+2,1,56-y,shade+'73');
    }
    p(58,51,102,2,fold);p(58,57,102,3,shade);
  }
  function introChat(callback) {
    panel.classList.add('st-intro');
    panel.setAttribute('aria-label','Переписка с Серёжей');
    panel.innerHTML=`<article>
      <header><canvas width="20" height="20" aria-hidden="true"></canvas>
        <div>Серёжа <small>Петербург</small></div>
        <time datetime="2025-12-30">30 декабря 2025</time>
        <button class="st-skip">Пропустить</button>
      </header>
      <div class="st-rooms">
        <figure><canvas width="160" height="60"></canvas><figcaption>Санкт-Петербург</figcaption></figure>
        <figure><canvas width="160" height="60"></canvas><figcaption>Иркутск</figcaption></figure>
      </div>
      <div class="st-feed" role="log" aria-live="polite"></div>
      <footer><button class="st-next"><span></span><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 3l20 9-20 9 2-8 12-1-12-1z"/></svg></button></footer>
    </article>`;
    panel.querySelectorAll('figure canvas').forEach((canvas,i)=>bedroom(canvas,!!i));
    const avatar=panel.querySelector('canvas'), sprite=document.getElementById('st-sergey');
    const draw=()=>avatar.getContext('2d').drawImage(Journey.hero(sprite),6,1,20,20,0,0,20,20);
    if(sprite.naturalWidth)draw();else sprite.addEventListener('load',draw,{once:true});
    const feed=panel.querySelector('.st-feed'), next=panel.querySelector('.st-next');
    const status=panel.querySelector('small');
    const turns=[
      ['да, она)', 'а что такое, Таюша?'],
      ['Серёж, а что между нами?', null],
      ['кто мы друг другу?', 'мы с тобой парень и девушка'],
      ['я уже засыпаю, бусик ❤️', 'сладких снов'],
      ['розовых слонов 🐘', null]
    ];
    let step=0,timer;
    function bubble(text,mine){
      const el=document.createElement('div');
      el.className=mine?'st-out':'st-in';
      el.setAttribute('aria-label',(mine?'Вы: ':'Серёжа: ')+text);
      el.textContent=text;feed.append(el);
      feed.scrollTop=feed.scrollHeight;
    }
    function ready(){
      const done=step===turns.length;
      const text=done?'Начать 2026 год':turns[step][0];
      next.querySelector('span').textContent=text;
      next.setAttribute('aria-label',done?text:'Отправить: '+text);
      next.classList.toggle('st-finish',done);
      next.disabled=false;
      status.textContent='Петербург';
    }
    function close(){
      clearTimeout(timer);
      if(!panel.open)return;
      panel.close();callback();
    }
    next.onclick=()=>{
      if(next.disabled)return;
      if(step===turns.length)return close();
      const [mine,reply]=turns[step++];
      bubble(mine,true);
      if(!reply)return ready();
      next.disabled=true;
      status.textContent='печатает…';
      next.querySelector('span').textContent='Серёжа печатает…';
      timer=setTimeout(()=>{bubble(reply,false);ready()},step===3?1050:550);
    };
    panel.querySelector('.st-skip').onclick=close;
    panel.oncancel=e=>{e.preventDefault();close()};
    ready();panel.showModal();next.focus();
    bubble('ты не знаешь, где живёт Машуко?',true);
    bubble('наша вожатая?',false);
  }
  function show(month, callback) {
    if(panel.open)return;
    if(!month)return introChat(callback);
    panel.classList.remove('st-intro');
    panel.setAttribute('aria-label',month.subtitle);
    let at=0;
    const chat=[['Серёжа',month.lines[0]],['Тая',month.lines[1]]];
    panel.innerHTML=`<article><header><span>${month.when} 2026</span><button class="st-skip">К календарю</button></header>
    <div class="st-page"><div><small></small><h2></h2><p></p></div></div>
    <footer><div aria-live="polite"><strong></strong><p></p></div><button class="st-next"></button></footer></article>`;
    {
      const page=panel.querySelector('.st-page');
      page.querySelector('small').textContent=month.place;
      page.querySelector('h2').textContent=month.subtitle;
      page.querySelector('p').textContent=month.story;
      if(month.memories.length){
        const pic=document.createElement('img');
        pic.src='media/thumbs/'+(month.cover || month.memories[0].id)+'.jpg';
        pic.alt=month.memories.find(m=>m.id===month.cover)?.caption || month.memories[0].caption;
        page.append(pic);
      }
    }
    if(month?.monthIndex===3){
      const guest=document.createElement('img');
      guest.src=document.getElementById('st-flag').src;
      guest.className='st-guard';guest.alt='Тася в знамённой группе';
      panel.querySelector('header span').prepend(guest);
    }
    const next=panel.querySelector('.st-next');
    const paint=()=>{
      panel.querySelector('strong').textContent=chat[at][0];
      panel.querySelector('footer p').textContent=chat[at][1];
      next.textContent=at===chat.length-1?'К календарю':'Дальше  ›';
    };
    const close=()=>{if(panel.open){panel.close();callback()}};
    next.onclick=()=>++at<chat.length?paint():close();
    panel.querySelector('.st-skip').onclick=close;
    panel.oncancel=e=>{e.preventDefault();close()};
    paint();panel.showModal();next.focus();
  }
  window.addEventListener('keydown',e=>{
    if(!panel.open)return;
    e.stopImmediatePropagation();
    if(e.target.matches?.('.st-skip') && ['Enter',' '].includes(e.key))return;
    if(['Enter',' ','ArrowRight','e','Е','у'].includes(e.key)){
      e.preventDefault();if(!e.repeat)panel.querySelector('.st-next').click();
    }
  },true);
  window.STStory={show};
})();