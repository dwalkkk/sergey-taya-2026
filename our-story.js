(() => {
  const panel = document.createElement('dialog');
  panel.className = 'st-scene';
  document.body.append(panel);
  const lines = [
    ['Серёжа','Таюш, ты ещё не спишь?'],
    ['Тася','нет, я тут. а ты чего не спишь?'],
    ['Серёжа','Всё думаю, как тебе это сказать. Лучше прямо напишу.'],
    ['Серёжа','Таюш, давай встречаться?'],
    ['Тася','давай, Серёж'],
    ['Серёжа','Теперь у меня самый лучший Новый год.']
  ];
  // Two rooms share a horizon. Each half is drawn at the same pixel scale.
  function room(canvas, girl) {
    canvas.width=160; canvas.height=83;
    const c=canvas.getContext('2d');
    c.imageSmoothingEnabled=false;
    const p=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const palette=girl?['#422842','#67415d','#91607a','#bc7a84','#efaaa0']:['#16213e','#26375c','#34547c','#487698','#81b6c4'];
    const [rim,wall,mid,light,hi]=palette;
    p(0,0,160,83,wall);
    for(let i=0;i<160;i+=7)p(i,0,1,80,rim+'44');
    const win=girl?91:11;
    p(win-3,4,64,43,rim);p(win,6,58,37,'#192547');
    for(let i=0;i<35;i++)p(win+(i*17)%57,7+(i*i*3)%25,1,1,i%3?'#a1cafa':'#fff4d8');
    for(let i=0;i<8;i++){
      const y=20+(i*13+(girl?5:1))%13;
      p(win+7*i,y,7,43-y,'#303a5e');p(win+7*i,y,7,1,'#b5cadc');
      for(let j=y+3;j<42;j+=4)p(win+7*i+2,j,2,2,j%3?'#ffcd87':'#67719b');
    }
    p(win+28,5,2,39,mid);p(win,17,58,2,mid);p(win-4,44,66,2,hi);
    for(let i=0;i<15;i++){
      const x=5+i*11,y=Math.round(3+5*Math.abs(Math.sin(i*.47)));
      p(x-5,y,11,1,rim);p(x,y,1,3,'#ec9c69');p(x-1,y+2,3,2,i%2?'#ffdf95':'#fdaf91');
    }
    const bx=girl?4:30,face=girl?39:121;
    p(bx,52,126,31,'#25192d');p(bx+2,54,122,22,'#ac7778');
    p(bx+3,56,120,18,hi);p(face-17,45,34,14,'#dc9e93');p(face-15,43,30,14,'#fff0d6');
    const sprite=document.getElementById(girl?'st-taya':'st-sergey');
    if(sprite.naturalWidth) c.drawImage(Journey.hero(sprite),5,32*(girl?1:2),22,17,face-11,37,22,17);
    const quilt=girl?bx+32:bx+2;
    p(face-7,50,14,7,girl?'#382f4d':'#242036');p(face-4,51,8,2,'#db9578');p(quilt,55,92,25,mid);p(quilt+3,53,86,3,light);p(quilt,78,92,3,rim);
    for(let i=0;i<7;i++){p(quilt+6+i*12,56,2,21,light);p(quilt+8+i*12,56,1,21,wall)}
    p(quilt,63,92,2,light);p(quilt,72,92,1,hi);
    const phone=girl?21:131;
    p(phone,47,7,11,'#211934');p(phone+1,48,5,8,'#a2e8ee');p(phone+2,49,3,3,'#fff9cd');
    p(phone-1,54,3,4,'#ffb188');
    const lightX=girl?142:16;
    p(lightX-12,59,25,24,'#362337');p(lightX-11,60,23,3,'#b97853');p(lightX-9,65,19,8,'#855351');p(lightX-1,67,3,2,'#ffcf7e');
    p(lightX,47,2,12,'#ffc075');p(lightX-5,57,12,2,'#da8351');
    for(let i=0;i<10;i++)p(lightX-6-(i>>2),37+i,13+(i>>2)*2,1,i===9?'#ffdd9e':'#f6a05d');
  }
  function show(month, callback) {
    if(panel.open)return;
    const intro=!month;
    let at=0;
    const chat=intro?lines:[['Серёжа',month.lines[0]],['Тася',month.lines[1]]];
    panel.innerHTML=`<article><header><span>${intro?'30 декабря 2025':month.when+' 2026'}</span><button class="st-skip">${intro?'Пропустить':'К календарю'}</button></header>
    ${intro?'<div class="st-rooms"><figure><canvas></canvas><figcaption>Санкт-Петербург</figcaption></figure><figure><canvas></canvas><figcaption>Иркутск</figcaption></figure></div>':
    '<div class="st-page"><div><small></small><h2></h2><p></p></div></div>'}
    <footer><div aria-live="polite"><strong></strong><p></p></div><button class="st-next"></button></footer></article>`;
    if(intro) panel.querySelectorAll('canvas').forEach((el,i)=>room(el,!!i));
    else {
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
      panel.querySelectorAll('figure').forEach((el,i)=>el.classList.toggle('speaking',chat[at][0]===(i?'Тася':'Серёжа')));
      next.textContent=at===chat.length-1?(intro?'Начать год':'К календарю'):'Дальше  ›';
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
    if(['Enter',' ','ArrowRight','e','Е','у'].includes(e.key)){
      e.preventDefault();if(!e.repeat)panel.querySelector('.st-next').click();
    }
  },true);
  window.STStory={show};
})();