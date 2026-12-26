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
  const lab=(x,y,s,size,color='#c4dbd6',weight=400,align='start')=>
    `<text x="${x}" y="${y}" text-anchor="${align}" fill="${color}" font-size="${size}" font-weight="${weight}">${s}</text>`
  const mint='#80f4ca',gold='#ffdc93',cream='#fff9eb'
  const line=(x,y,w)=>`<path d="M${x} ${y}h${w}" stroke="#295049" stroke-width="1.5"/>`
  const labels=['Contributions','Active days','Current streak','Longest streak']
  const top=[total,active,streak,longest].map((n,i)=>{
    const step=(width-2*pad)/4,mid=pad+step*(i+.5)
    const c=i===3?gold:mint
    const cx=mobile?mid:pad+step*i+58,cy=mobile?68:65
    const ring=i<2?'':`<circle cx="${cx}" cy="${cy}" r="42" fill="${c}" fill-opacity=".04" stroke="${c}" stroke-width="2.5"/>
      <circle cx="${cx}" cy="${cy}" r="49" fill="none" stroke="${c}" stroke-opacity=".52" stroke-dasharray="1.5 7.05" stroke-width="3.5"/>`
    const icon=i===0?'M-19 0H-8M8 0H19M8 0a8 8 0 1 0-16 0a8 8 0 1 0 16 0':'M-15-12H15V15H-15ZM-15-3H15M-7-17V-8M7-17V-8M-6 6l4 4 8-8'
    const symbol=i>1?'':`<g transform="translate(${cx} ${mobile?38:cy})" stroke="${mint}" fill="none" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="${icon}"/></g>`
    let value=lab(mobile?mid:cx+36,mobile?105:64,n,44,cream,600,mobile?'middle':'start')
    if(i>1)value=lab(cx,cy+3,n,n>99?28:34,c,600,'middle')+lab(cx,cy+24,n===1?'day':'days',16,c,400,'middle')
    const name=lab(mobile?mid:cx+(i<2?36:66),mobile?150:(i<2?94:73),labels[i],mobile?23:21,'#d5e9e0',400,mobile?'middle':'start')
    return symbol+ring+value+name
  }).join('\n')
  const low=height-50,high=split+(mobile?90:78),left=pad+42,right=width-pad-9
  const X=i=>Math.round(left+(right-left)*i/29)
  const Y=n=>Math.round(low-(low-high)*n/scale)
  const ticks=[0,scale/2,scale].filter(n=>Number.isInteger(n))
  const guides=ticks.map(n=>line(left,Y(n),right-left)+lab(left-12,Y(n)+6,n,mobile?21:18,'#aac9c2',400,'end')).join('')
  const dates=[0,7,14,21,29].map(i=>lab(X(i),height-15,fmt(recent[i]),mobile?22:18,'#bbd5d0',400,i===0?'start':i===29?'end':'middle')).join('')
  const d='M'+recent.map(({count},i)=>X(i)+' '+Y(count)).join('L')
  const dots=recent.map(({count},i)=>{
    if(!count)return ''
    const x=X(i),y=Y(count)
    return `<g><title>${fmt(recent[i])} · ${count} ${unit(count)}</title>${count===peak?`<circle class="peak" cx="${x}" cy="${y}" r="15" fill="${gold}" opacity=".32"/>`:''}<circle cx="${x}" cy="${y}" r="${count===peak?8:6}" fill="${gold}" stroke="#072420" stroke-width="2.5"/></g>`
  }).join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif" role="img">
<title>${summary} ${period}. ${monthly} ${unit(monthly)} in the last 30 days.</title>
<defs>
<linearGradient id="lake" x2="1" y2=".6"><stop stop-color="#0b2824"/><stop offset="1" stop-color="#071916"/></linearGradient>
<linearGradient id="line"><stop stop-color="#6ff5cb"/><stop offset=".54" stop-color="#88efc1"/><stop offset="1" stop-color="#ffda89"/></linearGradient>
<linearGradient id="area" x2="0" y2="1"><stop stop-color="#67efc7" stop-opacity=".46"/><stop offset="1" stop-color="#45deb7" stop-opacity=".035"/></linearGradient>
</defs>
<style>
@media(prefers-reduced-motion:no-preference){
  .plot{transform-origin:0 ${low}px;animation:rise 1.1s cubic-bezier(.21,.67,.28,1) both}
  .peak{animation:pulse 2.6s ease-in-out infinite alternate}
  @keyframes pulse{from{opacity:.18}to{opacity:.58}}
  @keyframes rise{from{opacity:.1;transform:scaleY(.04)}to{opacity:1;transform:scaleY(1)}}
}
</style>
<rect width="100%" height="100%" rx="20" fill="url(#lake)"/>
${top}
${lab(width/2,split-16,period,mobile?21:18,'#a5c4bb',400,'middle')}
${line(pad,split,width-2*pad)}
${lab(pad,split+43,monthly+' '+unit(monthly)+' in 30 days',mobile?26:25,cream,600)}
${lab(width-pad,split+43,peak?'Peak  '+peak+'  ·  '+fmt(firstPeak):'No contributions',mobile?23:22,gold,500,'end')}
${guides}
<g class="plot"><path fill="url(#area)" d="${d}V${low}H${left}Z"/>
<path fill="none" d="${d}" stroke="url(#line)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
${dots}</g>${dates}
</svg>\n`
}
for (const mobile of [false,true]) {
  const chart=draw(mobile)
  const file='assets/insights'+(mobile?'-mobile':'')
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
<defs><pattern id="tile" patternUnits="userSpaceOnUse" x="${left-11}" y="46" width="22" height="22"><rect x="2" y="2" width="18" height="18" rx="4" fill="#10332b"/></pattern>
<linearGradient id="progress"><stop stop-color="#187963"/><stop offset=".6" stop-color="#3cddad"/><stop offset="1" stop-color="#ffdc93"/></linearGradient>
<radialGradient id="aura"><stop stop-color="#56ffbd" stop-opacity=".58"/><stop offset="1" stop-color="#17ffae" stop-opacity="0"/></radialGradient>
<clipPath id="bounds"><rect x="${left-11}" y="39" width="${weeks*22}" height="164"/></clipPath></defs>
<rect width="1200" height="286" rx="18" fill="#051512"/>
<g clip-path="url(#bounds)">
<path fill="url(#tile)" d="M${left-11} 46h${22*(weeks-1)}v${22*(days.length%7||7)}h22V46h-22v154H${left-11}Z" fill-rule="evenodd"/>
${content}
</svg>\n`
const cells=[...eaten.entries()].map(([idx,t])=>{
  const [x,y]=pos(Math.floor(idx/7),idx%7).split(' ').map(Number)
  const color=['','#227b66','#36a983','#58dba7','#ffda89'][days[idx].level||1]
  const draw=anim=>`<rect x="${x-8}" y="${y-8}" height="16" width="16" rx="3" fill="${color}">${anim}</rect>`
  const at=Math.max(0.0001,t/len).toFixed(5)
  return {still:draw(''),moving:draw(`<animate attributeName="opacity" values="1;0;0;1" keyTimes="0;${at};0.99999;1" calcMode="discrete" ${loop}/>`)}
})
const bar=`<rect x="${left-10}" y="245" width="${weeks*22-2}" height="15" rx="3" fill="#0d2c26"/>`
fs.writeFileSync('assets/calendar.svg',svg(cells.map(c=>c.still).join('')+'</g>'+bar))
const colors=['#e2fff0','#8dffd1','#63ffc2','#41f8b6','#18ebb4','#1bd695','#0cbc87','#0d996a']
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


