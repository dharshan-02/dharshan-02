const fs = require('node:fs')
fs.mkdirSync('assets/crimson/live',{recursive:true})
const html = fs.readFileSync(0, 'utf8')
const counts = new Map()
for (const [, id, count] of html.matchAll(/for="(contribution-day-component-\d+-\d+)"[^>]*>\s*(No|[\d,]+) contributions?/g)) {
  counts.set(id, count === 'No' ? 0 : Number(count.replaceAll(',', '')))
}
const days = []
for (const [tag] of html.matchAll(/<td\b[^>]*data-date="[\d-]+"[^>]*>/g)) {
  const id = tag.match(/\bid="([^"]+)"/)?.[1]
  const date = tag.match(/data-date="([\d-]+)"/)[1]
  const level = Number(tag.match(/data-level="([0-4])"/)?.[1])
  days.push({date, level, count: counts.get(id)})
}
days.sort((a,b)=>a.date.localeCompare(b.date))
const total = days.reduce((s,d)=>s+d.count,0)
const expected = Number(html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contribution/)?.[1].replaceAll(',',''))
if (total !== expected || days.length < 360 || days.length > 373 ||
    days.some((d,i)=>!Number.isInteger(d.level) || (i && Date.parse(d.date)-Date.parse(days[i-1].date)!==86400000))) {
  throw Error('Incomplete public contribution calendar. Keeping previous artwork.')
}
// Count consecutive active days, allowing for an unfinished last day.
let streak=0, longest=0
for (const [i,day] of days.entries()) {
  if (day.count) streak++
  else if (i<days.length-1) streak=0
  longest=Math.max(streak,longest)
}
const fmt=(d,year=false)=>new Date(d.date).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:year?'numeric':undefined})
const period=fmt(days[0],true)+' – '+fmt(days.at(-1),true)
const duration=n=>n+(n===1?' day':' days')
// The statistics cover GitHub's displayed contribution year. The area graph shows 30 daily counts.
const recent=days.slice(-30)
const monthly=recent.reduce((sum,d)=>sum+d.count,0)
const active=days.filter(d=>d.count>0).length
const peak=Math.max(...recent.map(d=>d.count))
const firstPeak=recent.find(d=>d.count===peak)
const scale=peak<5?Math.max(1,peak):5*Math.ceil(peak/5)
const unit=n=>n===1?'contribution':'contributions'
const summary=`${total} contributions over ${active} active days. Current streak ${duration(streak)}, longest streak ${duration(longest)}.`
function draw(mobile) {
  const width=mobile?780:1200,height=mobile?520:430
  const pad=mobile?30:42,split=mobile?205:166
  const lab=(x,y,s,size,color='#f7e9ec',weight=400,align='start')=>
    `<text x="${x}" y="${y}" text-anchor="${align}" fill="${color}" font-size="${size}" font-weight="${weight}">${s}</text>`
  const ruby='#ff647d',peach='#ffac95',cream='#fff7f5'
  const line=(x,y,w)=>`<path d="M${x} ${y}h${w}" stroke="#483138" stroke-width="1.5"/>`
  const labels=['Contributions','Active days','Current streak','Longest streak']
  const top=[total,active,streak,longest].map((n,i)=>{
    const step=(width-2*pad)/4,mid=pad+step*(i+.5)
    const c=i===3?peach:ruby
    const cx=mobile?mid:pad+step*i+58,cy=mobile?68:65
    const ring=i<2?'':`<g transform="translate(${cx} ${cy})">
      <circle r="46" fill="${c}" fill-opacity=".05" stroke="${c}" stroke-opacity=".42" stroke-width="1.5"/>
      <circle r="40" fill="none" stroke="${c}" stroke-opacity=".75" stroke-dasharray="1.4 6.45" stroke-width="2.8"/>
      <g class="orbit" style="animation-delay:-${i*3}s"><path d="M-46 0A46 46 0 0 1 0-46" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/><path d="M-6-46l6-6 6 6-6 6Z" fill="#ffe9df"/></g></g>`
    const icon=i===0?'M-19 0H-8M8 0H19M8 0a8 8 0 1 0-16 0a8 8 0 1 0 16 0':'M-15-12H15V15H-15ZM-15-3H15M-7-17V-8M7-17V-8M-6 6l4 4 8-8'
    const symbol=i>1?'':`<g transform="translate(${cx} ${mobile?38:cy})" stroke="${ruby}" fill="none" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="${icon}"/></g>`
    let value=lab(mobile?mid:cx+36,mobile?105:64,n,44,cream,600,mobile?'middle':'start')
    if(i>1)value=lab(cx,cy+3,n,n>99?28:34,c,600,'middle')+lab(cx,cy+24,n===1?'day':'days',16,c,400,'middle')
    const name=lab(mobile?mid:cx+(i<2?36:66),mobile?150:(i<2?94:73),labels[i],mobile?23:21,'#f3dee3',400,mobile?'middle':'start')
    const divider=i?`<path d="M${pad+step*i} 27v${mobile?110:74}" stroke="#422731"/>`:''
    return divider+symbol+ring+value+name
  }).join('\n')
  const low=height-50,high=split+(mobile?90:78),left=pad+42,right=width-pad-9
  const X=i=>Math.round(left+(right-left)*i/29)
  const Y=n=>Math.round(low-(low-high)*n/scale)
  const ticks=[0,scale/2,scale].filter(n=>Number.isInteger(n))
  const guides=ticks.map(n=>line(left,Y(n),right-left).replace('<path', '<path stroke-dasharray="3 7"')+lab(left-12,Y(n)+6,n,mobile?21:18,'#cfbec3',400,'end')).join('')
  const dates=[0,7,14,21,29].map(i=>lab(X(i),height-15,fmt(recent[i]),mobile?22:18,'#d7c6c8',400,i===0?'start':i===29?'end':'middle')).join('')
  const d='M'+recent.map(({count},i)=>X(i)+' '+Y(count)).join('L')
  const dots=recent.map(({count},i)=>{
    if(!count)return ''
    const x=X(i),y=Y(count)
    return `<g><title>${fmt(recent[i])} · ${count} ${unit(count)}</title>${count===peak?`<circle class="peak" cx="${x}" cy="${y}" r="15" fill="${peach}" opacity=".32"/>`:''}<circle cx="${x}" cy="${y}" r="${count===peak?8:6}" fill="${peach}" stroke="#270d18" stroke-width="2.5"/></g>`
  }).join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif" role="img">
<title>${summary} ${period}. ${monthly} ${unit(monthly)} in the last 30 days.</title>
<defs>
<linearGradient id="velvet" x2="1" y2=".6"><stop stop-color="#200f17"/><stop offset="1" stop-color="#0e0f14"/></linearGradient>
<linearGradient id="line"><stop stop-color="#ff2d57"/><stop offset=".54" stop-color="#ff4067"/><stop offset="1" stop-color="#ff967e"/></linearGradient>
<linearGradient id="area" x2="0" y2="1"><stop stop-color="#ff3558" stop-opacity=".46"/><stop offset="1" stop-color="#e11643" stop-opacity=".035"/></linearGradient>
</defs>
<style>
@media(prefers-reduced-motion:no-preference){
  .plot{animation:reveal 1.55s cubic-bezier(.22,.62,.38,1) both}
  .orbit{animation:orbit 26s linear infinite}
  @keyframes orbit{to{transform:rotate(360deg)}}
  .peak{animation:pulse 2.6s ease-in-out infinite alternate}
  @keyframes pulse{from{opacity:.18}to{opacity:.58}}
  @keyframes reveal{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
}
</style>
<rect width="100%" height="100%" rx="20" fill="url(#velvet)"/>
${top}
${lab(width/2,split-16,period,mobile?21:18,'#cabac1',400,'middle')}
${line(pad,split,width-2*pad)}
${lab(pad,split+43,monthly+' '+unit(monthly)+' in 30 days',mobile?26:25,cream,600)}
${lab(width-pad,split+43,peak?'Peak  '+peak+'  ·  '+fmt(firstPeak):'No contributions',mobile?23:22,peach,500,'end')}
${guides}
<g class="plot"><path d="${d}" fill="none" stroke="#f62549" stroke-opacity=".11" stroke-width="13" stroke-linejoin="round"/><path fill="url(#area)" d="${d}V${low}H${left}Z"/>
<path fill="none" d="${d}" stroke="url(#line)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
${dots}</g>${dates}
</svg>\n`
}
for (const mobile of [false,true]) {
  const chart=draw(mobile)
  const file='assets/crimson/live/insights'+(mobile?'-mobile':'')
  fs.writeFileSync(file+'.svg',chart)
  fs.writeFileSync(file+'-still.svg',chart.replace(/<style>[\s\S]*?<\/style>/,''))
}
// Traverse each column once and clear active cells as the head arrives.
const weeks=Math.ceil(days.length/7)
const left=600-(weeks-1)*11
const pos=(col,row)=>`${left+22*col} ${57+22*row}`
const route=[]
const eaten=new Map()
function visit(x,y){
  const index=x*7+y
  if(x>=0 && y>=0 && y<7 && index<days.length && days[index].count && !eaten.has(index))eaten.set(index,route.length)
  route.push(pos(x,y))
}
let row=3
for(let x=0;x<weeks;x++){
  visit(x,row)
  const active=days.slice(7*x,7*x+7).flatMap((d,i)=>d.count?[i]:[])
  if(!active.length && x%4===1)active.push((x*3)%7)
  if(Math.abs(active.at(-1)-row)<Math.abs(active[0]-row))active.reverse()
  for(const target of active){
    while(row!==target){row+=Math.sign(target-row);visit(x,row)}
  }
}
for(let x=weeks;x<weeks+5;x++)visit(x,row)
for(let x=-5;x<0;x++)visit(x,3)
const len=route.length, durationSec=(len*0.125).toFixed(3)+'s'
const loop=`begin="-1.5s" dur="${durationSec}" repeatCount="indefinite"`
const title='Contribution snake · '+period
const svg=content=>`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="286" viewBox="0 0 1200 286" role="img">
<title>${title}</title>
<defs><pattern id="tile" patternUnits="userSpaceOnUse" x="${left-11}" y="46" width="22" height="22"><rect x="2" y="2" width="18" height="18" rx="4" fill="#251820"/></pattern>
<linearGradient id="progress"><stop stop-color="#8c0928"/><stop offset=".6" stop-color="#ff1844"/><stop offset="1" stop-color="#ffac95"/></linearGradient>
<radialGradient id="aura"><stop stop-color="#ff436b" stop-opacity=".58"/><stop offset="1" stop-color="#ff1635" stop-opacity="0"/></radialGradient>
<clipPath id="bounds"><rect x="${left-11}" y="39" width="${weeks*22}" height="164"/></clipPath></defs>
<rect width="1200" height="286" rx="18" fill="#0d0d11"/>
<g clip-path="url(#bounds)">
<path fill="url(#tile)" d="M${left-11} 46h${22*(weeks-1)}v${22*(days.length%7||7)}h22V46h-22v154H${left-11}Z" fill-rule="evenodd"/>
${content}
</svg>\n`
const cells=[...eaten.entries()].map(([idx,t])=>{
  const [x,y]=pos(Math.floor(idx/7),idx%7).split(' ').map(Number)
  const color=['','#a2183c','#da204a','#ff4b5c','#ff967e'][days[idx].level||1]
  const draw=anim=>`<rect x="${x-8}" y="${y-8}" height="16" width="16" rx="3" fill="${color}">${anim}</rect>`
  const at=Math.max(0.0001,t/len).toFixed(5)
  return {still:draw(''),moving:draw(`<animate attributeName="opacity" values="1;0;0;1" keyTimes="0;${at};0.99999;1" calcMode="discrete" ${loop}/>`)}
})
const bar=`<rect x="${left-10}" y="245" width="${weeks*22-2}" height="9" rx="4" fill="#361621"/>`
fs.writeFileSync('assets/crimson/live/calendar.svg',svg(cells.map(c=>c.still).join('')+'</g>'+bar))
const colors=['#fff0e5','#ff9d96','#ff707d','#ff4864','#ff2c55','#ef1249','#e70d36','#bb053f']
let snake=''
for(let i=colors.length-1;i>=0;i--){
  // Smooth each step, except the hidden jump between opposite edges.
  const positions=route.map((_,k)=>route[(k-i+len)%len])
  const trail=positions.flatMap((here,k)=>{
    const next=positions[(k+1)%len]
    const [a,b]=here.split(' ').map(Number),[c,d]=next.split(' ').map(Number)
    if(Math.abs(c-a)>22)return [here,here,here,here]
    return [here,here,...[.35,.82].map(t=>`${(a+(c-a)*t).toFixed(1)} ${(b+(d-b)*t).toFixed(1)}`)]
  }).join(';')
  const size=19-i*1.45
  const glow=i===0?'<circle r="31" fill="url(#aura)"/>':''
  snake+=`<g><animateTransform attributeName="transform" type="translate" calcMode="discrete" values="${trail}" ${loop}/>${glow}<rect opacity="${(1-i*.105).toFixed(2)}" x="${-size/2}" y="${-size/2}" width="${size}" height="${size}" rx="${(size*.38).toFixed(1)}" fill="${colors[i]}"/></g>\n`
}
const widths=route.map((_,i)=>Math.round((weeks*22-2)*[...eaten.values()].filter(k=>k<=i).length/Math.max(1,eaten.size)))
const progress=`<rect x="${left-10}" y="245" width="0" height="9" rx="4" fill="url(#progress)"><animate attributeName="width" values="${widths.join(';')}" calcMode="discrete" ${loop}/></rect>`
fs.writeFileSync('assets/crimson/live/snake.svg',svg(cells.map(c=>c.moving).join('\n')+snake+'</g>'+bar+progress))
console.log(period,summary,eaten.size,'active days')



