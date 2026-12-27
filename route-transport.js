// Two stops with their own ground plane instead of the waterfront.
// All drawing is snapped to the 720 × 240 source canvas, once per landscape.
window.RouteTransport = (() => {
  function draw(ctx, i) {
    if (i !== 2 && i !== 8) return;
    ctx.save();
    const r=(x,y,w,h,t)=>{
      ctx.fillStyle=t;
      ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
    };
    const dot=(x,y,t)=>r(x,y,1,1,t);
    function line(x1,y1,x2,y2,t) {
      const n=Math.max(Math.abs(x2-x1),Math.abs(y2-y1));
      for(let j=0;j<=n;j++)dot(x1+(x2-x1)*j/n,y1+(y2-y1)*j/n,t);
    }
    function disk(x,y,a,b,t){
      for(let j=-b;j<=b;j++){
        const w=Math.round(a*Math.sqrt(1-j*j/(b*b)));
        r(x-w,y+j,2*w+1,1,t);
      }
    }
    function glow(x,y,radius,light) {
      const g=ctx.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0,light);g.addColorStop(1,'#ffa45300');
      r(x-radius,y-radius,radius*2,radius*2,g);
    }
    const ink='#28334d',white='#fffae7',steel='#586886';
    if(i===2)airport();else railway();
    ctx.restore();

    function airport(){
      // Distant runway, heat-lit taxiway, painted threshold and stand markings.
      r(0,98,720,33,'#707e90');r(0,98,720,2,'#acbdad');
      for(let x=0;x<720;x+=29)r(x,101,15,1,'#dbe1cd');
      r(0,104,720,17,'#97a5ae');r(0,105,720,1,'#d4dad1');
      r(0,110,720,2,'#7c8b9b');r(0,112,720,1,'#f3c664');
      for(let x=0;x<720;x+=55){
        line(x,105,x-17,120,'#8595a3');line(x+1,105,x-16,120,'#adb9b8');
        r(x,115,22,2,'#ece8d1');
        r(x+29,103,2,2,steel);r(x+29,102,2,1,'#ffec93');
      }
      r(0,120,720,2,'#67748a');r(0,122,720,9,'#b1afb2');
      r(0,122,720,1,'#fff2ca');r(0,128,720,2,'#827c87');
      for(let x=0;x<720;x+=20){
        r(x,123,1,5,'#8e8990');r(x+1,124,1,4,'#c8c3be');
      }
      // Control tower with slanted glazing and a ring of signal lights.
      for(const x of [61,325,645]){
        r(x-5,66,11,38,ink);r(x-4,69,9,35,'#b5c5ce');r(x+2,69,3,35,'#8796ad');
        r(x-3,73,2,29,'#e1e4dc');r(x-2,80,5,8,steel);
        for(let j=0;j<3;j++)r(x-2,81+j*3,3,1,'#9bdbeb');
        for(let j=0;j<5;j++){
          r(x-6-j,71-j,13+j*2,1,ink);
          r(x-5-j,71-j,8+j,1,'#738ba3');
        }
        r(x-12,65,25,3,ink);r(x-11,66,23,1,white);
        for(let j=0;j<8;j++){
          const q=Math.floor(j/3);
          r(x-12+q,57+j,25-2*q,1,ink);
          r(x-11+q,57+j,23-2*q,1,j<3?'#3a6687':'#4c94a7');
          for(const d of [-6,0,6])dot(x+d,57+j,ink);
          dot(x+6-j,57+j,'#99d6d5');dot(x+7-j,57+j,'#80bcca');
        }
        r(x-13,55,27,3,ink);r(x-12,55,25,1,'#f6ead3');
        r(x-7,52,15,3,steel);r(x-5,51,9,1,ink);
        r(x-2,40,1,12,ink);r(x-3,39,3,2,'#ef4f4d');dot(x-2,39,white);
        r(x+5,45,1,7,ink);r(x+4,45,3,1,ink);
        r(x-8,99,17,5,steel);r(x-7,99,13,1,white);
      }
      for(const x of [126,537]){
        r(x,71,2,34,ink);r(x,71,1,32,white);
        for(let j=0;j<5;j++)r(x,76+j*6,2,3,'#b84943');
        for(let j=0;j<22;j++){
          const y=71+Math.floor(j/9),h=8-Math.floor(j/5);
          r(x+2+j,y,1,h,Math.floor(j/5)%2?white:'#ef5146');
          dot(x+2+j,y+h-1,Math.floor(j/5)%2?'#bbc2c8':'#a53544');
        }
      }
      // Aircraft centred at x=422. Struts sit directly on the apron shadow.
      disk(425,110,76,3,'#4e5e7766');
      disk(428,109,66,2,'#47567083');
      for(const x of [370,432,442]){
        r(x,94,2,13,ink);r(x,98,1,7,'#ddddce');
        line(x,105,x+4,99,steel);
        disk(x,107,3,3,ink);disk(x,107,1,1,'#8c93a2');
        if(x>400){disk(x+4,107,3,3,ink);dot(x+4,107,'#9c9fb4')}
      }
      // Fin, far wing and horizontal stabiliser.
      for(let j=0;j<33;j++){
        const a=484-Math.round(j*.91),b=496-Math.round(j*.16);
        r(a,53+j,b-a,1,ink);r(a+1,53+j,b-a-2,1,'#147796');
        r(a+2,53+j,2,1,'#59b6bd');
        if(j>6&&j<13)r(a+1,53+j,b-a-2,1,white);
        if(j>=13&&j<18)r(a+1,53+j,b-a-2,1,'#e55545');
        if(j>18)r(b-5,53+j,3,1,'#275e82');
      }
      r(484,53,12,1,ink);r(488,52,4,1,'#e35543');
      for(let j=0;j<19;j++){
        const a=451-j*2;
        r(a,69+j,6+j,1,ink);r(a+2,69+j,3+j,1,'#b2c4cd');
      }
      for(let j=0;j<6;j++){
        r(498-j*4,74+j,11+j,1,ink);r(500-j*4,74+j,8+j,1,'#c6d3db');
      }
      // Tapered cabin. The red belly stripe follows the perspective up to the tail.
      const bounds=[[365,492],[361,496],[359,496],[357,495],[355,493],[353,491],[351,489],[349,487],[348,485],[347,483],[346,481],[346,479],[346,477],[347,474],[349,471],[352,467],[356,462],[361,455],[368,447]];
      bounds.forEach(([a,b],j)=>{
        r(a,80+j,b-a,1,ink);
        if(!j||j===18)return;
        const col=j<11?white:j<13?'#c6d9db':j<15?'#e6534c':j<16?'#b53647':'#8595ac';
        r(a+1,80+j,b-a-2,1,col);
        if(j>2&&j<12)r(b-14,80+j,12,1,'#258da3');
      });
      // Cockpit, service doors, passenger windows and red navigation beacon.
      r(354,85,11,4,ink);r(357,84,7,1,ink);r(353,87,1,2,ink);
      r(358,85,3,1,'#8fc5dc');r(355,87,2,1,'#66a5bc');r(361,85,1,4,white);
      for(const x of [370,449]){
        r(x,83,6,12,steel);r(x+1,84,4,10,white);r(x+2,86,2,3,ink);
        r(x+3,91,2,1,'#d64b38');
      }
      for(let x=379;x<448;x+=5){
        r(x,86,3,4,'#869ead');r(x,86,2,3,ink);r(x,86,2,1,'#56829c');
      }
      r(407,78,3,2,'#eb4842');dot(408,78,white);
      // Near swept wing and underslung turbine, above the main gear.
      for(let j=0;j<10;j++){
        const a=402+j*5;
        r(a,92+j,32-2*j,1,ink);r(a+2,92+j,28-2*j,1,j<5?'#b3c2d0':'#909eb2');
        r(a+2,92+j,5,1,white);
      }
      r(454,97,5,4,'#226784');r(457,96,2,3,'#ef5549');
      r(399,97,21,9,ink);r(398,98,24,7,ink);
      r(399,98,19,7,'#267796');r(400,98,17,2,'#56bec3');r(402,100,14,1,'#c8f2e7');
      r(400,104,17,1,'#204f72');r(418,100,4,3,'#65778d');
      disk(398,101,4,5,ink);disk(398,101,3,4,'#d5e0de');
      disk(398,101,2,3,ink);dot(398,101,'#adb9cd');
      // Baggage tug and covered cart.
      for(const x of [79,504,657]){
        r(x,108,18,8,ink);r(x+1,109,16,5,'#f19539');r(x+2,109,15,1,'#ffe58d');
        r(x+8,101,9,9,ink);r(x+9,102,7,6,'#a5e0e1');r(x+11,102,2,6,'#69a0b7');
        r(x+7,100,11,2,white);r(x+11,98,3,2,'#e97c30');r(x+1,111,3,2,white);
        r(x+18,114,7,1,ink);r(x+24,105,18,11,ink);r(x+25,106,16,8,'#748aa5');
        r(x+25,106,16,2,white);r(x+26,109,14,4,'#505973');
        for(let j=0;j<3;j++)r(x+27+5*j,110,3,3,'#d7ad7d');
        for(const d of [4,14,28,38]){disk(x+d,116,2,2,ink);dot(x+d,116,'#9695a0')}
      }
    }
    function railway(){
      const dark='#272038',rust='#a74551',glint='#ebac92';
      r(0,98,720,33,'#493951');r(0,105,720,5,'#352844');
      // Concrete sleepers, ballast, two steel rails and the safety stripe.
      for(let x=0;x<720;x+=7) {
        r(x,106,4,10,'#745460');r(x,106,1,10,'#997169');
        dot(x+5,108,'#95707b');dot(x+4,114,'#302135');
      }
      for(const y of [106,113]){r(0,y,720,3,dark);r(0,y,720,1,'#c6968e')}
      r(0,117,720,14,'#5d4858');r(0,117,720,2,'#ecc291');
      r(0,119,720,2,'#a96d62');r(0,122,720,2,'#e5a450');
      for(let x=0;x<720;x+=18){
        r(x,119,1,12,'#42364d');r(x+1,125,16,5,'#78616d');r(x+3,126,5,1,'#95747d');
        for(let j=2;j<18;j+=4)dot(x+j,123,'#a56850');
      }
      // Catenary supports, droppers and a second contact wire.
      for(let x=-15;x<760;x+=176){
        r(x,40,4,67,dark);r(x,40,1,64,'#b07576');r(x-2,100,8,7,'#33243c');
        r(x-17,49,40,2,dark);r(x-18,48,42,1,'#935a6b');
        line(x-15,50,x,60,dark);line(x+22,50,x+2,61,dark);
        line(x,42,x+20,49,dark);
        for(let j=0;j<176;j++){
          dot(x+j,48+9*Math.sin(j/176*Math.PI),dark);dot(x+j,63,dark);
          if(j%22===0)r(x+j,48+9*Math.sin(j/176*Math.PI),1,15-9*Math.sin(j/176*Math.PI),dark);
        }
        for(const dx of [-12,19]) {
          r(x+dx,51,1,7,dark);r(x+dx-1,53,3,1,'#c8867c');r(x+dx-1,55,3,1,'#c8867c');
        }
      }
      // Coach interiors: lamps, curtains, silhouettes and shaded luggage racks.
      function coach(x){
        r(x,79,98,29,dark);r(x+2,76,94,5,dark);r(x+5,75,88,2,'#382b49');
        r(x+3,77,92,3,'#9b7890');r(x+6,76,87,1,'#e4ad9c');r(x+1,80,96,23,'#b499a3');
        r(x+1,81,96,3,'#e7c9b9');r(x+1,84,96,12,'#644d67');
        r(x+1,97,96,4,rust);r(x+2,97,94,1,'#f97560');r(x+1,102,96,1,'#6a566d');
        for(let j=0;j<7;j++){
          const a=x+5+j*11;
          r(a-1,84,10,12,dark);r(a,85,8,9,'#f19b58');r(a+1,85,6,9,'#ffcc7b');
          r(a+1,86,6,2,'#fff6bb');r(a,85,8,1,'#d58052');
          r(a,86,1,4,'#c66551');r(a+7,86,1,5,'#d67c4e');
          if(j%3!==0){
            const dx=j%2?2:5;
            disk(a+dx,91,1,1,'#69394c');r(a+dx-1,93,3,1,'#462c46');
            r(a+dx-2,94,5,1,'#38203c');
          }
          r(a,94,8,1,'#875660');r(a-1,96,10,1,'#e5b7a3');
          if(j%3===0)glow(a+4,89,9,'#ffbd6650');
        }
        r(x+84,82,11,22,dark);r(x+85,83,9,20,rust);
        r(x+86,85,7,9,'#552f4d');r(x+87,86,5,7,'#ffcd81');
        r(x+86,96,2,1,'#ffe7a9');r(x+84,104,11,1,'#d4ad95');r(x+85,106,9,1,'#ab8390');
        r(x+98,81,4,24,dark);r(x+99,83,1,20,'#675576');
        r(x+4,105,74,3,'#443451');r(x+24,107,30,3,dark);
        for(const dx of [10,18,65,73])wheel(x+dx);
      }
      function wheel(x){
        disk(x,109,4,4,dark);disk(x,109,3,3,'#6a5669');disk(x,109,2,2,'#30273e');dot(x,109,'#ac8690');
      }
      for(let x=-21;x<387;x+=102)coach(x);
      // Electric locomotive with a raked cab, twin buffers and diamond pantograph.
      const x=387;
      r(x,81,108,27,dark);r(x+2,76,96,7,dark);r(x+4,74,92,3,dark);
      r(x+11,72,48,4,dark);r(x+14,72,43,1,glint);
      r(x+28,70,25,3,'#7a566d');
      line(x+30,70,x+40,64,dark);line(x+40,64,x+52,70,dark);
      line(x+27,70,x+36,64,dark);line(x+36,64,x+47,70,dark);
      r(x+31,63,15,2,dark);r(x+3,76,96,2,'#ad747b');
      for(let j=0;j<24;j++){
        const span=Math.min(111,98+Math.floor(j*.8));
        r(x+1,78+j,span,1,dark);
        r(x+2,78+j,span-3,1,j<2?'#fa8b6a':j<14?'#bf4955':j<16?'#ffcd91':j<20?'#dd5c54':'#7a394f');
      }
      for(let j=0;j<4;j++){
        const a=x+7+j*15;
        r(a,82,13,9,'#5d324a');r(a,81,13,1,'#ee7464');
        for(let k=0;k<4;k++)r(a+1,83+k*2,11,1,'#8e5663');
        r(a+1,96,9,2,'#963e4f');
      }
      r(x+71,80,12,23,dark);r(x+72,81,10,21,'#ad404e');
      r(x+73,82,8,10,dark);r(x+74,83,6,8,'#feb962');r(x+75,84,5,2,'#fff3b6');
      r(x+79,94,2,1,white);
      for(let j=0;j<12;j++){
        const a=98+Math.floor(j*.68);
        r(x+85,80+j,a-85,1,dark);
        if(j>0&&j<10)r(x+87,80+j,a-89,1,j<4?'#fabe90':'#9e7a89');
        r(x+92+Math.floor(j*.38),80+j,2,1,dark);
      }
      r(x+87,90,6,1,'#f7b578');r(x+2,101,109,3,'#66304a');
      r(x+107,95,5,4,'#672d43');r(x+108,96,4,2,white);
      r(x+105,103,10,3,dark);r(x+106,104,7,1,'#b58184');
      r(x+12,105,78,3,'#79586a');r(x+38,106,23,4,'#40304a');
      for(const dx of [9,20,31,76,87,98])wheel(x+dx);
      for(let j=0;j<10;j++)r(x+112,96+j,17+j*3,1,'#ffd07220');
      glow(x+112,97,17,'#ffce746f');
      // Trackside signals and pools of light on the platform.
      for(const a of [109,515,669]){
        r(a-1,72,3,42,dark);r(a-4,109,9,6,dark);
        r(a-5,66,11,21,dark);r(a-3,64,7,2,dark);
        disk(a,71,3,3,'#a34352');disk(a,81,3,3,'#72f6b4');
        dot(a-1,80,'#f6ffe7');glow(a,81,11,'#57ffa566');
        r(a-6,75,13,1,'#927184');r(a-6,65,13,1,'#ab8190');
      }
      for(const a of [83,309,553,690]){
        r(a-1,54,3,73,dark);r(a-4,120,9,7,dark);
        r(a-11,54,23,3,dark);r(a-10,57,21,2,'#fff1c7');
        glow(a,59,18,'#ffae5780');glow(a,122,17,'#ffc5774d');
      }
    }
  }
  return {draw};
})();
