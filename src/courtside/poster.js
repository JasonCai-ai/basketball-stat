// Shared artwork adapted from designs/篮球记分台(2).html.
export function posterHeader(canvas,{num,name,title,subtitle,heading,dark:t,titles=[]},photo){
   canvas.width=1080;canvas.height=1350;
   const c=canvas.getContext('2d');
   c.scale(2,2);
   const ink='#141e2e',muted='#536074',accent=t?'#28558d':'#d72c44',white='#fff',orange='#ffab55';
   function text(str,x,y,size,weight=600,color=ink,align='left',width=500){
     c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
     c.font=weight+' '+size+'px Arial, "PingFang SC", "Microsoft YaHei", "Heiti SC", sans-serif';
     c.fillText(String(str),x,y,width);
   }
   function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
   function circle(x,y,r,fill,stroke,lw=1){
     c.beginPath();c.arc(x,y,r,0,Math.PI*2);
     if(fill){c.fillStyle=fill;c.fill()}
     if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
   }
   function shape(points,color){
     c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
     c.closePath();c.fillStyle=color;c.fill();
   }
   rect(0,0,540,675,ink);
   const grad=c.createLinearGradient(0,0,525,255);
   grad.addColorStop(0,ink);grad.addColorStop(.5,t?'#213c63':'#772638');grad.addColorStop(1,accent);
   rect(0,0,540,250,grad);
   c.save();c.beginPath();c.rect(0,0,540,250);c.clip();
   for(let j=0;j<3;j++){
     const x=293+j*48;
     shape([[x,250],[x+177,0],[x+208,0],[x+31,250]],'#ffffff0c');
   }
   for(let x=408;x<540;x+=9)for(let y=4;y<250;y+=9)circle(x,y,1,'#ffffff24');
   circle(538,164,118,null,'#ffffff33',1.4);
   circle(538,164,48,null,'#ffffff33',1.4);
   text(num,517,169,176,900,'#ffffff21','right',209);
   c.restore();
   circle(44,35,13,orange);
   c.strokeStyle=ink;c.lineWidth=1.5;c.beginPath();
   c.moveTo(32,30);c.lineTo(56,40);c.moveTo(39,47);c.lineTo(49,23);
   c.moveTo(32,37);c.quadraticCurveTo(42,37,45,48);c.moveTo(43,22);c.quadraticCurveTo(46,33,57,33);c.stroke();
   text('篮球记分台',67,36,17,700,white);
   text(heading,507,36,15,600,white,'right');
   rect(32,65,476,1,'#ffffff38');
   circle(105,155,70,null,'#ffffff66',1.5);
   circle(105,155,65,'#f9f5ed');
   if(photo){
     c.save();circle(105,155,64);c.clip();c.drawImage(photo,41,91,128,128);c.restore();
   }else{
     c.save();c.translate(105,155);
     shape([[-35,-40],[-15,-47],[-9,-39],[0,-36],[9,-39],[15,-47],[35,-40],[32,-21],[40,-10],[40,40],[-40,40],[-40,-10],[-32,-21]],t?ink:accent);
     rect(-40,31,80,3,white);
     text(num,0,3,40,900,white,'center',65);c.restore();
   }
   const hasTitles = titles.length > 0;
   text(subtitle,203,hasTitles ? 91 : 107,20,700,'#fff1d8','left',hasTitles ? 306 : 500);
   text(name,201,hasTitles ? 133 : 155,43,800,white,'left',304);
   let left = 201;
   titles.forEach((label, index) => {
     c.font = '700 15px Arial, "PingFang SC", "Microsoft YaHei", "Heiti SC", sans-serif';
     const width = 36 + Math.ceil(c.measureText(label).width);
     c.beginPath();
     c.roundRect(left,163,width,29,14.5);
     c.fillStyle = index ? '#23172ed9' : '#ffe29a';
     c.fill();
     c.strokeStyle = index ? '#ffcf89' : '#fff0bb';
     c.lineWidth = 1;
     c.stroke();
     const color = index ? '#ffdf9d' : '#602609';
     shape([[left+10,177.5],[left+15,171.5],[left+20,177.5],[left+15,183.5]],color);
     text(label,left+25,178,15,700,color,'left',width-32);
     left += width + 8;
   });
   const tagW=title.length*15+26;
   const y=hasTitles ? 204 : 191;
   shape([[204,y],[204+tagW,y],[196+tagW,y+30],[196,y+30]],orange);
   text(title,200+tagW/2,y+16,15,700,ink,'center',tagW-14);
   rect(0,250,540,310,'#fbfaf6');
   return {text,rect,ink,muted,accent,white,orange};
}

export function portraitKey(company, [number,name]){
  return 'basketball-stat:portrait:'+(company?'company':'daily')+':avatar:'+number+'|'+name;
}

export function loadPortrait(id){
  try {
    const uri=localStorage.getItem(id)||'';
    return /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(uri)?uri:'';
  } catch { return ''; }
}

export function readPicture(src){
   return new Promise((resolve,reject)=>{
     const img=new Image();
     img.onload=()=>resolve(img);img.onerror=reject;img.src=src;
   });
 }
export async function squarePortrait(file){
   const url=URL.createObjectURL(file);
   try{
     const pic=await readPicture(url);
     const w=pic.naturalWidth,h=pic.naturalHeight,side=Math.min(w,h);
     if(!side)throw Error('empty');
     const canvas=document.createElement('canvas');
     canvas.width=canvas.height=320;
     const ctx=canvas.getContext('2d');
     ctx.fillStyle='white';ctx.fillRect(0,0,320,320);
     ctx.drawImage(pic,(w-side)/2,(h-side)/2,side,side,0,0,320,320);
     return canvas.toDataURL('image/jpeg',.84);
   }finally{URL.revokeObjectURL(url)}
 }

export function paintAnnualPoster(canvas, player, year, photo, ranking) {
  const { ranks, highScore, count, minimum, eligible } = ranking;
  const rank = key => eligible ? '第 ' + ranks[key] + ' 名' : '';
  const suffix = key => eligible ? '  ·  ' + rank(key) : '';
  const num = player.preferredNumber || '—';
  const {text, rect, ink, muted, accent, white, orange} = posterHeader(canvas, {
    num, name: player.name, titles: ranking.titles, heading: year + '  /  年度个人卡片',
    subtitle: '年度战力  ' + player.powerRating + suffix('powerRating') + '    /    #' + num,
    title: '出场 ' + player.gamesPlayed + ' 场' + suffix('gamesPlayed'),
  }, photo);
  const signed = n => (n > 0 ? '+' : '') + n;
  const metrics = [
    ['avgPoints', '场均得分', player.avgPoints.toFixed(1)],
    ['totalPoints', '总得分', player.totalPoints],
    ['highScore', '单场最高分', highScore],
    ['avgPlayTime', '场均分钟', player.avgPlayTime.toFixed(1)],
    ['avgPlusMinus', '场均正负值', signed(player.avgPlusMinus)],
    ['totalPlusMinus', '累计正负值', signed(player.totalPlusMinus)],
    ['avgFouls', '场均犯规', player.avgFouls.toFixed(1)],
    ['totalFouls', '总犯规', player.totalFouls],
  ];
  metrics.forEach(([key, label, value], i) => {
    const x = 81 + 126 * (i % 4);
    const y = 250 + 132 * Math.floor(i / 4);
    text(label,x,y+27,17,600,muted,'center');
    text(value,x,y+(eligible ? 67 : 79),i ? 34 : 40,800,i ? ink : accent,'center',114);
    if (eligible) {
      const top = ranks[key] <= 3;
      if (top) rect(x-39,y+91,78,26,'#ffead0');
      text(rank(key),x,y+105,16,700,top ? '#98400d' : muted,'center');
    }
    if (i % 4) rect(x-63,y+22,1,88,'#dce0e4');
  });
  rect(28,382,484,1,'#dce0e4');
  rect(28,514,484,1,'#dce0e4');
  const note = eligible
    ? count + ' 人参评  ·  出勤 ≥ 10%（' + minimum + ' 场）  ·  犯规、负场越少越靠前'
    : '出勤不足 10%（至少 ' + minimum + ' 场），本年度暂不参与排名';
  text(note,270,537,15,500,muted,'center',495);
  const ties = player.gamesPlayed - player.wins - player.losses;
  const record = [['wins',player.wins+' 胜'],['losses',player.losses+' 负']];
  if (ties) record.push([null,ties+' 平']);
  record.push(['winRate','胜率 '+player.winRate.toFixed(1)+'%']);
  record.forEach(([key, value], i) => {
    const rate = key === 'winRate';
    const width = 324 / (record.length - 1);
    const x = rate ? 424 : 12 + width * (i + .5);
    if (i) rect(rate ? 336 : x-width/2,586,1,62,'#354257');
    text(value,x,eligible && key ? 601 : 618,rate ? 27 : 30,800,rate ? orange : white,'center',rate ? 174 : width-10);
    if (eligible && key) text(rank(key),x,641,17,600,'#d0daea','center');
  });
}

 // The same full-resolution image is used for preview, long press, download and sharing.
export function paintMatchPoster(canvas,d,photo,teams,date=''){
   const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
   const signed=n=>n>0?'+'+n:String(n);
   const {t,p:[num,name],s,score,title,byPeriod,made,last,final}=d;
   const {text,rect,ink,muted,accent,white,orange}=posterHeader(canvas,{
     num,name,title,dark:t,subtitle:teams[t]+'   /   #'+num,heading:(date?date+'  /  ':'')+'个人战报'
   },photo);
   const metrics=[['个人得分',s.pts],['上场时间',fmt(s.total)],['正负值',signed(s.pm)],['犯规',s.pf]];
   metrics.forEach(([label,v],j)=>{
     const x=83+125*j;
     text(label,x,288,16,500,muted,'center');
     text(v,x,330,j===0?49:33,800,j===0?accent:ink,'center',110);
     if(j)rect(x-62,285,1,57,'#dce0e4');
   });
   rect(32,369,476,1,'#dce0e4');
   text('每节得分',33,399,17,700);
   text('进球数',318,399,17,700);
   rect(285,393,1,138,'#dce0e4');
   const peak=Math.max(1,...byPeriod);
   byPeriod.forEach((v,j)=>{
     const x=56+j*60,h=55*v/peak;
     rect(x-14,489-h,28,h||2,j>last?'#dadde1':accent);
     text(j>last?'—':v,x,475-h,17,700,j>last?'#aab0b9':ink,'center');
     text('第'+(j+1)+'节',x,515,14,500,muted,'center');
   });
   ['罚球','两分球','三分球'].forEach((l,j)=>{
     const y=435+j*38;
     text(l,318,y,16,500,muted);text(made[j],500,y,21,700,ink,'right');
     if(j<2)rect(318,y+18,185,1,'#e6e7e7');
   });
   text(final?'终场比分':'当前比分',270,586,15,500,'#c1cad9','center');
   rect(43,620,6,21,'#ff5268');rect(491,620,6,21,'#8fa8d1');
   text(teams[0],62,632,21,700,white);text(teams[1],478,632,21,700,white,'right');
   text(score[0],240,632,49,800,white,'right',114);text('∶',270,627,32,700,orange,'center');text(score[1],300,632,49,800,white,'left',114);
 }
