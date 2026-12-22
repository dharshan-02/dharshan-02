const fs = require('node:fs')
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
// The statistics cover GitHub's displayed contribution year. The bars show 30 daily counts.
const recent=days.slice(-30)
const monthly=recent.reduce((sum,d)=>sum+d.count,0)
const active=days.filter(d=>d.count>0).length
const peak=Math.max(...recent.map(d=>d.count))
const firstPeak=recent.find(d=>d.count===peak)
const scale=peak<5?Math.max(1,peak):5*Math.ceil(peak/5)
const unit=n=>n===1?'contribution':'contributions'
const metrics=[
  ['Contributions',total,'M-18 0H-8M8 0H18M8 0A8 8 0 1 1-8 0A8 8 0 1 1 8 0'],
  ['Active days',active,'M-14-11H14V15H-14ZM-14-3H14M-7-16V-7M7-16V-7M-6 5L-2 9 6 2'],
  ['Current streak',streak,'M-1-17C7-12 5-4 8-3Q12-5 11-9C21 6 11 15 1 15C-9 15-17 6-11-5Q-11 0-7 1C-8-7 1-8-1-17ZM0 15Q-7 11 1 3Q8 10 3 15'],
  ['Longest streak',longest,'M-18 12L-3-14 4-2 9-8 20 12ZM-10-2L-5 1 0-4 4-2']
]
const summary=metrics.map(([name,count],i)=>name+' '+(i>1?duration(count):count)).join(', ')
const label=(x,y,s,size=20,fill='#d5ddf4',weight=400,anchor='start')=>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}" fill="${fill}">${s}</text>`
function draw(mobile){
  const width=mobile?760:1200, height=mobile?505:405
  const pad=mobile?26:39, center=width/2, step=(width-2*pad)/4
  const row=mobile?219:171
  const stats=metrics.map(([name,count,icon],i)=>{
    const x=pad+step*(i+.5), y=mobile?53:55
    const dividingLine=i?`<path d="M${x-step/2} 27v${row-94}" stroke="#323959" stroke-width="1.4"/>`:''
    const highlight=i===2?'#65e6e8':'#f1f5f9'
    const mark=`<g transform="translate(${mobile?x:x-92} ${mobile?33:y+8})" fill="none" stroke="#9e8dff" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round"><path d="${icon}"/></g>`
    const number=label(mobile?x:x-53,mobile?104:y+12,i>1?duration(count):count, 42,highlight,600,mobile?'middle':'start')
    return dividingLine+mark+number+label(mobile?x:x-53,mobile?144:98,name,mobile?23:22,'#c9d2ed',400,mobile?'middle':'start')
  }).join('\n')
  const left=pad+45,right=width-pad,space=(right-left)/30
  const baseline=height-49, top=row+(mobile?85:65)
  const bars=recent.map(({count},i)=>{
    const x=left+i*space, y=(baseline-top)*count/scale
    const col=count===peak&&peak?'url(#peak)':'url(#bar)'
    return `<rect class="day" style="animation-delay:${i*22}ms" x="${(x+.16*space).toFixed(1)}" y="${(baseline-Math.max(y,4)).toFixed(1)}" width="${(.68*space).toFixed(1)}" height="${Math.max(y,4).toFixed(1)}" rx="3" fill="${count?col:'#323d62'}"/>`
  }).join('\n')
  const guides=[scale,0].map((v,i)=>{
    const y=i?baseline:top
    return `<path d="M${left} ${y}H${right}" stroke="#333d61" stroke-dasharray="4 6"/>`+
      label(left-13,y+6,v,mobile?21:18,'#a5b3d6',400,'end')
  }).join('')
  const dates=[0,7,14,21,29].map(i=>label(left+(i+.5)*space,height-15,fmt(recent[i]),mobile?22:18,'#b9c6e7',400,i===29?'end':i===0?'start':'middle')).join('')
  const peakLabel=peak?`Peak  ${peak}  ·  ${fmt(firstPeak)}`:'No contributions'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif" role="img">
<title>${summary} from ${period}. ${monthly} ${unit(monthly)} in the past 30 days. ${peakLabel}.</title>
<style>
@media (prefers-reduced-motion:no-preference) {
  .day { transform-box: fill-box; transform-origin: center bottom; animation: rise .72s cubic-bezier(.2,.65,.26,1) both }
  @keyframes rise { from { transform: scaleY(.12); opacity: .45 } to { transform: scaleY(1); opacity: 1 } }
  .shine { animation: shine 4s ease-in-out infinite alternate }
  @keyframes shine { from { opacity:.55 } to { opacity:1 } }
}
</style>
<defs>
<linearGradient id="ink" x2="1" y2=".2"><stop stop-color="#0b1021"/><stop offset=".58" stop-color="#141b35"/><stop offset="1" stop-color="#0b1428"/></linearGradient>
<linearGradient id="bar" x2="0" y2="1"><stop stop-color="#58d5ff"/><stop offset="1" stop-color="#8252ed"/></linearGradient>
<linearGradient id="peak" x2="0" y2="1"><stop stop-color="#87fff1"/><stop offset="1" stop-color="#2585db"/></linearGradient>
<radialGradient id="halo"><stop stop-color="#2dd4bf" stop-opacity=".14"/><stop offset="1" stop-color="#3c77f3" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${width}" height="${height}" rx="19" fill="url(#ink)"/>
<ellipse class="shine" cx="${center+step/2}" cy="${row/2-17}" rx="${step*.6}" ry="${row/2}" fill="url(#halo)"/>
${stats}
${label(center,row-16,"Past year   ·   "+period,mobile?22:18,"#bac4e5",400,"middle")}
<path d="M${pad} ${row}H${width-pad}" stroke="#374261"/>
${label(pad,row+(mobile?47:36),`${monthly} ${unit(monthly)} in 30 days`,mobile?27:23,'#eff5ff',600)}
${label(width-pad,row+(mobile?47:36),peakLabel,mobile?24:21,'#6df1e6',500,'end')}
${guides}${bars}${dates}
</svg>\n`
}
fs.writeFileSync('assets/insights.svg',draw(false))
fs.writeFileSync('assets/insights-mobile.svg',draw(true))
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
<defs><pattern id="tile" patternUnits="userSpaceOnUse" x="${left-11}" y="46" width="22" height="22"><rect x="2" y="2" width="18" height="18" rx="4" fill="#151e39"/></pattern>
<linearGradient id="progress"><stop stop-color="#7652fc"/><stop offset=".6" stop-color="#5199ff"/><stop offset="1" stop-color="#48f9df"/></linearGradient>
<radialGradient id="aura"><stop stop-color="#51ffeb" stop-opacity=".58"/><stop offset="1" stop-color="#3ad7ff" stop-opacity="0"/></radialGradient>
<clipPath id="bounds"><rect x="${left-11}" y="39" width="${weeks*22}" height="164"/></clipPath></defs>
<rect width="1200" height="286" rx="18" fill="#080b16"/>
<g clip-path="url(#bounds)">
<path fill="url(#tile)" d="M${left-11} 46h${22*(weeks-1)}v${22*(days.length%7||7)}h22V46h-22v154H${left-11}Z" fill-rule="evenodd"/>
${content}
</svg>\n`
const cells=[...eaten.entries()].map(([idx,t])=>{
  const [x,y]=pos(Math.floor(idx/7),idx%7).split(' ').map(Number)
  const color=['','#5f51c6','#8864f4','#459ff1','#36d7df'][days[idx].level||1]
  const draw=anim=>`<rect x="${x-8}" y="${y-8}" height="16" width="16" rx="3" fill="${color}">${anim}</rect>`
  const at=Math.max(0.0001,t/len).toFixed(5)
  return {still:draw(''),moving:draw(`<animate attributeName="opacity" values="1;0;0;1" keyTimes="0;${at};0.99999;1" calcMode="discrete" ${loop}/>`)}
})
const bar=`<rect x="${left-10}" y="245" width="${weeks*22-2}" height="15" rx="3" fill="#151c37"/>`
fs.writeFileSync('assets/calendar.svg',svg(cells.map(c=>c.still).join('')+'</g>'+bar))
const colors=['#cffffa','#51f7dd','#39dbff','#42b0ff','#6188ff','#866dff','#9c65fa','#a069ff']
let snake=''
for(let i=colors.length-1;i>=0;i--){
  const trail=route.map((_,k)=>route[(k-i+len)%len]).join(';')
  const size=20-i*1.6
  const glow=i===0?'<circle r="31" fill="url(#aura)"/>':''
  snake+=`<g><animateTransform attributeName="transform" type="translate" calcMode="discrete" values="${trail}" ${loop}/>${glow}<rect opacity="${(1-i*.105).toFixed(2)}" x="${-size/2}" y="${-size/2}" width="${size}" height="${size}" rx="5" fill="${colors[i]}"/></g>\n`
}
const widths=route.map((_,i)=>Math.round((weeks*22-2)*[...eaten.values()].filter(k=>k<=i).length/Math.max(1,eaten.size)))
const progress=`<rect x="${left-10}" y="245" width="0" height="15" rx="3" fill="url(#progress)"><animate attributeName="width" values="${widths.join(';')}" calcMode="discrete" ${loop}/></rect>`
fs.writeFileSync('assets/snake.svg',svg(cells.map(c=>c.moving).join('\n')+snake+'</g>'+bar+progress))
console.log(period,summary,eaten.size,'active days')

