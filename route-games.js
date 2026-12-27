// Short touch and keyboard interludes. Each scene is frozen until the player acts.
window.RouteGames=(()=>{
  const games=[
    ['Соедини два города','Включи три огонька между окнами.','Теперь можно звонить.',3],
    ['Кто спрятался в подарке?','Тяни за бегунок или нажимай на него.','Вот он, розовый нос!',3],
    ['Букет для Таи','Собери все девять цветов.','Два вечера работы. Ни капли воды.',9],
    ['Результаты отбора','Найди вас двоих в списке.','Вас обоих взяли!',2],
    ['Сердце на дереве','Закрась обе половинки и поставь букву.','Теперь у Таи есть своё дерево.',3],
    ['Байкал в объективе','Наведи рамку на скалу с флажком.','Ольхон попал в кадр.',1],
    ['Ещё пять минут','Устройся поудобнее.','Можно досматривать.',3],
    ['Три кадра на двоих','Выбирай позу для каждого кадра.','По полоске каждому.',3],
    ['До встречи четыре минуты','Нажимай цифры от четырёх до одного.','Первый вагон у платформы.',4],
    ['Вместе в наушниках','Найди две одинаковые звуковые волны.','Слышишь? Теперь мы на одной волне.',1],
    ['Загадай желание','Задуй свечи на торте.','С днём рождения, бусик!',4],
    ['Дорога на закат','Выбирай, что взять с собой.','Можем ехать, Таюш.',3]
  ];
  const ink='#241a37',ivory='#fff2cd',gold='#ffcc65',rose='#ff7985',red='#c43e60',blue='#6fcde2',mint='#8bd8b3';
  const pct=(n,total)=>(n*100/total)+'%';
  function start(i,host,done){
    const [title,hint,result,total]=games[i];
    const game=document.createElement('section');
    game.className='route-game';
    game.innerHTML='<div class="rg-title"><span></span><span class="rg-count"></span></div><div class="rg-picture"><canvas width="216" height="72" aria-hidden="true"></canvas></div><div class="rg-footer"></div>';
    host.replaceChildren(game);
    const picture=game.querySelector('.rg-picture'),foot=game.querySelector('.rg-footer'),canvas=game.querySelector('canvas'),ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    game.querySelector('.rg-title span').textContent=title;
    game.setAttribute('aria-label',title);
    game.setAttribute('role','group');
    const note=document.createElement('span');
    note.className='rg-note';note.setAttribute('role','status');
    let step=0,stopped=false,frame=0,selected=-1,dragX=null;
    const picked=new Set(),poses=[];
    const rect=(x,y,w,h,t)=>{ctx.fillStyle=t;ctx.fillRect(Math.round(x),Math.round(y),w,h)};
    function line(x,y,a,b,t,n=1){
      const size=Math.max(Math.abs(x-a),Math.abs(y-b),1);
      for(let j=0;j<=size;j++)rect(x+(a-x)*j/size,y+(b-y)*j/size,n,n,t);
    }
    function disk(x,y,a,b,t){
      for(let j=-b;j<=b;j++){const v=Math.round(a*Math.sqrt(1-j*j/(b*b)));rect(x-v,y+j,2*v+1,1,t)}
    }
    function box(x,y,w,h,t){rect(x,y,w,h,ink);rect(x+1,y+1,w-2,h-2,t)}
    function glint(x,y,t=ivory){rect(x-2,y,5,1,t);rect(x,y-2,1,5,t)}
    function heart(x,y,s,left=rose,right=rose){
      [6,8,10,10,8,6,4,2].forEach((w,k)=>{
        const gap=k===0?2:k===1?1:0;
        rect(x-(w/2+gap)*s,y+k*s,w/2*s,s,left);rect(x+gap*s,y+k*s,w/2*s,s,right);
      });
    }
    function sky(t='#272447',base='#c08187'){
      const g=ctx.createLinearGradient(0,0,0,72);g.addColorStop(0,t);g.addColorStop(1,base);
      rect(0,0,216,72,g);
      for(let k=0;k<34;k++)rect((k*89+11)%216,3+(k*k*3)%48,1,1,k%2?'#ffffff66':'#ffe6b7aa');
      for(const x of [11,76,151,204])glint(x,6+x%31,'#ffecb68c');
    }
    function city(){
      for(let j=0;j<24;j++){
        const y=43+(j*13%19);rect(j*10,y,10,72-y,'#3f375a');
        for(let k=y+3;k<69;k+=6)rect(j*10+3,k,2,2,k%3?'#edaf79':'#77658d');
      }
    }
    function face(x,y,girl,side=false){
      const el=document.getElementById(girl?'st-taya':'st-sergey');
      if(el?.naturalWidth){
        const src=window.Journey?.hero(el)||el;
        ctx.drawImage(src,0,side?(girl?32:64):0,32,20,x-16,y-10,32,20);
      }else{disk(x,y,7,8,girl?'#d18b57':'#774032');disk(x,y+2,5,4,'#ffba98')}
    }
    function btn(label,fn,at,look='',primary=true){
      const b=document.createElement('button');b.type='button';
      if(primary)b.dataset.play='';
      b.className=look;
      if(look.includes('rg-hit'))b.setAttribute('aria-label',label);else b.textContent=label;
      if(at){
        const [x,y,w,h]=at;
        Object.assign(b.style,{left:pct(x,216),top:pct(y,72),width:pct(w,216),height:pct(h,72)});
        picture.append(b);
      }else foot.append(b);
      b.onclick=e=>{e.stopPropagation();if(!stopped)fn()};
      return b;
    }
    function key(e){
      if(stopped)return;
      if(!['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Enter',' '].includes(e.key))return;
      e.stopPropagation();e.preventDefault();
      if(e.repeat)return;
      const buttons=[...game.querySelectorAll('button:enabled')];
      const n=buttons.indexOf(document.activeElement);
      if(e.key===' '||e.key==='Enter'){buttons[Math.max(0,n)]?.click();return}
      buttons[(n+buttons.length+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1))%buttons.length]?.focus({preventScroll:true});
    }
    function cleanup(){stopped=true;game.removeEventListener('keydown',key);game.remove()}
    function advance(n){if(n!==undefined)picked.add(n);step++;paint()}
    function paint(msg=''){
      if(stopped)return;
      const finished=step===total;
      picture.querySelectorAll('button').forEach(el=>el.remove());
      foot.replaceChildren(note);note.textContent=finished?result:msg||hint;
      game.querySelector('.rg-count').textContent=step+' / '+total;
      sky();
      if(i===0){
        city();
        for(const x of [10,171]){
          box(x,13,35,43,'#79535b');box(x+3,16,29,37,'#e6986f');rect(x+6,19,23,29,ivory);rect(x+2,47,31,5,'#aa5965');
          face(x+17,35,x>100,true);rect(x-4,51,43,4,ink);rect(x-3,51,41,2,'#b5bad7');
        }
        const path=[[44,32],[67,23],[108,36],[149,23],[171,32]];
        for(let j=1;j<path.length;j++)line(...path[j-1],...path[j],finished?gold:'#78658a',2);
        for(let j=0;j<3;j++){
          const [x,y]=path[j+1];disk(x,y,9,9,ink);disk(x,y,7,7,picked.has(j)?gold:'#8b77ab');
          glint(x,y);if(!picked.has(j))btn('Огонёк '+(j+1),()=>advance(j),[x,y,29,28],'rg-hit');
        }
        if(finished)heart(108,11,1);
      }
      if(i===1){
        sky('#503953','#bd7183');
        disk(108,59,61,9,'#592f50');disk(108,39,58,27,'#f8aec2');disk(108,39,53,24,'#ae476b');
        for(const x of [98,118]){disk(x,23,6,14,ivory);disk(x,23,3,11,'#ffb8bf')}
        disk(108,51,19,13,ivory);disk(108,34,21,15,ivory);
        for(const x of [100,116]){disk(x,33,2,2,ink);rect(x,32,1,1,'#fff')}
        rect(105,37,6,2,rose);rect(106,39,4,1,rose);rect(107,40,2,2,ink);
        rect(104,42,3,1,ink);rect(109,42,3,1,ink);
        disk(91,49,6,6,'#ffdfce');disk(125,49,6,6,'#ffdfce');
        if(!finished){
          const dx=62+step*32;
          for(let j=dx;j<161;j++){
            const radius=Math.round(23*Math.sqrt(Math.max(0,1-((j-108)/54)**2)));
            rect(j,37-radius,1,2*radius,'#e87395');
          }
          for(let k=dx;k<153;k+=4)rect(k,34+k%3,3,3,ivory);
          box(dx-5,28,12,16,gold);box(dx-2,30,6,6,'#bb5d53');
          const tab=btn('Расстегнуть молнию',()=>advance(),[dx,35,30,36],'rg-hit');
          tab.style.touchAction='none';
          tab.onpointerdown=e=>{dragX=e.clientX;tab.setPointerCapture(e.pointerId)};
          tab.onpointerup=e=>{
            if(dragX===null)return;
            const move=(e.clientX-dragX)*216/picture.clientWidth;dragX=null;
            if(move>15){step=Math.min(total,step+Math.max(1,Math.round(move/32)));paint()}
          };
        }else{glint(75,26);glint(136,39)}
      }
      if(i===2){
        sky('#32375d','#7a506c');
        for(let j=0;j<9;j++){
          if(picked.has(j)&&!finished){glint(23+j%5*41,j<5?18:49,gold);continue}
          const x=picked.has(j)?84+(j%3)*20+Math.floor(j/3)*4:23+j%5*41;
          const y=picked.has(j)?14+Math.floor(j/3)*13:j<5?18:49;
          line(x,y,picked.has(j)?108:x,y+(picked.has(j)?48-y:13),mint,2);
          disk(x-3,y+10,4,2,'#62996c');
          for(const [a,b] of [[4,-4],[-4,-4],[5,3],[-5,3],[0,6]]){
            disk(x+a,y+b,4,4,red);disk(x+a,y+b-1,4,3,j%2?'#ff8eaf':'#ffc4c5');
          }
          disk(x,y,3,3,gold);
          if(!picked.has(j)&&!finished)btn('Цветок '+(j+1),()=>advance(j),[x,y,33,28],'rg-hit');
        }
        if(finished){rect(100,48,17,5,rose);rect(106,51,5,12,'#ebb391');glint(61,26);glint(155,30)}
      }
      if(i===3){
        sky('#4c7094','#fdd47b');rect(0,50,216,22,'#476356');
        for(let x=14;x<=196;x+=178){rect(x,9,2,51,ink);rect(x+2,10,14,12,red);rect(x+2,10,14,2,gold);disk(x+1,8,2,2,gold)}
        for(let j=0;j<3;j++){
          const x=52+j*56;
          box(x-12,31,24,18,'#fff4d8');line(x-9,32,x+9,48,red,4);
          if(j===2){
            disk(x,20,6,6,'#693e3b');disk(x,25,7,7,'#884e40');disk(x,26,5,5,'#ffcb9d');
            rect(x-3,25,2,2,ink);rect(x+2,25,2,2,ink);rect(x-1,29,3,1,'#cf6562');
            rect(x-4,20,6,2,'#ac6542');rect(x-3,31,6,2,'#e39876');
          }
          else face(x,22,j===0);
          if(picked.has(j))glint(x,9,gold);
          const b=btn(['Тая','Серёжа','Участница'][j],()=>{
            if(j===2){note.textContent='Ищи ваши имена рядом.';return}
            advance(j);
          },[x,57,51,17],picked.has(j)?'rg-selected':'',j!==2);
          b.disabled=finished||picked.has(j);
        }
      }
      if(i===4){
        sky('#3d756a','#ffd886');
        for(let x=0;x<216;x+=6){disk(x,60+x%9,8,10,x%4?'#355d50':'#568956');glint(x,57+(x*7%13))}
        rect(70,0,76,72,'#71483d');
        for(let x=71;x<145;x+=6){rect(x,0,2,72,'#855442');rect(x+1,x%27,1,24,'#563534')}
        heart(108,12,6,picked.has(0)?red:'#432738',picked.has(1)?red:'#432738');
        for(let j=0;j<2;j++)if(!picked.has(j))btn(j?'Правая половинка':'Левая половинка',()=>advance(j),[j?125:91,33,33,44],'rg-hit');
        if(step===2)btn('Т',()=>advance(),[108,34,22,22]);
        if(finished){rect(98,24,20,4,ivory);rect(106,26,4,18,ivory);glint(91,21);glint(124,29)}
      }
      if(i===5){
        sky('#4cabe2','#ffecbb');rect(0,32,216,40,'#2b8ab1');rect(0,34,216,7,'#6dcacc');
        for(let x=0;x<216;x++)rect(x,31-Math.round(4*Math.sin(x*.15)),1,7,'#4e8ca4');
        for(let k=0;k<76;k++)rect(k*59%216,40+k*k%31,2+k%4,1,'#a2e3ec88');
        for(let x=129;x<185;x++){
          const h=7+Math.round(26*(1-Math.abs(156-x)/29))+Math.round(Math.sin(x*.7));
          rect(x,53-h,1,h,'#684d54');rect(x,52-h,1,Math.floor(h*.55),'#b88460');rect(x,51-h,1,3,'#ebc577');
        }
        rect(156,9,1,13,ink);rect(157,9,8,5,red);
        const mid=60+frame*32;
        for(const x of [mid-31,mid+30])for(const y of [6,62]){
          const c=frame===3?gold:ivory;rect(x,y,x<mid?8:-8,2,c);rect(x,y,2,y===6?8:-8,c);
        }
        glint(mid,34,ivory);
        if(!finished){
          note.textContent=frame===3?'Скала в центре.':hint;
          if(frame<3)btn('Вправо',()=>{frame++;paint()});
          else btn('Снять',()=>advance());
          if(frame>0)btn('Влево',()=>{frame--;paint()},null,'',false);
        }
      }
      if(i===6){
        sky('#513452',picked.has(0)?'#e785a2':'#825575');
        box(70,7,76,45,'#2c2345');city();rect(107,7,2,43,'#976789');
        rect(0,49,216,23,'#a5628e');rect(0,50,216,4,'#c67b94');
        rect(30,31,2,18,gold);rect(24,46,15,3,gold);
        if(picked.has(0))disk(31,27,19,17,'#ffb16d55');
        for(let k=0;k<13;k++)rect(23-(k>>2),19+k,16+2*(k>>2),1,picked.has(0)?'#ffd991':'#876983');
        box(137,29,44,28,'#211833');rect(133,56,52,4,'#cdaeb5');
        if(picked.has(2)){rect(140,32,38,21,'#455471');disk(162,40,4,4,gold);rect(140,48,38,5,'#8485a0');rect(141,51,23,1,rose)}
        rect(76,45,13,9,ivory);rect(95,45,13,9,rose);face(82,38,false);face(102,39,true);
        if(picked.has(1)){
          rect(52,47,78,25,'#d56b8a');for(let x=54;x<129;x+=9)rect(x,47,2,25,'#ad5478');rect(52,47,78,4,'#f3a5bb');
        }
        if(!finished){
          note.remove();
          ['Ночник','Плед','Смотреть'].forEach((label,j)=>{const b=btn(label,()=>advance(j));b.disabled=picked.has(j)});
        }
      }
      if(i===7){
        sky('#63404b','#b87561');
        for(let j=0;j<3;j++){
          const x=41+j*67;
          rect(x-30,4,60,64,ivory);rect(x-27,7,54,51,'#df9f45');
          if(j<step){
            const pose=poses[j];rect(x-27,7,54,51,'#f6c950');
            face(x-9,44,false,pose===1);face(x+9,44,true,pose===1);
            rect(x-21,53,21,5,'#231d30');rect(x,53,21,5,'#655684');
            if(pose===0){glint(x-11,19);glint(x+13,24);glint(x,26)}
            if(pose===1)heart(x,13,2);
            if(pose===2){rect(x-17,44,13,4,ink);rect(x+3,44,13,4,ink);rect(x-14,48,6,2,rose);rect(x+7,49,5,2,rose)}
          }else if(j===step){glint(x,31);disk(x,31,2,2,ivory)}
        }
        if(!finished){
          note.remove();
          ['Искры','Сердце','Дурачимся'].forEach((label,j)=>btn(label,()=>{poses.push(j);advance()}));
        }
      }
      if(i===8){
        city();rect(0,41,216,31,'#4d3956');rect(0,40,216,2,gold);
        const x=-55+step*43;
        box(x-110,13,176,25,'#e5d7c6');rect(x-109,31,174,4,'#be3c50');
        for(let k=0;k<9;k++){box(x-106+k*17,17,14,11,k===8?ivory:'#506581');rect(x-103+k*17,38,10,3,ink)}
        box(x+48,16,13,21,'#c65459');rect(x+51,19,7,8,ivory);
        if(!finished){
          for(let n=4;n>0;n--){
            const b=btn(String(n),()=>{if(n===4-step)advance();else note.textContent='Сейчас '+(4-step)+'. Дальше считаем вместе.'},[45+[2,0,3,1][n-1]*42,56,31,21],'',n===4-step);
            b.disabled=n>4-step;
          }
        }else{
          for(const [x,girl] of [[169,false],[186,true]]){
            const el=document.getElementById(girl?'st-taya':'st-sergey');
            if(el?.naturalWidth)ctx.drawImage(window.Journey?.hero(el)||el,0,girl?32:64,32,32,x-16,22,32,32);
          }
          heart(178,17,1);
        }
      }
      if(i===9){
        sky('#1a2b48','#3c5671');
        const waves=[[2,6,8,4,2,8,5,2],[8,5,3,2,2,3,5,8],[3,4,7,8,8,7,4,3],[2,6,8,4,2,8,5,2]];
        const first=selected<0;
        for(const j of [0,3,1,2]){
          const x=31+j*51,active=selected===j||finished&&(j===0||j===3);
          box(x-22,13,44,46,active?'#317778':'#27213d');
          waves[j].forEach((n,k)=>rect(x-19+k*5,36-2*n,3,4*n,active?gold:mint));
          if(!finished)btn('Волна '+(j+1)+', высоты '+waves[j].join(', '),()=>{
            if(selected===j){selected=-1;paint();return}
            if(selected!==-1&&selected+j===3&&(j===0||j===3)){advance();return}
            const retry=selected!==-1;selected=retry?-1:j;paint(retry?'Форма разная. Попробуй другую пару.':'Теперь выбери такую же волну.');
          },[x,36,44,46],'rg-hit',first?j===0:j===3);
        }
      }
      if(i===10){
        sky('#382342','#9b4e6b');disk(108,61,73,9,'#b17170');disk(108,59,68,7,ivory);
        rect(55,34,106,24,'#ae2943');disk(108,56,53,7,'#ae2943');disk(108,34,53,7,'#ec5560');
        for(let x=56;x<160;x+=13){line(108,34,x,39,ink);rect(x,39,1,18,ink);line(x,43,x+6,47,ink);line(x+6,47,x+13,43,ink)}
        for(let j=0;j<4;j++){
          const x=69+j*26;rect(x-2,21,5,14,ivory);rect(x-2,28,5,3,rose);rect(x,19,1,3,ink);
          if(!picked.has(j)){
            disk(x,14,4,6,gold);disk(x,16,2,3,ivory);glint(x,9,gold);
            btn('Задуть свечу '+(j+1),()=>advance(j),[x,19,25,34],'rg-hit');
          }else if(!finished){rect(x-1,15,2,2,'#ced4da88');rect(x+1,11,2,2,'#ced4da55')}
        }
        if(finished){heart(108,9,2);glint(55,17);glint(151,21)}
      }
      if(i===11){
        sky('#745185','#ff9d67');disk(108,28,17,17,'#ffd48a');
        for(let x=0;x<216;x++){const y=33+Math.round(Math.sin(x*.1)*4);rect(x,y,1,72-y,'#654865')}
        for(let y=33;y<72;y++){
          const n=(y-33)*2;rect(108-n,y,2*n,1,'#392b47');
          rect(108-n,y,2,1,'#ffba80');rect(107+n,y,2,1,'#ffba80');
          if((y+step*3)%11<4)rect(107,y,2,1,ivory);
        }
        const cy=55-step*4;
        box(96,cy-7,24,10,'#b64249');rect(99,cy-6,18,6,'#5d6482');
        box(90,cy,36,11,'#eb6258');rect(91,cy+3,34,3,ink);rect(92,cy+3,7,2,ivory);rect(117,cy+3,7,2,ivory);
        rect(93,cy+10,5,3,ink);rect(118,cy+10,5,3,ink);
        for(let j=0;j<step;j++)heart(92+j*16,9,1);
        if(!finished){
          note.remove();
          ['Букет','Полароид','Свитшоты'].forEach((label,j)=>{const b=btn(label,()=>advance(j));b.disabled=picked.has(j)});
        }
      }
      if(finished){
        const pass=btn('Дальше',()=>{cleanup();done()},null,'',false);
        pass.dataset.finish='';
      }
      const focus=game.querySelector('[data-finish], [data-play]:enabled')||game.querySelector('button:enabled');
      if(focus)focus.focus({preventScroll:true});
    }
    game.addEventListener('keydown',key);paint();
    return cleanup;
  }
  return {start};
})();
