// The February and July stops are interiors. Coordinates are in 720 × 240 world pixels.
window.RouteRoom = (() => {
  function draw(c,i){
    const winter=i===1;
    let seed=1397+i;
    const rnd=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*n)|0;
    const r=(x,y,w,h,t)=>{if(w>0&&h>0){c.fillStyle=t;c.fillRect(Math.floor(x),Math.floor(y),Math.floor(w),Math.floor(h))}};
    const box=(x,y,w,h,t,b=ink)=>{r(x,y,w,h,b);r(x+1,y+1,w-2,h-2,t)};
    const dot=(x,y,t)=>r(x,y,1,1,t);
    function oval(x,y,w,h,t){
      for(let j=-h;j<=h;j++){const d=Math.round(w*Math.sqrt(1-j*j/(h*h)));r(x-d,y+j,2*d+1,1,t)}
    }
    function line(x,y,a,b,t){
      const size=Math.max(Math.abs(x-a),Math.abs(y-b),1);
      for(let j=0;j<=size;j++)dot(Math.round(x+(a-x)*j/size),Math.round(y+(b-y)*j/size),t);
    }
    function gradient(x,y,w,h,...stops){
      const g=c.createLinearGradient(0,y,0,y+h);
      stops.forEach((v,k)=>g.addColorStop(k/(stops.length-1),v));r(x,y,w,h,g);
    }
    function glow(x,y,radius,t){
      const g=c.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0,t);g.addColorStop(1,t.slice(0,7)+'00');r(x-radius,y-radius,2*radius,2*radius,g);
    }
    const ink=winter?'#43334a':'#21162e',oak=winter?'#925a51':'#653553',honey=winter?'#d9996d':'#b45b71',
      milk=winter?'#fff1c8':'#ffcaba',rose=winter?'#cf6267':'#f45984',aubergine=winter?'#644356':'#40203e',
      jade=winter?'#356965':'#204251',leaf=winter?'#81a453':'#4a8f7e',ice=winter?'#ebfeff':'#b19bde';
    function board(x,y,w){
      r(x,y+3,w,3,'#21173652');box(x,y,w,4,oak);r(x+1,y,w-2,1,milk);r(x+1,y+1,w-2,1,honey);
      for(let j=0;j<w/5;j++)r(x+1+rnd(w-4),y+1,rnd(4),1,'#ffecb757');
    }
    function books(x,y,n){
      for(let j=0;j<n;j++){
        const w=3+rnd(4),h=10+rnd(10);
        box(x,y-h,w,h,[rose,jade,honey,'#98618e','#ae5175',leaf][rnd(6)]);
        r(x+1,y-h+3,w-2,1,milk);r(x+1,y-4,w-2,1,'#fff7b955');x+=w;
      }
    }
    function lamp(x,y,scale=1){
      const a=scale;
      r(x-1,y-22*a,3,22*a,ink);r(x,y-22*a,1,22*a,honey);oval(x,y-2,7*a,2,ink);r(x-5,y-3,10,1,honey);
      for(let j=0;j<12*a;j++){
        const w=6*a+Math.floor(j/3),v=y-29*a+j;
        r(x-w-1,v,w*2+3,1,oak);r(x-w,v,w*2+1,1,'#fa875e');r(x-w+2,v,w*2-4,1,j<9*a?'#ffbb6c':'#ffce87');
      }
      r(x-10*a,y-18*a,20*a,1,'#fff4b7');glow(x,y-19*a,42*a,'#ffaf5670');glow(x,y-17*a,13*a,'#fff17580');
    }
    function plant(x,y,h=18){
      for(let j=0;j<6;j++){
        const dx=rnd(22)-11,dy=-h+rnd(Math.floor(h*.55));
        line(x,y-3,x+dx,y+dy,jade);oval(x+dx,y+dy,3,4,jade);
        oval(x+dx-1,y+dy-1,2,3,leaf);r(x+dx-2,y+dy-3,2,1,'#b4d576');
      }
      box(x-6,y-8,13,8,oak);r(x-5,y-7,8,6,honey);r(x-7,y-9,15,2,milk);
      r(x-4,y-6,1,4,milk);r(x-5,y-3,11,1,rose);
    }
    function cascade(x,y,length){
      for(let j=0;j<length;j++){
        const u=x+Math.round(3*Math.sin(j/6));
        dot(u,y+j,jade);
        if(j%5===1){const side=j%10===1?1:-1;oval(u+2*side,y+j,2,2,jade);r(u+side*2-1,y+j-1,2,2,leaf)}
      }
    }
    function fairy(x,y,w,h,step){
      for(let j=0;j<w;j++){
        const v=y+Math.round(h*Math.abs(Math.sin(j/w*Math.PI)));
        dot(x+j,v,ink);
        if(j%step===3){
          const z=v+rnd(4)+2;
          r(x+j,v,1,z-v,aubergine);r(x+j-1,z,3,3,'#ffad6e');r(x+j,z,1,2,'#fffcd4');glow(x+j,z+1,8,'#ffca646f');
        }
      }
    }
    function print(x,y,w,h,j){
      r(x+2,y+2,w,h,'#31172e70');r(x,y,w,h,milk);
      const a=x+2,b=y+2;
      gradient(a,b,w-4,h-6,j%2?'#6c69a2':'#91c7d7',j%3?'#ffc38b':'#ffd7bc');
      oval(x+Math.floor(w*.6),b+4,2,2,'#ffeda1');
      for(let k=0;k<w-4;k++){
        const z=4+Math.floor(Math.abs(Math.cos(k*.4+j))*4);
        r(a+k,b+h-6-z,1,z,j%2?'#424b77':jade);
      }
      r(x+(w>>1)-3,y-2,6,4,'#ecd391ac');
    }
    function city(x,y,w,h){
      const base=y+h;
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      gradient(x,y,w,h,...(winter?['#6fa5d9','#c9edfc','#ffe7ba','#c0d0e7']:['#20224c','#575298','#b561a9','#fe9083']));
      const cx=x+(w*.68|0),cy=y+28;
      glow(cx,cy,34,winter?'#fff6cff0':'#cbbeff69');oval(cx,cy,9,9,'#ffebc1');
      if(!winter)oval(cx+4,cy-3,8,8,'#494179');
      for(let j=0;j<170;j++)dot(x+rnd(w),y+rnd(h),winter?'#ffffffb5':'#eec7dbb2');
      for(let j=0;j<13;j++){
        const a=x+rnd(w),b=y+12+rnd(34);
        r(a,b,rnd(23)+6,2,'#fff1d369');r(a+7,b-2,rnd(18),2,'#fff9e451');r(a-4,b+4,rnd(19),1,'#fff1d37a');
      }
      for(let j=0;j<w;j++){
        const z=base-27+Math.round(Math.sin(j/14)*4+Math.sin(j/8)*3);
        r(x+j,z,1,40,winter?'#9aaed2':'#653f7a');r(x+j,z,1,2,winter?'#e1e9fa':'#8261a2');
      }
      for(let row=0;row<2;row++)for(let u=x-4;u<x+w;){
        const tail=rnd(11)+11,v=base-16+row*9-rnd(21);
        const t=winter?['#8d9dc3','#656c96']:['#3c3264','#25274c'];
        r(u,v,tail,50,t[row]);r(u+tail-4,v,4,50,'#18183633');r(u+3,v-3,4,4,t[row]);
        r(u-1,v-1,tail+2,2,winter?'#fff6dc':'#27204b');
        if(rnd(2))r(u+5,v-9,1,8,t[row]);
        for(let l=2;l<tail-3;l+=4)for(let k=v+3;k<base;k+=5)r(u+l,k,2,3,rnd(4)?winter?'#cedef4':'#705b93':'#ffcf80');
        u+=tail+1;
      }
      c.restore();
    }
    function floor(){
      gradient(0,146,720,94,...(winter?['#995c59','#c18165','#dfa17b']:['#382039','#663155','#7e385e']));
      for(let j=0;j<9;j++){
        const y=147+j*11;
        for(let x=-rnd(50);x<720;){
          const w=48+rnd(56);
          r(x,y,w,11,j%2?'#ffbd8020':'#5f174523');
          r(x,y,w,1,'#2d173864');r(x,y+1,w,1,'#ffd3a02e');r(x,y,1,11,'#21143566');
          for(let k=0;k<8;k++)r(x+rnd(w-13)+2,y+2+rnd(8),rnd(13),1,k%2?'#ffd29323':'#320f2a24');
          x+=w;
        }
      }
      gradient(0,146,720,22,'#2516368a','#25163600');
    }
    function rug(){
      if(winter){
        const shades=['#80384a','#aa5253','#d87566','#ffcd8b','#974550','#b95158','#bb6358'];
        for(let i=0;i<7;i++)oval(339,193,118-i*4,32-i,shades[i]);
        for(let j=0;j<16;j++){
          const a=j*Math.PI/8,x=339+Math.round(90*Math.cos(a)),y=193+Math.round(22*Math.sin(a));
          for(let k=-2;k<=2;k++)r(x-5+2*Math.abs(k),y+k,11-4*Math.abs(k),1,'#e39970');
          r(x-2,y,5,1,'#ffe5a0');
        }
        oval(339,193,70,17,'#994650');oval(339,193,67,16,'#bd6257');
        for(let j=0;j<90;j++)r(285+rnd(104),183+rnd(20),3,1,'#fff7a320');
      }else{
        for(let j=0;j<4;j++)oval(379,193,129-j*4,30-j*2,['#341733','#934264','#fd8089','#a64270'][j]);
        for(let j=0;j<120;j++)r(299+rnd(165),179+rnd(27),3,1,'#f696a426');
        for(let k=-10;k<=10;k++)r(378-46+4*Math.abs(k),193+k,93-8*Math.abs(k),1,'#c45e76');
      }
    }

    function windowFrame(x,y,w,h){
      const frame=winter?'#fff5d5':'#3e2755',shadow=winter?'#a5807b':'#251834';
      r(x-1,y-1,w+7,h+7,'#2615365a');box(x-2,y-2,w+4,h+4,frame);
      city(x+2,y+2,w-4,h-4);
      const n=winter?3:2;
      for(let j=1;j<n;j++){
        const a=x+Math.round(j*w/n);
        r(a-3,y,6,h,shadow);r(a-2,y,4,h,frame);r(a+2,y,1,h,'#fffbc442');
      }
      r(x,y+21,w,4,shadow);r(x,y+21,w,3,frame);
      board(x-8,y+h,w+16);
      if(winter){
        for(const [a,d] of [[x,1],[x+w,-1]]){
          for(let j=0;j<h+9;j++){
            const l=20-Math.round(Math.sin(j/h*2.7)*12),b=a-d*10;
            for(let k=0;k<l+8;k++){
              const shade=['#795369','#ae646b','#c77870','#de897b','#e29687','#ffdcb0','#b86168'];
              const u=b+d*k;
              dot(u,y-1+j,shade[Math.floor((k+Math.sin(j*.045)*1.5+7)%7)]);
            }
            if(j===72)r(a-10,y+j,21,3,milk);
          }
        }
      }else{
        for(let j=0;j<5;j++){r(x+1,y+1+j*4,w-2,2,'#43294e');r(x+1,y+3+j*4,w-2,1,'#9b6687')}
        r(x+w-9,y+8,1,39,milk);r(x+w-10,y+44,3,6,honey);
      }
    }
    function shelves(x,y,w,h){
      box(x,y,w,h,aubergine);r(x+2,y+1,2,h-2,honey);r(x+w-4,y+1,2,h-2,oak);
      for(let u=y+h-4,j=0;u>y;u-=25,j++){
        board(x,u,w);
        if(u-21<y)continue;
        if(j%2===0)books(x+6,u,Math.floor(w/6)-1);
        else{plant(x+14,u,14);books(x+28,u,Math.floor((w-28)/6)-1)}
      }
      board(x-2,y,w+4);
    }
    function february(){
      gradient(0,0,720,148,'#7c7196','#d69e9a','#c28474');
      for(let x=0;x<720;x+=13){
        r(x,0,1,148,'#4e315d25');r(x+1,0,1,148,'#fff6ce1b');
        for(let j=0;j<9;j++){
          const a=x+6,b=j*17+x%2*8;
          dot(a,b,'#ffecb379');r(a-1,b+1,3,1,'#ffecb34b');dot(a,b+2,'#ffecb36a');
        }
      }
      r(0,112,720,35,'#9f615d');for(let x=0;x<720;x+=10)r(x,113,1,35,'#723d55');
      board(0,110,720);board(0,143,720);
      floor();rug();glow(247,65,161,'#ffe7ba80');
      shelves(24,30,87,126);shelves(584,27,84,127);
      windowFrame(147,19,191,99);
      // A low radiator catches blue daylight from the snowy courtyard.
      box(160,126,167,20,oak);
      for(let x=162;x<324;x+=7){r(x,127,5,18,'#f8d7b6');r(x,128,2,16,'#fff7dd');r(x+4,128,1,16,'#b67e72')}
      fairy(137,22,101,15,12);fairy(238,22,108,15,12);
      plant(181,118,20);plant(202,118,13);books(289,118,5);
      r(280,107,6,11,milk);r(281,108,4,2,rose);r(282,105,2,2,'#ffdc76');
      // Polaroids, the TV across from the bed and a low oak cabinet.
      fairy(350,36,95,13,16);
      for(let j=0;j<3;j++)print(363+j*26,51+(j===1?4:0),20,22,j);
      box(448,49,84,49,'#27243d');r(451,52,78,43,'#3b3553');
      for(let j=0;j<40;j++){r(479-j*.62,53+j,17,1,'#c7cfee16');r(504-j*.62,53+j,4,1,'#d7cfff13')}
      r(486,98,8,7,ink);r(473,104,34,2,ink);dot(527,96,rose);
      box(446,106,92,42,oak);board(441,105,102);
      for(let j=0;j<3;j++){box(449+j*29,112,27,31,honey,oak);r(451+j*29,113,22,1,milk);r(460+j*29,117,6,2,ink)}
      plant(553,145,27);plant(564,149,18);lamp(379,145,2);
      board(350,145,131);box(354,149,123,8,oak);
      for(let j=0;j<3;j++){r(356+j*40,150,39,5,honey);r(372+j*40,151,7,2,ink)}
      // Gift box with folded flaps. Space just to the right for the rabbit.
      box(388,126,24,19,honey);r(390,128,20,4,aubergine);r(390,133,20,10,'#edb979');
      r(395,136,9,5,milk);r(396,137,6,1,oak);r(396,139,3,1,oak);
      for(let j=0;j<7;j++){
        r(382+j,125+j,7,1,milk);r(411-j,125+j,7,1,honey);
      }
      r(383,125,5,1,oak);r(412,125,6,1,oak);
      box(128,138,27,16,oak);plant(141,138,31);
      // Cast window panes on the floor, kept below the walkable sprite layer.
      for(let y=147;y<240;y++){
        const k=y-147;
        for(let j=0;j<3;j++)r(163+j*57+Math.floor(k*.95),y,48,1,k>37&&k<43?'#fff4bf0e':'#ffedab39');
      }
      glow(247,106,112,'#ffffcd44');
    }
    function july(){
      gradient(0,0,720,148,'#261a3e','#784567','#ad5777','#582648');
      for(let j=0;j<300;j++)dot(rnd(720),rnd(142),'#ffe5ee21');
      r(0,136,720,10,ink);r(0,137,720,3,oak);
      floor();rug();
      glow(421,95,142,'#fa338d9c');glow(234,66,103,'#8144cf76');
      shelves(46,45,92,108);
      windowFrame(151,21,136,84);
      // Desk, record player and the stack of sleeves.
      r(135,116,146,5,ink);r(139,120,5,35,ink);r(272,120,5,35,ink);
      board(130,115,156);plant(146,115,22);
      box(176,96,45,18,'#422a50');r(178,98,41,12,'#745275');oval(195,104,13,5,ink);oval(195,104,5,2,rose);
      line(216,99,202,105,milk);r(215,99,2,7,honey);r(177,111,43,3,oak);r(182,112,7,1,milk);
      for(let k=0;k<4;k++){r(232+k,112-k*3,26,3,[jade,honey,rose,ink][k]);r(238+k,113-k*3,18,1,milk)}
      lamp(264,115);box(149,122,23,29,oak);books(182,150,8);
      // Nightlight on the bedside cabinet.
      box(292,116,48,39,'#54314f');board(289,114,52);
      for(let j=0;j<2;j++){box(295,120+j*16,42,15,oak);r(311,123+j*16,9,2,honey)}
      lamp(310,114);books(321,114,3);
      // Shadow box of seaside memories above the headboard.
      box(357,36,117,51,oak);box(359,38,113,47,milk);city(363,42,105,39);
      for(let j=0;j<35;j++){
        const t=42+j;
        r(366,t,98,1,'#ff4a6620');
      }
      for(let j=0;j<4;j++)print(488+j*18,53+(j%2)*7,15,19,j);
      board(486,86,80);plant(552,86,15);cascade(554,83,27);
      for(let j=0;j<4;j++)fairy(292+j*74,23,74,16,10);
      // Pink LED lights reflect in the paneled headboard.
      r(342,95,193,2,'#ff86a6');glow(437,95,84,'#fd4b9e66');
      box(340,97,196,58,oak);
      for(let j=0;j<11;j++){box(343+j*17,100,16,37,'#9a5673',aubergine);r(345+j*17,102,12,1,'#f07a97');dot(350+j*17,109,ink)}
      box(340,134,196,23,'#552944');r(342,153,191,2,'#8a405b');
      // Pillow seams, blanket folds and a clear surface at (427,146).
      for(const [x,y,t] of [[346,115,'#eda6bb'],[482,112,'#f6b6bf'],[458,117,'#b276ac']]){
        for(let j=0;j<20;j++){
          const d=Math.round((j-10)**2/22);
          r(x+d,y+j,43-d*2,1,'#743b63');r(x+d+1,y+j,41-d*2,1,j<3?'#ffc9ce':j>16?'#b56b8d':t);
          if(j===4)r(x+d+5,y+j,24,1,'#ffd7ce78');
        }
      }
      gradient(342,132,192,19,'#eb95b7','#c16f9e','#763f6d');
      for(let j=0;j<190;j++){
        const x=342+j,q=132+Math.round(Math.sin(j/9)*1.5);
        r(x,q,1,3,'#f6a8b8');r(x,q+1,1,1,'#ffd4c6');
        if(j%23<3)r(x,138,1,12,'#882c6e27');
      }
      r(342,146,191,1,'#ffb1b8');r(342,149,191,2,'#70305c');
      for(let j=0;j<49;j++){
        const a=478+j,v=129+Math.round(2*Math.cos(j/5));
        r(a,v,1,154-v,'#65397a');r(a,v,1,2,'#9b72ae');
        if(j%9<3)r(a,v+2,1,153-v,'#b270aa');
        r(a,137,1,2,'#db87ad');r(a,151,1,2,'#d989aa');
      }
      plant(555,151,38);shelves(583,35,85,120);glow(440,138,87,'#ff508127');
    }
    c.save();
    if(winter)february();else july();
    c.restore();
  }
  return {draw};
})();

