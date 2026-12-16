import { buildCourtsideModel } from '../utils/courtsideModel.js';
// Layout, rendering and poster artwork adapted from the supplied designs/篮球记分台(2).html.
// All durable match state is read from and written through the existing game store.
export function mountCourtsideDesk(root, store, integrations = {}) {
  const $=s=>root.querySelector(s), $$=s=>Array.from(root.querySelectorAll(s));
  let teams=['红队','黑队'], roster=[[],[]], q=0, clock=[0,0,0,0], lastPeriod=0, ended=false;
  const classes=['red','black'], TEAM_FOUL_LIMIT=5, isDemo=false;
  let snapshot, tab=0, team=0, focus=null, rosterTeam=0, showSwap=true, showTimeout=true;
  const benches=[false,false], expanded=[true,true];
  let noticeTimer, busy=false, disposed=false;
  const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
  const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const player=(t,i)=>roster[t]?.[i] ? '#'+safe(roster[t][i][0])+' '+safe(roster[t]?.[i]?.[1] || '已移除球员') : '已移除球员';
  const icon=n=>'<i data-lucide="'+n+'" aria-hidden="true"></i>';
  const btn=(action,id,txt,cls='',extra='')=>'<button type="button" data-do="'+action+'" data-id="'+id+'" class="'+cls+'" '+extra+'>'+txt+'</button>';
 const paths={
 history:'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
 users:'M3 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q6 3 0 7M19 15q3 1 3 6',
 ellipsis:'M5 12h.1m6.9 0h.1m6.9 0h.1','chevron-down':'m6 9 6 6 6-6','chevron-up':'m6 15 6-6 6 6',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7.5v.2',
 x:'M6 6l12 12M6 18 18 6',play:'M6 4v16l13-8Z',pause:'M8 5v14M16 5v14',
 timer:'M10 2h4M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 14l3-4M18 8l2-2',
 'arrow-left-right':'M3 7h18l-4-4M21 17H3l4 4','list-ordered':'M8 6h13M8 12h13M8 18h13M3 5h1v2M3 11h2l-2 2h2M3 17h2v2H3'
 };
 function icons(){
   $$('i[data-lucide]').forEach(el=>{
     const name=el.dataset.lucide;
     el.outerHTML='<svg data-lucide="'+name+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'" stroke-width="'+(name==='ellipsis'?3.7:name==='pause'?3:1.8)+'"/></svg>';
   });
   $$('[data-tooltip]').forEach(el=>el.title=el.dataset.tooltip);
 }
  function compute(){
    const data=buildCourtsideModel(store.snapshot());
    roster=data.roster; q=data.q; clock=data.times; lastPeriod=data.lastPeriod; ended=store.isGameEnded;
    teams=['红队','黑队'].map(t=>store.teamLabel(t));
    return data;
  }
  const current=()=>compute().now;
  const plays=()=>compute().points.flatMap(p=>p.event?[p.event]:[]);
  const lastAction=()=>snapshot.points.filter(p=>p.event&&p.q===q).at(-1)?.event;
  function notifySub(message){
    clearTimeout(noticeTimer); $('#sub-notice').textContent=message;
    if(message)noticeTimer=setTimeout(()=>{if(!disposed)$('#sub-notice').textContent=''},4000);
  }
  async function changePlayer(t,i,enter){
    const p=compute().players[t]?.[i];
    if(!p||p.isPlaying===enter)return '阵容已更新，请核对名单';
    const actual=store.players.find(a=>a.team===p.team&&String(a.number)===String(p.number)&&a.name===p.name);
    return await store.togglePlayer(actual)?'':'请核对场上人数或上场时限';
  }
 function quickChange(t,on,off){
   if(ended||!expanded[t])return '';
   const options=(list,down)=>list.map(i=>{
     const limited=snapshot.stats[t][i].limited;
     const title=player(t,i)+(limited?' 已达时限':down?' 下场':' 上场');
     return btn(down?'subout':'subin',t+'-'+i,'<b>'+safe(roster[t][i][0])+'</b><span>'+safe(roster[t]?.[i]?.[1] || '已移除球员')+'</span>'+(limited?'<small>限</small>':''),'candidate',
      'aria-label="'+title+'" '+(limited?'disabled title="已达时限"':''));
   }).join('');
   return '<div class="quick">'+
     '<div class="change-row off"><strong>↓ 下场</strong><div>'+(options(on,true)||'<span class="small">场上暂无球员</span>')+'</div></div>'+
     '<div class="change-row in"><strong>↑ 上场</strong><div>'+(options(off,false)||btn('roster','','＋ 添加替补','small'))+'</div></div></div>';
 }
 function summary(e){
   if(e.type==='rotation'){
     const names=ids=>ids.map(i=>player(e.t,i)).join('、');
     return safe(teams[e.t])+' '+[e.out.length&&('↓ '+names(e.out)+' 下场'),e.into.length&&('↑ '+names(e.into)+' 上场')].filter(Boolean).join('　');
   }
   if(e.type==='deduct'){
     const what=e.kind==='timeout'?'暂停':player(e.t,e.i)+(e.kind==='score'?' 得分':' 犯规');
     return safe(teams[e.t])+' '+what+' −'+e.amount+'（第'+(e.period+1)+'节 '+fmt(e.sec)+'）';
   }
   if(e.type==='enter')return safe(teams[e.t])+' '+player(e.t,e.i)+' 补位上场';
   if(e.type==='timeout')return safe(teams[e.t])+' 记录暂停';
   if(e.type==='swap')return safe(teams[e.t])+' '+player(e.t,e.i)+' 下，'+player(e.t,e.n)+' 上';
   const how=e.type==='foul'?'个人犯规':(['','罚球命中','两分命中','三分命中'][e.n] || ('得分更正 '+e.n));
   return safe(teams[e.t])+' '+player(e.t,e.i)+'　'+how;
 }
 function jersey(t){
   const face=t?'#242e3e':'#d93647',trim=t?'#c9d4e7':'#ffbac1';
   return '<svg class="jersey" viewBox="0 0 54 58" aria-hidden="true"><path d="M17 3 8 6Q10 22 3 24L6 54Q28 58 48 54L51 24Q44 22 46 6L37 3Q27 17 17 3Z" fill="'+face+'" stroke="'+trim+'" stroke-width="1.6"/><path d="M12 5Q14 21 5 27M42 5Q40 21 49 27M16 4Q27 21 38 4M6 49Q27 53 48 49" stroke="'+trim+'" fill="none" stroke-width="2"/><path d="m16 32 7-10h6l-7 10zm5 8 12-18h6L27 40z" fill="#fff" opacity=".94"/></svg>';
 }
 function teamFouls(t){
   const n=snapshot.quarters[q][t].fouls,full=n>=TEAM_FOUL_LIMIT;
   return '<span class="team-fouls'+(full?' foul-full':'')+'" title="'+safe(teams[t])+'本节犯规 '+n+' 次，满 '+TEAM_FOUL_LIMIT+' 次提醒">犯规 <b>'+n+'</b>'+(full?' 已满':'')+'</span>';
 }
 function teamBoard(t){
   const a=snapshot.quarters[q][t];
   return '<div class="identity"><div class="team-label">'+jersey(t)+safe(teams[t])+'</div><div class="period-pts">本节 <b>'+a.pts+'</b> 分</div><div class="counts" title="本节统计">'+teamFouls(t)+btn('timeouts',t,'暂停 <b>'+a.timeouts+'</b>','','title="本节暂停记录"')+'</div></div><div class="score">'+snapshot.score[t]+'</div>';
 }
 function row(t,i){
   const p=snapshot.stats[t][i],id=t+'-'+i,who=teams[t]+player(t,i);
   const s={...p,pts:p.periodPts,pf:p.periodPf};
   const action=btn('lessScore',id,'−1','minus','title="扣减本节最近一次得分" aria-label="'+who+' 减一分" '+(s.pts?'':'disabled'))+
     (s.on?[1,2,3].map(n=>btn('score',id+'-'+n,'+'+n,'','aria-label="'+who+' 加 '+n+' 分"')).join(''):
      s.limited?'<span class="small negative" style="grid-column:2/-1">已达时限</span>':btn('subin',id,'上场','outline','style="grid-column:2/-1"'));
   const fouls='<div class="counter'+(s.pf>=4?' warn':'')+'">'+
     btn('lessFoul',id,'−','minus','title="减一次犯规" aria-label="'+who+' 减一次犯规" '+(s.pf?'':'disabled'))+
     btn('player',id+'-2',s.pf,'value','title="犯规明细" aria-label="'+who+' 犯规 '+s.pf+' 次"')+
     btn('foul',id,'+','','title="加一次犯规" aria-label="'+who+' 加一次犯规"')+'</div>';
   return '<div class="lineup">'+btn('player',id+'-1','<span class="num">'+safe(roster[t][i][0])+'</span><span class="pn">'+safe(roster[t]?.[i]?.[1] || '已移除球员')+'</span>','person','data-tooltip="'+who+' · 查看在场影响"')+'<span class="min" data-time="'+id+'">'+fmt(s.periodTime)+'</span>'+btn('player',id+'-0',s.pts,'pts','title="得分明细" aria-label="'+who+' 得分明细 '+s.pts+' 分"')+'<div class="actions">'+action+'</div>'+fouls+btn('player',id+'-1',signed(s.pm),'pm '+(s.pm>0?'positive':s.pm<0?'negative':''),'title="在场影响" aria-label="'+who+' 在场影响"')+'</div>';
 }
 function lineup(t){
   const on=[],off=[],timeouts=snapshot.quarters[q][t].timeouts;
   snapshot.order[t].forEach(i=>(snapshot.stats[t][i].on?on:off).push(i));
   const counter='<div class="counter timeouts">'+btn('lessTimeout',t,'−','minus','aria-label="'+safe(teams[t])+' 本节减一次暂停" title="减本节一次暂停" '+(timeouts?'':'disabled'))+
    btn('timeouts',t,'暂停 '+timeouts,'value','title="本节暂停明细"')+
    btn('timeout',t,'+','','aria-label="'+safe(teams[t])+' 记一次暂停" title="只记录暂停次数，不停表"')+'</div>';
   return '<div class="team-head"><strong>'+safe(teams[t])+'</strong><div class="team-meta"><small>在场 '+on.length+'/5</small>'+teamFouls(t)+'</div>'+counter+
     (ended?'':btn('swap',t,'换人'+icon(expanded[t]?'chevron-up':'chevron-down'),'','aria-expanded="'+expanded[t]+'"'))+'</div>'+
     '<div class="rotation-area'+(Math.ceil(off.length/6)<Math.ceil(off.length/5)?' dense':'')+'">'+quickChange(t,on,off)+'</div><div class="court-list">'+
     '<div class="lineup head"><span>球员</span><span class="min-head">本节<br>上场</span><span>本节<br>得分</span><span>记分</span><span>本节犯规</span><span class="pm">全场 ±</span></div>'+
     on.map(i=>row(t,i)).join('')+'</div><div class="bench-list"><div class="bench">'+btn('bench',t,'替补数据 · '+off.length+'<span class="bench-names">'+off.map(i=>player(t,i)).join('　')+'</span>'+icon(benches[t]?'chevron-up':'chevron-down'),'','aria-expanded="'+benches[t]+'"')+'</div>'+(benches[t]?off.map(i=>row(t,i)).join(''):'')+'</div>';
 }
  function drawTimes(){
    snapshot=compute();
    $('#court-time').textContent=fmt(snapshot.now);
    $$('[data-period-clock]').forEach(el=>{const n=Number(el.dataset.periodClock);el.textContent=fmt(n<0?snapshot.duration:snapshot.times[n])});
    $$('[data-time]').forEach(el=>{
      const [t,i]=el.dataset.time.split('-').map(Number),s=snapshot.stats[t]?.[i]; if(!s)return;
      el.textContent=fmt(s.periodTime);el.classList.toggle('over',s.warning);
      el.closest('.lineup')?.classList.toggle('time-warning',s.warning);
    });
  }
  function save(){ $('.league').textContent=(store.isCompany?'公司比赛':'日常比赛')+' · 已存本机' }
 function draw(){
   snapshot=compute();
   $('#court-period').textContent='第 '+(q+1)+' 节';
   $('#court-state').textContent=ended?'已结束':!store.isGameRunning?'已暂停':'进行中';
   $('#court-state').classList.toggle('go',store.isGameRunning);
   $('#court-toggle').innerHTML=ended?'全场统计':!store.isGameRunning?icon('play')+(current()>0?'继续计时':'开始计时'):icon('pause')+'暂停计时';
   $('#court-prev').disabled=ended||q===0;
   $('#court-next').disabled=ended;
   $('#court-next').textContent=q===3?'结束比赛':'下一节';
   $('#court-red').innerHTML=teamBoard(0);$('#court-black').innerHTML=teamBoard(1);
   const e=lastAction();
   $('#court-last').innerHTML=e?'<span>第 '+(e.q+1)+' 节　'+fmt(e.at)+'</span><strong>'+summary(e)+'</strong><span class="lastscore">'+snapshot.score.join(' ∶ ')+'</span>':'本节暂无记录';
   [0,1].forEach(t=>{
     const node=t?$('#court-away'):$('#court-home');
     node.innerHTML=lineup(t);node.classList.toggle('selected',t===team);
     const switcher=$$('.switcher button')[t];switcher.className=classes[t];switcher.textContent=teams[t];switcher.setAttribute('aria-pressed',String(t===team));
   });
   if(ended)$$('.squads button:not([data-do="bench"],[data-do="player"],[data-do="timeouts"])').forEach(b=>b.disabled=true);
   drawTimes();drawReport();icons();save();
 }
 function table(){
   const k=q;
   let s='<table class="stats"><thead><tr><th>队伍</th>'+clock.map((_,i)=>'<th class="'+(i===k?'now':'')+'">第'+(i+1)+'节</th>').join('')+'<th>合计</th></tr></thead><tbody>';
   s+='<tr><td>计时</td>'+snapshot.times.map((v,i)=>'<td class="'+(i===q?'now':'')+'">'+(i<=lastPeriod?'<span data-period-clock="'+i+'">'+fmt(v)+'</span>':'—')+'</td>').join('')+'<td><b data-period-clock="-1">'+fmt(snapshot.duration)+'</b></td></tr>';
   for(const [key,label] of [['pts','得分'],['fouls','犯规'],['timeouts','暂停']]){
     for(const t of [0,1]){
       const values=snapshot.quarters.map(a=>a[t][key]);
       s+='<tr><td>'+safe(teams[t])+' '+label+'</td>'+values.map((v,i)=>{
         const cell=key==='fouls'&&v>=TEAM_FOUL_LIMIT?'<span class="foul-full">'+v+' 已满</span>':v;
         return '<td class="'+(i===k?'now':'')+'">'+(i<=lastPeriod?cell:'—')+'</td>';
       }).join('')+'<td><b>'+values.reduce((n,v)=>n+v,0)+'</b></td></tr>';
     }
   }
   return s+'</tbody></table>';
 }
 function reduction(e){
   return e.type==='score'?'减 '+e.n+' 分':e.type==='foul'?'减 1 次犯规':'减 1 次暂停';
 }
 function records(f=q){
   const rows=snapshot.points.filter(p=>p.event&&(f===4||p.q===f)).reverse();
   return '<div class="events">'+(rows.map(p=>'<div class="event"><time>第'+(p.q+1)+'节 '+fmt(p.sec)+'</time><span>'+summary(p.event)+'</span><b>'+p.score.join(' ∶ ')+'</b>'+(!ended&&p.q===q&&p.event.n>0&&['score','timeout','foul'].includes(p.event.type)?btn('correct',p.event.index,reduction(p.event),'outline minus'):'')+'</div>').join('')||'<p class="muted">本节暂无记录</p>')+'</div>';
 }
 function drawReport(){
   $$('.views [data-do="view"]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.id===tab)));
   const el=$('#court-report');
   if(tab!==0){el.innerHTML=tab===1?table():records(4);return}
   el.innerHTML='<div class="legend"><span class="key red">'+safe(teams[0])+'</span><span class="key black">'+safe(teams[1])+'</span><label><input type="checkbox" id="show-timeout" '+(showTimeout?'checked':'')+'><span style="color:#bf6c08">▲</span>暂停</label><label><input type="checkbox" id="show-swap" '+(showSwap?'checked':'')+'><span style="color:#0b976e">●</span>换人</label><span class="diff">当前分差 '+Math.abs(snapshot.score[0]-snapshot.score[1])+'　最大分差 '+snapshot.gap+'</span></div><canvas class="plot" aria-label="两队累计比分走势"></canvas><div id="court-readout" class="small"></div>';
   $('#show-timeout').onchange=e=>{showTimeout=e.target.checked;plot(focus)};
   $('#show-swap').onchange=e=>{showSwap=e.target.checked;plot(focus)};
   const canvas=$('.plot');
   function preview(e){
     const box=canvas.getBoundingClientRect(),x=(e.clientX-box.left-28)/Math.max(1,box.width-42);
     return snapshot.points.reduce((best,p,i)=>Math.abs(p.at-x*snapshot.duration)<=Math.abs(snapshot.points[best].at-x*snapshot.duration)?i:best,0);
   }
   canvas.onpointermove=e=>{if(focus===null)plot(preview(e))};
   canvas.onpointerleave=()=>plot(focus);
   canvas.onclick=e=>{const idx=preview(e);focus=focus===idx?null:idx;plot(focus)};
   plot(focus);
 }
 function plot(idx=null){
   const c=$('.plot');if(!c||!c.clientWidth)return;
   const w=c.clientWidth,h=c.clientHeight,ratio=globalThis.devicePixelRatio||1;
   c.width=w*ratio;c.height=h*ratio;
   const ctx=c.getContext('2d');
   function color(key){
     c.style.color='var(--'+key+')';return getComputedStyle(c).color;
   }
   ctx.scale(ratio,ratio);ctx.font='11px system-ui';ctx.textBaseline='middle';
   const max=Math.max(10,Math.ceil(Math.max(...snapshot.score)/10)*10),end=Math.max(1,snapshot.duration);
   const x=n=>28+(w-42)*n/end,y=n=>h-25-(h-37)*n/max;
   function stroke(a,b,d,e,col){ctx.beginPath();ctx.strokeStyle=col;ctx.moveTo(a,b);ctx.lineTo(d,e);ctx.stroke()}
   ctx.fillStyle=color('quiet');ctx.textAlign='right';
   for(let i=0;i<=4;i++){let v=Math.round(i*max/4);stroke(28,y(v),w-14,y(v),color('line'));ctx.fillText(v,21,y(v))}
   let offset=0;ctx.textAlign='center';
   for(let j=0;j<=lastPeriod;j++){
     const length=snapshot.times[j];
     if(j)stroke(x(offset),10,x(offset),h-24,color('line'));
     if(x(length)-28>39)ctx.fillText('第'+(j+1)+'节',x(offset+length/2),h-10);
     offset+=length;
   }
   const colors=[color('r'),color('b')];
   for(const t of [1,0]){
     ctx.strokeStyle=colors[t];ctx.lineWidth=2.3;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(x(0),y(0));let last=0;
     for(const p of snapshot.points){
       ctx.lineTo(x(p.at),y(last));last=p.score[t];ctx.lineTo(x(p.at),y(last));
     }
     ctx.lineTo(x(end),y(last));ctx.stroke();
   }
   for(const p of snapshot.points){
     const type=p.event?.type;
     const isSwap=type==='rotation'||type==='swap'||type==='enter';
     if(!(isSwap&&showSwap)&&!(type==='timeout'&&showTimeout))continue;
     const a=x(p.at),b=y(p.score[p.event.t]);
     ctx.beginPath();
     if(isSwap){ctx.arc(a,b,4.5,0,Math.PI*2);ctx.fillStyle='#0b976e'}
     else{ctx.moveTo(a,b-6);ctx.lineTo(a+6,b+4);ctx.lineTo(a-6,b+4);ctx.closePath();ctx.fillStyle='#ed9228'}
     ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.2;ctx.stroke();
   }
   const currentPoint=snapshot.points[idx];
   const at=currentPoint?currentPoint.at:end,score=currentPoint?currentPoint.score:snapshot.score;
   if(currentPoint){ctx.lineWidth=1;ctx.setLineDash([3,3]);stroke(x(at),6,x(at),h-23,color('quiet'))}
   for(const t of [0,1]){ctx.beginPath();ctx.arc(x(at),y(score[t]),3.7,0,Math.PI*2);ctx.fillStyle=colors[t];ctx.fill()}
   const label=currentPoint?.event?summary(currentPoint.event):'开场';
   const members=currentPoint?.on||[[],[]];
   $('#court-readout').innerHTML=currentPoint?'第 '+(currentPoint.q+1)+' 节　'+fmt(currentPoint.sec)+'　'+safe(teams[0])+' '+score[0]+' ∶ '+score[1]+' '+safe(teams[1])+'　·　'+label+(focus===null?'':'　· 已锁定，再次点击同一位置解除')+'<br>'+members.map((r,t)=>teams[t]+'在场　'+r.map(i=>safe(roster[t]?.[i]?.[1] || '已移除球员')).join('、')).join('　　 '):'悬停查看当时的比分与阵容，点击锁定。';
 }
 const overlay=$('#court-overlay');
 function openPanel(title,body,poster=false){
   $('.dialog').classList.toggle('wide',title==='球员配置');
   $('.dialog').classList.toggle('poster',poster);
   $('#court-dtitle').textContent=title;$('#court-body').innerHTML=body;
   overlay.hidden=false;$('.dialog').scrollTop=0;icons();$('.deck').inert=true;$('.bar').inert=true;$('.dhead button').focus({preventScroll:true});
 }
 function close(){overlay.hidden=true;$('.deck').inert=false;$('.bar').inert=false}
 const signed=n=>n>0?'+'+n:String(n);
  function impact(p,t){
    if(!p.impact?.available)return '<p class="note">'+safe(p.impact?.reason||'暂无可核对的出场记录')+'</p>';
   const groups=[[p.total,p.forPts,p.againstPts],[Math.max(0,snapshot.duration-p.total),snapshot.score[t]-p.forPts,snapshot.score[1-t]-p.againstPts]];
   const net=groups.map(([s,a,b])=>s>0?(a-b)*60/s:null);
   const format=n=>n===null?'—':(n>0?'+':'')+n.toFixed(3);
   const rows=groups.map(([s,a,b],k)=>'<tr><td>'+(k?'不在场':'在场')+'</td><td>'+(s/60).toFixed(2)+'</td><td>'+(s?(a*60/s).toFixed(3):'—')+'<small>得 '+a+' 分</small></td><td>'+(s?(b*60/s).toFixed(3):'—')+'<small>失 '+b+' 分</small></td><td><b>'+format(net[k])+'</b></td></tr>').join('');
   const diff=net[0]===null?'暂无有效上场时间。':net[1]===null?'全程在场，暂无离场对照。':'在场和离场的净得分差　<b>'+format(net[0]-net[1])+'</b> 分 / 分钟';
   return '<table class="stats"><thead><tr><th>时段</th><th>分钟</th><th>得分/min</th><th>丢分/min</th><th>净得分/min</th></tr></thead><tbody>'+rows+'</tbody></table><div class="note">'+diff+'</div><p class="muted">按本场开表时间统计球队每分钟得失分，暂停期间不累计时间。对比结果也会受到队友和对方阵容影响。</p>';
 }
 function viewPlayer(t,i,mode=0){
   const p=snapshot.stats[t][i],id=t+'-'+i;
   const list=snapshot.points.filter(a=>a.event&&a.q===q&&a.event.t===t&&a.event.i===i&&['score','foul'].includes(a.event.type)).reverse();
   const rows=list.filter(a=>a.event.type===(mode===2?'foul':'score')).map(point=>'<div class="event"><time>第'+(point.q+1)+'节 '+fmt(point.sec)+'</time><span>'+(point.event.type==='foul'?'个人犯规':['','罚球','两分球','三分球'][point.event.n]+'　<strong>+'+point.event.n+'</strong>')+'</span><b>'+point.score.join(' ∶ ')+'</b>'+(ended?'':btn('minusOne',point.event.index,mode===2?'− 犯规':'−1 分','outline minus'))+'</div>').join('');
   const stats=[['全场得分',p.pts],['全场犯规',p.pf],['正负值',signed(p.pm)],['累计上场',fmt(p.total)]];
   const tiles='<div class="tiles small">'+stats.map(([a,b])=>'<div>'+a+'<strong>'+b+'</strong></div>').join('')+'</div>';
   const tabs='<div class="mini">'+['得分明细','在场影响','犯规记录'].map((a,j)=>btn('player',id+'-'+j,a,mode===j?'active':'')).join('')+'</div>';
   const counts=['罚球','两分球','三分球'].map((a,j)=>a+' '+list.filter(v=>v.event.type==='score'&&v.event.n===j+1).length+' 次').join('　');
   const body=mode===1?impact(p,t):'<p class="muted">'+(mode===0?counts:('本节犯规 '+p.periodPf)+' 次')+'</p><div class="events">'+(rows||'暂无记录')+'</div>';
   const profile=btn('career',id,'职业生涯在场影响','outline')+'<div class="card-top">'+face(t,roster[t][i])+'<strong>'+safe(teams[t])+' #'+safe(roster[t][i][0])+'</strong>'+btn('poster',id,'个人战报 ›','to-card')+'</div>';
   openPanel(roster[t][i][1]+' · 球员数据',profile+tiles+'<div class="small">'+(p.on?'在场 · 本次上场 '+fmt(p.stint):'已下场或尚未出场')+'　·　第 '+(q+1)+' 节上场 '+fmt(p.periodTime)+' · 得分 '+p.periodPts+' · 犯规 '+p.periodPf+'</div>'+tabs+body);
 }
  const pool=store.presetPlayers.map(p=>[String(p.number),p.name]);
  let draft,fresh,allPool;
 const key=a=>a[0]+'|'+a[1];
 const contains=(list,p)=>list.some(a=>key(a)===key(p));
 function editRoster(isNew=false){
   fresh=isNew;draft=roster.map(r=>r.slice());rosterTeam=0;
   allPool=pool.concat(roster.flat().filter(p=>!contains(pool,p)));
   const body='<div class="mini">'+['本场名单','新比赛选人'].map((s,k)=>btn('mode',k,s,k===+fresh?'active':'')).join('')+'</div>'+
     '<div class="muted">'+(fresh?'每队前 5 名首发，少于 5 人也可以开赛。确认新建后替换本场数据。':'本场首发和已出场球员已锁定，可增补或移除未上场的替补。调整首发请切到「新比赛选人」。')+'</div>'+
     '<div class="pick"></div><div class="pick-bar">'+teams.map((a,t)=>btn('target',t,'加入'+safe(a),'outline '+classes[t])).join('')+
     '<input id="new-num" maxlength="2" inputmode="numeric" placeholder="号码" aria-label="号码"><input id="new-name" maxlength="12" placeholder="球员姓名" aria-label="球员姓名">'+btn('custom','','＋ 添加','outline')+
     '<input type="search" placeholder="搜索姓名或号码" id="search" aria-label="搜索预设球员"></div><h3>预设球员池 <span class="small">· '+allPool.length+' 人</span></h3><div class="pool"></div>'+
     '<div class="pick-footer"><div id="court-error" role="alert"></div>'+btn('close','','取消')+btn('saveTeam','',fresh?'下一步':'保存名单','primary')+'</div>';
   openPanel('球员配置',body);
   $('#search').oninput=drawPool;
   showDraft();
 }
  function locked(t,p){
    if(fresh)return false;
    const member=snapshot.players[t].find(a=>String(a.number)===String(p[0])&&a.name===p[1]);
    return member&&(member.isPlaying||member.totalTime+member.currentTime>0||store.gameDetails.some(e=>e.team===member.team&&e.player===member.name&&['sub-in','sub-out','score','foul'].includes(e.type)));
  }
 function showDraft(){
   if($('.new-confirm')){
     $('.new-confirm').remove();
     const b=$('[data-do="confirmRoster"]');b.textContent='下一步';b.dataset.do='saveTeam';
   }
   $('#court-error').textContent='';
   $('.pick').innerHTML=draft.map((r,t)=>'<div class="picked '+classes[t]+'"><div class="flex"><strong>'+safe(teams[t])+' · '+r.length+' 人</strong>'+(fresh?btn('empty',t,'清空','small','style="margin-left:auto"'):'')+'</div><div class="flex" style="margin-top:10px">'+r.map((p,i)=>btn('drop',t+'-'+i,(fresh&&i<5?'首发 ':'')+'#'+safe(p[0])+' '+safe(p[1])+(locked(t,p)?'':' ×'),'chip',locked(t,p)?'disabled':'')).join('')+'</div></div>').join('');
   $$('[data-do="target"]').forEach(b=>b.classList.toggle('chosen',+b.dataset.id===rosterTeam));
   drawPool();
 }
 function drawPool(){
   const search=$('#search').value.trim().toLowerCase();
   $('.pool').previousElementSibling.querySelector('span').textContent='· '+allPool.length+' 人';
   $('.pool').innerHTML=allPool.map((p,i)=>{
     if(!key(p).toLowerCase().includes(search))return '';
     const owner=draft.findIndex(r=>contains(r,p));
     return btn('pick',i,'<b>'+safe(p[0])+'</b><span>'+safe(p[1])+'</span><em>'+(owner===-1?'＋':safe(teams[owner]))+'</em>',classes[owner]||classes[rosterTeam],owner===-1?'':'disabled');
   }).join('')||'<span class="muted">未找到球员</span>';
 }
 function problem(msg){$('#court-error').textContent=msg}
 function join(p){
   if(!/^[0-9]{1,2}$/.test(p[0])||!p[1])return problem('请填写姓名和一到两位号码。');
   if(contains(draft.flat(),p))return problem('该球员已在名单中。');
   if(draft[rosterTeam].some(a=>String(a[0])===String(p[0])))return problem(teams[rosterTeam]+'已有 '+p[0]+' 号，请更换号码。');
   draft[rosterTeam].push(p);
   if(!contains(allPool,p))allPool.push(p);
   $('#new-num').value='';$('#new-name').value='';showDraft();
 }
  async function saveRoster(){return store.applyCourtRoster(draft,fresh)}
  const storageKey='basketball-stat:portrait:'+(store.isCompany?'company':'daily');
 function leaders(data){
   const rows=roster.flatMap((r,t)=>r.map((p,i)=>({t,i,p,s:data.stats[t][i]})));
   rows.sort((a,b)=>b.s.pts-a.s.pts||b.s.total-a.s.total);
   let rank=0;
   rows.forEach((r,k)=>{
     if(k===0||r.s.pts!==rows[k-1].s.pts)rank=k+1;
     r.rank=r.s.pts?rank:null;
   });
   return rows;
 }
 function reportData(data,t,i){
   const list=leaders(data),{s,p,rank}=list.find(r=>r.t===t&&r.i===i);
   const byPeriod=[0,0,0,0],made=[0,0,0];
    for(const {event:e} of data.points){
      if(e?.type!=='score'||e.t!==t||e.i!==i)continue;
     byPeriod[e.q]+=e.n;if([1,2,3].includes(e.n))made[e.n-1]++;
   }
   const tie=rank&&list.some(r=>r.rank===rank&&(r.t!==t||r.i!==i));
   const title=rank===1?(tie?'并列得分榜首':'得分榜首'):rank?(tie?'并列第 ':'得分第 ')+rank+' 名':s.played?'本场出战':'未出场';
   return {t,p,s,title,score:data.score,byPeriod,made,last:lastPeriod,final:ended,demo:isDemo};
 }
 const avatarCache=new Map();
 function avatarKey(p){return storageKey+':avatar:'+key(p)}
 function portrait(p){
   const id=avatarKey(p);
   if(!avatarCache.has(id)){
     let uri='';
     try{uri=localStorage.getItem(id)||''}catch{}
     avatarCache.set(id,/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(uri)?uri:'');
   }
   return avatarCache.get(id);
 }
 function storePortrait(p,uri){
   const id=avatarKey(p);
   avatarCache.set(id,uri);
   try{if(uri)localStorage.setItem(id,uri);else localStorage.removeItem(id);return true}
   catch{return false}
 }
 function face(t,p){
   const uri=portrait(p);
   return uri?'<img class="headshot" src="'+uri+'" alt="">':'<span class="headshot '+classes[t]+'">'+safe(p[0])+'</span>';
 }
 function showLeaders(){
   const data=compute(),rows=leaders(data);
   const body=rows.map(({t,i,p,s,rank})=>btn('poster',t+'-'+i,
     '<span class="rank'+(rank===1?' first':'')+'">'+(rank||'–')+'</span>'+face(t,p)+
     '<span><strong>'+safe(p[1])+'</strong><small>'+safe(teams[t])+' #'+safe(p[0])+' · '+(s.played?'上场 '+fmt(s.total):'未出场')+'</small></span>'+
     '<b class="rank-score">'+s.pts+'</b><span>›</span>','rank-row','aria-label="'+player(t,i)+'，'+s.pts+' 分，查看个人战报"')).join('');
   openPanel('个人战报 · 得分榜','<div class="muted">'+(ended?'终场':'当前')+'　'+safe(teams[0])+' '+data.score.join(' ∶ ')+' '+safe(teams[1])+'　·　选球员查看战报</div><div class="rank-list">'+(body||'暂无球员')+'</div>');
 }

 // The same full-resolution image is used for preview, long press, download and sharing.
 function paintPoster(canvas,d,photo){
   canvas.width=1080;canvas.height=1350;
   const c=canvas.getContext('2d');
   c.scale(2,2);
   const {t,p:[num,name],s,score,title,byPeriod,made,last,final,demo}=d;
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
   text((demo?'演示比赛  /  ':'')+'个人战报',507,36,15,600,white,'right');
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
   text(teams[t]+'   /   #'+num,203,107,20,700,'#fff1d8');
   text(name,201,155,43,800,white,'left',304);
   const tagW=title.length*15+26;
   shape([[204,191],[204+tagW,191],[196+tagW,221],[196,221]],orange);
   text(title,200+tagW/2,207,15,700,ink,'center',tagW-14);
   rect(0,250,540,310,'#fbfaf6');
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
 function readPicture(src){
   return new Promise((resolve,reject)=>{
     const img=new Image();
     img.onload=()=>resolve(img);img.onerror=reject;img.src=src;
   });
 }
 async function squarePortrait(file){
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
 function showPoster(t,i,warning=''){
   const data=reportData(compute(),t,i),p=data.p,uri=portrait(p);
   openPanel('个人战报 · '+p[1],
     '<div class="card-top">'+btn('leaders','','‹ 得分榜','outline')+
     '<input type="file" id="pick-avatar" accept="image/*" hidden>'+
     (uri?'<button type="button" id="remove-face">移除头像</button>':'')+
     '<button type="button" class="outline" id="change-face">'+(uri?'更换头像':'上传头像')+'</button></div>'+
     '<div class="poster-preview"><img id="poster-img" alt="'+safe(p[1])+'，'+data.s.pts+' 分，上场 '+fmt(data.s.total)+'，正负值 '+signed(data.s.pm)+'，犯规 '+data.s.pf+' 次"></div>'+
     '<div class="share-bar"><button id="save-card" type="button" class="primary" disabled>保存图片</button><button id="share-card" type="button" class="primary" hidden>分享战报</button></div>'+
     '<div class="poster-hint" role="status"></div>',true);
   const img=$('#poster-img'),input=$('#pick-avatar'),change=$('#change-face'),remove=$('#remove-face');
   const saveBtn=$('#save-card'),shareBtn=$('#share-card'),hint=$('.poster-hint');
   const active=()=>!overlay.hidden&&img.isConnected;
   const refresh=src=>{
     if(!active())return;
     const ok=storePortrait(p,src);
     showPoster(t,i,ok?'':'本机存储不可用，头像修改仅本次有效。');
   };
   change.onclick=()=>input.click();
   if(remove)remove.onclick=()=>refresh('');
   input.onchange=async()=>{
     const file=input.files[0];if(!file)return;
     input.value='';change.disabled=true;hint.textContent='正在处理头像…';
     try{refresh(await squarePortrait(file))}
     catch{change.disabled=false;hint.textContent='无法读取图片，请换一张 JPG 或 PNG 照片。'}
   };
   const render=pic=>{
     if(!active())return;
     const canvas=document.createElement('canvas');
     paintPoster(canvas,data,pic);
     img.src=canvas.toDataURL('image/png');
     const filename=(teams[t]+'-'+p[0]+'号-'+p[1]+'-个人战报.png').replace(/[\\/:*?"<>|]/g,'_');
     hint.textContent=warning||'头像仅保存在本机。手机上也可长按战报图片保存。';
     saveBtn.disabled=false;
     saveBtn.onclick=()=>{
        canvas.toBlob(blob=>{
          if(!blob)return;
          const url=URL.createObjectURL(blob),link=document.createElement('a');
          link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();
          setTimeout(()=>URL.revokeObjectURL(url),5000);
        },'image/png');
     };
     if(!navigator.share||!navigator.canShare||!canvas.toBlob||!window.File)return;
     canvas.toBlob(blob=>{
       if(!blob||!active())return;
       const files=[new File([blob],filename,{type:'image/png'})];
       if(!navigator.canShare({files}))return;
       saveBtn.className='outline';shareBtn.hidden=false;
       shareBtn.onclick=async()=>{
         try{await navigator.share({files})}
         catch(e){if(e.name!=='AbortError')hint.textContent='无法直接分享，请保存图片后发送给队友。'}
       };
     },'image/png');
   };
   if(uri)readPicture(uri).then(render,()=>{warning='头像读取失败，请重新上传。';render(null)});
   else render(null);
 }
 function csv(){
   const data=compute(),scored=plays().filter(e=>e.type==='score');
   const rows=[['球队','球衣号码','球员','上场时间','得分','犯规','正负值','在场球队得分','在场球队丢分','罚球命中','两分命中','三分命中']];
   for(const t of [0,1])data.stats[t].forEach((s,i)=>{
     const a=roster[t][i];
     rows.push([teams[t],String(a[0]),a[1],fmt(s.total),s.pts,s.pf,s.pm,s.forPts,s.againstPts,...[1,2,3].map(n=>scored.filter(e=>e.t===t&&e.i===i&&e.n===n).length)]);
   });
   rows.push([],['节次','球队','得分','犯规','暂停','本节计时']);
   data.quarters.slice(0,lastPeriod+1).forEach((r,j)=>r.forEach((s,t)=>rows.push([j+1,teams[t],s.pts,s.fouls,s.timeouts,fmt(data.times[j])])));
   rows.push([],['节次','本节计时','球队','事件','球员','得分变化','换上','红队比分','黑队比分']);
   for(const p of data.points.slice(1)){
     const e=p.event,t=e.t,who=i=>'#'+roster[t][i].join(' ');
     if(e.type==='rotation'){
       rows.push([e.q+1,fmt(e.at),teams[t],e.out.length?(e.into.length?'换人':'下场'):'上场',e.out.map(who).join('、'),'',e.into.map(who).join('、'),...p.score]);continue;
     }
     if(e.type==='deduct'){
       rows.push([e.q+1,fmt(e.at),teams[t],{score:'更正得分',timeout:'更正暂停',foul:'更正犯规'}[e.kind]+' −'+e.amount+'（第'+(e.period+1)+'节 '+fmt(e.sec)+'）',e.kind==='timeout'?'':who(e.i),'','',...p.score]);continue;
     }
     rows.push([e.q+1,fmt(e.at),teams[t],{score:'得分',swap:'换人',enter:'补位',foul:'犯规',timeout:'暂停'}[e.type],e.type==='timeout'?'':who(e.i),e.type==='score'?e.n:'',e.type==='swap'?who(e.n):'',...p.score]);
   }
   const encode=v=>'"'+(typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"';
   const a=document.createElement('a');a.download='篮球比赛统计-'+new Date().toISOString().slice(0,10)+'.csv';
   a.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(encode).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }
 function periods(){
   if(ended){openPanel('全场统计 · '+snapshot.score.join(' ∶ '),table()+'<div class="end">'+btn('resume','','恢复第四节','outline')+btn('csv','','导出 CSV','outline')+btn('leaders','','个人战报','primary')+'</div>');return}
   const choices='<div class="period-choices">'+clock.map((_,i)=>btn('period',i,'第 '+(i+1)+' 节',i===q?'primary':'outline',i>lastPeriod+1?'disabled':'')).join('')+'</div>';
   openPanel('分节统计',choices+table()+'<p class="muted" style="margin-top:14px">切换后沿用该节的计时和阵容。计时中切节会继续计时，暂停时切节仍暂停。</p><div class="end">'+btn('prev','','上一节','outline',q===0?'disabled':'')+btn('next','',q===3?'结束比赛':'下一节','primary')+'</div>');
 }
 function ask(title,text,action,id,label){
   openPanel(title,'<p>'+text+'</p><div class="end">'+btn('close','','取消')+btn(action,id,label,'primary')+'</div>');
 }
 function allRecords(filter=4){
   openPanel('比赛明细','<div class="flex" style="margin-bottom:10px">'+[4,0,1,2,3].map(k=>btn('filter',k,k===4?'全部':'第'+(k+1)+'节',filter===k?'primary':'outline')).join('')+'</div>'+records(filter));
 }
  function update(){ focus=null;close();draw() }
  function rules(){openPanel('记分与计时','<p>每节独立计时。切节保持当前的走表或暂停状态；顶部比分、累计上场和正负值按全场统计。</p><p>上下场区可连续换下或换上多人，每队最多同时5人在场。姓名、得分和犯规数字可点开明细。</p><p>暂停加减只统计本节次数，需要停表请另点「暂停计时」。记分和犯规在开表后操作；减分会更正本节原始得分事件和当时的正负值。</p>'+(!store.isCompany?'<p>各队独立按实际出场人数计算：8人须少于75分钟，9人及以上须少于70分钟。超过60分钟标红，达到上限自动下场，禁止再次上场。</p>':'')+'<p>记录沿用当前浏览器的比赛数据库，页面恢复后保持暂停。开始新比赛前请先导出或归档。</p>')}
  async function clicked(e){
    if(e.target===overlay){close();return}
    const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
    if(busy&&b.dataset.do!=='close')return;
    const action=b.dataset.do,[t,i,n]=(b.dataset.id||'0').split('-').map(Number);
    try {
      switch(action){
        case 'close':close();return;
        case 'leaders':snapshot=compute();showLeaders();return;
        case 'poster':snapshot=compute();showPoster(t,i);return;
        case 'career':close();integrations.career?.(snapshot.players[t][i].name);return;
        case 'view':tab=t;focus=null;drawReport();return;
        case 'team':team=t;draw();return;
        case 'bench':benches[t]=!benches[t];draw();return;
        case 'swap':expanded[t]=!expanded[t];draw();return;
        case 'player':snapshot=compute();viewPlayer(t,i,n);return;
        case 'timeouts':{
          snapshot=compute();const entries=plays().filter(v=>v.type==='timeout'&&v.q===q&&v.t===t).reverse();
          openPanel(teams[t]+' · 第 '+(q+1)+' 节暂停记录','<p class="muted">只登记次数，计时独立控制。</p><div class="events">'+(entries.map(v=>'<div class="event"><time>第'+(v.q+1)+'节 '+fmt(v.at)+'</time><span>暂停 +1</span>'+(!ended?btn('minusOne',v.index,'− 暂停','outline minus'):'')+'</div>').join('')||'本节暂无暂停')+'</div>'+(!ended?'<div class="end">'+btn('timeout',t,'记录暂停 +1','primary')+'</div>':''));return;
        }
        case 'periods':snapshot=compute();periods();return;
        case 'records':snapshot=compute();allRecords();return;
        case 'filter':allRecords(t);return;
        case 'correct':{
          const entry=plays().find(v=>v.index===t);if(!entry||ended||entry.q!==q)return;
          ask('确认'+reduction(entry)+'？','第 '+(q+1)+' 节 '+fmt(entry.at)+' · '+summary(entry),'remove',t,'确认'+reduction(entry));return;
        }
        case 'newgame':if(store.isCompany){close();integrations.setup?.();return}editRoster(true);return;
        case 'roster':editRoster(false);return;
        case 'mode':if(t&&store.isCompany){close();integrations.setup?.();return}editRoster(!!t);return;
        case 'target':rosterTeam=t;showDraft();return;
        case 'empty':draft[t]=[];rosterTeam=t;showDraft();return;
        case 'drop':draft[t].splice(i,1);rosterTeam=t;showDraft();return;
        case 'pick':join(allPool[t]);return;
        case 'custom':join([$('#new-num').value.trim(),$('#new-name').value.trim()]);return;
        case 'rules':rules();return;
        case 'settings':openPanel('比赛管理','<div class="flex">'+btn('periods','','分节与切节','outline')+btn('rules','','操作说明','outline')+btn('data','','导入 / 导出','outline')+btn('history','','历史比分','outline')+(!store.isCompany?btn('annual','','年度统计','outline'):'')+btn('workspace','',store.isCompany?'日常比赛':'公司比赛','outline')+(store.isCompany?btn('company','','对阵 / 归档','outline'):'')+btn('logout','','退出登录','outline')+'</div><p class="muted" style="margin-top:14px">新界面继续使用现有比赛数据库和JSON文件；历史比赛、年度排名与职业生涯统计可继续查看。</p><div class="end">'+btn('csv','','导出 CSV','outline')+btn('reset','','清空本场记录','outline','style="color:var(--r)"')+'</div>');return;
        case 'history':case 'annual':case 'workspace':case 'logout':close();integrations.navigate?.(action);return;
        case 'company':close();integrations.setup?.();return;
        case 'data':close();integrations.data?.();return;
        case 'reset':ask('清空本场记录？','请先导出原始JSON，或归档公司比赛。','clear',0,'继续');return;
        case 'csv':snapshot=compute();csv();return;
      }
      if(busy)return;
      busy=true;
      const state=compute(),p=state.players[t]?.[i];
      const actual=p&&store.players.find(a=>a.team===p.team&&String(a.number)===String(p.number)&&a.name===p.name);
      switch(action){
        case 'score':if(actual)await store.updateScore(actual,n);break;
        case 'foul':if(actual)await store.addFoul(actual);break;
        case 'lessScore':case 'lessFoul':case 'lessTimeout':{
          const kind={lessScore:'score',lessFoul:'foul',lessTimeout:'timeout'}[action];
          const source=plays().reverse().find(v=>v.type===kind&&v.t===t&&v.q===q&&(kind==='timeout'||v.i===i)&&v.n>0);
          if(source)await store.correctCourtEvent(source.index,1);break;
        }
        case 'remove':case 'minusOne':{
          const source=plays().find(v=>v.index===t);if(source)await store.correctCourtEvent(t,action==='remove'?source.n:1);break;
        }
        case 'timeout':if(!await store.recordTimeout(t===0?'红队':'黑队'))notifySub('请先开始比赛，再登记暂停');break;
        case 'subout':case 'subin':{
          const message=await changePlayer(t,i,action==='subin');notifySub(message||teams[t]+' · '+roster[t][i][1]+(action==='subin'?' 已上场':' 已下场'));break;
        }
        case 'clock':if(ended){periods();return}if(store.isGameRunning)await store.pauseGame();else await store.startGame();break;
        case 'prev':await store.selectPeriod(q);break;
        case 'period':await store.selectPeriod(t+1);break;
        case 'next':if(q<3)await store.selectPeriod(q+2);else{ask('结束本场比赛？','当前比分 '+snapshot.score.join(' ∶ '),'advance',0,'查看全场统计');return}break;
        case 'advance':await store.finishGame();draw();periods();return;
        case 'resume':await store.reopenGame();break;
        case 'saveTeam':if(!await saveRoster())return;benches.fill(false);break;
        case 'clear':if(!await store.clearData())return;break;
        default:return;
      }
      update();
    } catch(error){notifySub(error.message||'操作失败，请重试')}
    finally {busy=false}
  }
  function keydown(e){if(e.key==='Escape'&&!overlay.hidden)close();if(e.key==='Enter'&&['new-num','new-name'].includes(e.target.id))join([$('#new-num').value.trim(),$('#new-name').value.trim()])}
  const pagehide=()=>store.pauseGame();
  root.addEventListener('click',clicked);document.addEventListener('keydown',keydown);window.addEventListener('pagehide',pagehide);
  const resize=new ResizeObserver(()=>plot(focus));resize.observe($('#court-report'));
  draw();
  const interval=setInterval(()=>{if(!store.isGameRunning)return;drawTimes();if(tab===0&&focus===null)plot()},250);
  return {refresh:()=>{if(!disposed)draw()},dispose:()=>{disposed=true;clearInterval(interval);clearTimeout(noticeTimer);resize.disconnect();root.removeEventListener('click',clicked);document.removeEventListener('keydown',keydown);window.removeEventListener('pagehide',pagehide);close()}};
}
