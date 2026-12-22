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
// Share data and scale across both GitHub picture sizes.
const month=days.slice(-30)
const maximum=Math.max(1,...month.map(d=>d.count))
const scale=2*Math.ceil(maximum/2)
const text=(x,y,value,size,color='#fff6ed',anchor='start',weight=400,extra='')=>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}" ${extra}>${value}</text>`
const metrics=[['Contributions',total],['Current streak',duration(streak)],['Longest streak',duration(longest)]]
const summary=metrics.map(([label,n])=>label+' '+n).join(', ')
function panel(mobile){
  const width=mobile?770:1200, height=mobile?524:498
  const margin=mobile?40:48, left=mobile?76:94, right=width-margin-10
  const mid=width/2, spacing=mobile?248:391
  const stats=metrics.map(([label,n],i)=>{
    const x=mid+(i-1)*spacing
    return text(x,mobile?84:93,n,mobile?52:67,i===1?'#ff664f':'#fff6e9','middle',400,'font-family="Georgia,Times New Roman,serif" letter-spacing="-1"')+
      text(x,mobile?127:139,label,mobile?27:30,'#f2e6e0','middle')
  }).join('\n')
  const axis=[scale,scale/2,0].map((value,i)=>{
    const y=278+71*i
    return `<path d="M${left} ${y}H${right}" stroke="#494046" stroke-dasharray="5 6"/>`+text(left-16,y+8,value,mobile?26:22,'#d2c9c9','end')
  }).join('\n')
  const points=month.map(({count},i)=>[Math.round(left+i*(right-left)/29),420-Math.round(142*count/scale)])
  const line='M'+points.join(' L')
  const marks=points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${month[i].count?6.5:3}" fill="${month[i].count?'#ffbc91':'#ff715f'}"/>`).join('')
  const labelY=mobile?218:233
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif" role="img">
<title>${summary} · ${period}</title>
<defs>
<linearGradient id="base" x2="0" y2="1"><stop stop-color="#1c1b20"/><stop offset="1" stop-color="#0c0e13"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#fe422f" stop-opacity=".20"/><stop offset="1" stop-color="#fe422f" stop-opacity="0"/></radialGradient>
<linearGradient id="shade" x2="0" y2="1"><stop stop-color="#ff5837" stop-opacity=".64"/><stop offset="1" stop-color="#f32a20" stop-opacity=".08"/></linearGradient>
<linearGradient id="stroke"><stop stop-color="#f03127"/><stop offset=".73" stop-color="#ff6650"/><stop offset="1" stop-color="#ffae76"/></linearGradient>
</defs>
<rect width="${width}" height="${height}" rx="24" fill="url(#base)"/>
<ellipse cx="${mid}" cy="90" rx="${spacing*.61}" ry="90" fill="url(#glow)"/>
${stats}
<path d="M${mid-spacing/2} 43V132M${mid+spacing/2} 43V132M${margin} ${labelY-54}H${width-margin}" stroke="#4b4143" stroke-width="2"/>
${text(margin,labelY,'Daily contributions',31,'#fff6e9','start',700)}
${text(width-margin,labelY,fmt(month[0])+' – '+fmt(month.at(-1),true),mobile?26:27,'#e1d6d2','end')}
${axis}
<path d="${line} V420H${left}Z" fill="url(#shade)"/>
<path d="${line}" fill="none" stroke="url(#stroke)" stroke-width="5" stroke-linejoin="round"/>
${marks}
${text(mobile?mid:margin,mobile?482:469,'Streaks and total   /   '+period,mobile?26:23,'#c6bdbd',mobile?'middle':'start')}
</svg>\n`
}
fs.writeFileSync('assets/activity.svg',panel(false))
fs.writeFileSync('assets/activity-mobile.svg',panel(true))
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
