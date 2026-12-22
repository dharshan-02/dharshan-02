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
const text=(x,y,value,size=22,color='#dacff8',anchor='start',bold=400)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${bold}">${value}</text>`
const wrap=(height,title,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 ${height}" width="1200" height="${height}" font-family="Arial,sans-serif" role="img">
<title>${title}</title>
<defs>
<linearGradient id="sky" x2="1" y2=".4"><stop stop-color="#10112b"/><stop offset=".65" stop-color="#20193f"/><stop offset="1" stop-color="#402044"/></linearGradient>
<linearGradient id="sun"><stop stop-color="#a994ff"/><stop offset=".7" stop-color="#f78da2"/><stop offset="1" stop-color="#ffbf80"/></linearGradient>
<linearGradient id="shade" x2="0" y2="1"><stop stop-color="#ff9a81" stop-opacity=".52"/><stop offset="1" stop-color="#fe81aa" stop-opacity=".04"/></linearGradient>
</defs>
<rect width="1200" height="${height}" rx="22" fill="url(#sky)"/>
${body}
</svg>\n`
const metrics=[['Contributions',total],['Current streak',duration(streak)],['Longest streak',duration(longest)]]
const summary=metrics.map(([label,n])=>label+' '+n).join(', ')
const stats=metrics.map(([label,n],i)=>text(200+400*i,78,n,55,i===1?'#ffbe89':'#fff5ea','middle',700)+text(200+400*i,119,label,26,'#ded3ff','middle')).join('\n')
const month=days.slice(-30)
const max=Math.max(1,...month.map(d=>d.count))
const points=month.map(({count},i)=>[Math.round(55+i*1090/29),332-Math.round(98*count/max)])
const line='M'+points.join(' L')
const graph=`${stats}
<path stroke="#665280" d="M400 42v80M800 42v80M48 149h1104"/>
${text(48,184,'Daily contributions',26,'#fff2df','start',700)}
${text(1152,184,fmt(month[0])+' – '+fmt(month.at(-1),true),23,'#e3d6f8','end')}
<path d="M55 234H1145M55 283H1145M55 332H1145" stroke="#62537c" stroke-dasharray="4 5"/>
<path d="${line} V332H55Z" fill="url(#shade)"/>
<path d="${line}" fill="none" stroke="url(#sun)" stroke-width="5" stroke-linejoin="round"/>
${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${month[i].count?6:3}" fill="${month[i].count?'#ffda9a':'#beadff'}"/>`+(month[i].count && month[i].count===max && month.findIndex(d=>d.count===max)===i?text(x,219,max,20,'#ffdcba','middle',700):'')).join('')}
${text(48,376,'Streaks and total  ·  '+period,21,'#cbbde5')}`

fs.writeFileSync('assets/activity.svg',wrap(405,summary+' · '+period,graph))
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
