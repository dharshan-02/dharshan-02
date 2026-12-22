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
// A compact summary plus the last 30 daily counts. Both layouts use the same data.
const recent=days.slice(-30)
const peak=Math.max(...recent.map(d=>d.count))
const metrics=[['Contributions',total],['Current streak',duration(streak)],['Longest streak',duration(longest)]]
const summary=metrics.map(([label,n])=>label+' '+n).join(', ')
const text=(x,y,s,size,color='#e0d8d4',anchor='middle',weight=400)=>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${color}" font-weight="${weight}">${s}</text>`
function chart(small){
  const w=small?780:1170,h=small?316:186
  const left=small?48:680,right=w-35,top=small?204:72,base=h-34
  const dx=small?248:210, mid=small?w/2:324
  const stats=metrics.map(([label,num],i)=>{
    const x=mid+(i-1)*dx
    return text(x,small?61:76,num,small?45:40,i===1?'#ff715b':'#fff7f0','middle',600)+
      text(x,small?100:111,label,small?27:21)
  }).join('\n')
  const pts=recent.map((day,i)=>[Math.round(left+(right-left)*i/29),base-Math.round((base-top)*day.count/Math.max(1,peak))])
  const curve='M'+pts.join(' L')
  const marks=pts.map(([x,y],i)=>recent[i].count?`<circle cx="${x}" cy="${y}" r="${small?5:3.6}" fill="#ffb598"/>`:'').join('')
  const divider=small?'M35 132H745':'M645 31V155'
  const labelY=small?174:41
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial,sans-serif" role="img">
<title>${summary} · ${period}. Daily contributions over the last 30 days.</title>
<defs>
 <linearGradient id="ink" x2="1" y2=".2"><stop stop-color="#101217"/><stop offset=".6" stop-color="#19171c"/><stop offset="1" stop-color="#171015"/></linearGradient>
 <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#ff4c30" stop-opacity=".52"/><stop offset="1" stop-color="#f43824" stop-opacity=".035"/></linearGradient>
</defs>
<rect width="${w}" height="${h}" rx="19" fill="url(#ink)"/>
<path d="${divider}" stroke="#483338" stroke-width="2"/>
${stats}
${text(mid,small?0:151,small?'':period,18,'#bcb2b0')}
${text(left,labelY,'Last 30 days',small?26:20,'#fff6f0','start',600)}
${text(right,labelY,fmt(recent[0])+' – '+fmt(recent.at(-1),true),small?23:18,'#d3c5c1','end')}
<path d="M${left} ${base}H${right}M${left} ${top}H${right}" stroke="#563431" stroke-dasharray="3 6"/>
<path d="${curve}V${base}H${left}Z" fill="url(#sun)"/>
<path d="${curve}" fill="none" stroke="#ff543b" stroke-width="${small?4:3}" stroke-linejoin="round"/>
${marks}
</svg>\n`
}
fs.writeFileSync('assets/trends.svg',chart(false))
fs.writeFileSync('assets/trends-mobile.svg',chart(true))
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
<defs><pattern id="tile" patternUnits="userSpaceOnUse" x="${left-11}" y="46" width="22" height="22"><rect x="2" y="2" width="18" height="18" rx="4" fill="#170f12"/></pattern>
<clipPath id="bounds"><rect x="${left-11}" y="39" width="${weeks*22}" height="164"/></clipPath></defs>
<rect width="1200" height="286" rx="18" fill="#030609"/>
<g clip-path="url(#bounds)">
<path fill="url(#tile)" d="M${left-11} 46h${22*(weeks-1)}v${22*(days.length%7||7)}h22V46h-22v154H${left-11}Z" fill-rule="evenodd"/>
${content}
</svg>\n`
const cells=[...eaten.entries()].map(([idx,t])=>{
  const [x,y]=pos(Math.floor(idx/7),idx%7).split(' ').map(Number)
  const color=['','#a6111a','#d21723','#f92127','#ff473a'][days[idx].level||1]
  const draw=anim=>`<rect x="${x-8}" y="${y-8}" height="16" width="16" rx="3" fill="${color}">${anim}</rect>`
  const at=Math.max(0.0001,t/len).toFixed(5)
  return {still:draw(''),moving:draw(`<animate attributeName="opacity" values="1;0;0;1" keyTimes="0;${at};0.99999;1" calcMode="discrete" ${loop}/>`)}
})
const bar=`<rect x="${left-10}" y="245" width="${weeks*22-2}" height="15" rx="3" fill="#170b0d"/>`
fs.writeFileSync('assets/calendar.svg',svg(cells.map(c=>c.still).join('')+'</g>'+bar))
let snake=''
for(let i=4;i>=0;i--){
  const trail=route.map((_,k)=>route[(k-i+len)%len]).join(';')
  const size=20-i*2
  snake+=`<g><animateTransform attributeName="transform" type="translate" calcMode="discrete" values="${trail}" ${loop}/><rect x="${-size/2}" y="${-size/2}" width="${size}" height="${size}" rx="5" fill="${['#ff3535','#ff1a21','#f81822','#df1017','#c10c14'][i]}"/></g>\n`
}
const widths=route.map((_,i)=>Math.round((weeks*22-2)*[...eaten.values()].filter(k=>k<=i).length/Math.max(1,eaten.size)))
const progress=`<rect x="${left-10}" y="245" width="0" height="15" rx="3" fill="#930508"><animate attributeName="width" values="${widths.join(';')}" calcMode="discrete" ${loop}/></rect>`
fs.writeFileSync('assets/snake.svg',svg(cells.map(c=>c.moving).join('\n')+snake+'</g>'+bar+progress))
console.log(period,summary,eaten.size,'active days')
