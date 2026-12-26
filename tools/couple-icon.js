// Render the original 64-unit game badge with the active front-facing skins.
async (size) => {
  const img = new Image();
  img.src="media/sprites/ui/icon-512.png";
  const pair=["st-sergey","st-taya"].map(id=>document.getElementById(id));
  await Promise.all([img,...pair].map(el=>el.decode()));
  const el=document.createElement("canvas");
  el.width=el.height=size;
  const c=el.getContext("2d");
  c.imageSmoothingEnabled=false;
  c.drawImage(img,0,0,size,size);
  c.scale(size/64,size/64);
  for(const [y,h,color] of [[23,10,"#34242d"],[33,17,"#2d1f26"],[50,1,"#f2f7ff"],[51,5,"#d6e2f5"]]){
    c.fillStyle=color;c.fillRect(12,y,39,h);
  }
  c.fillStyle="#8ea0c0";
  for(const x of [22,42])c.fillRect(x-6,53,14,3);
  pair.forEach((hero,i)=>c.drawImage(Journey.hero(hero),0,0,32,32,6+i*20,23,32,32));
  return el.toDataURL();
}
