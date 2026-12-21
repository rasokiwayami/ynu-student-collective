(()=>{
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const ring=r=>`<circle r="${r}"/>`
const plates=[
 '<path d="M-96 40L-145 208 -85 177 -50 215 0 63 50 215 85 177 145 208 96 40Z" fill="currentColor"/><g transform="translate(0 -42) scale(.82)"><circle r="196" fill="var(--sheet)"/>'+
 repeat(84,i=>`<ellipse rx="72" ry="142" cy="-56" transform="rotate(${i*360/84})"/>`)+
 '<circle r="89" fill="var(--sheet)"/>'+ring(85)+ring(80)+
 repeat(12,i=>`<path d="M0 -72 Q3 -15 13 -8 L0 0Z" transform="rotate(${i*30})" fill="currentColor"/>`)+ '</g>',
 repeat(23,i=>`<path d="M-87 -111 L-191 0 -87 111 M87 -111 L191 0 87 111" transform="scale(${1-i*.014} ${1-i*.007})"/>`)+
 repeat(17,i=>`<path d="M${26+i*1.8} -151 L${-55+i*1.8} 151"/>`),
 '<g transform="rotate(-16)">'+
 '<path d="M-137 40 l15 125 q5 10 40 2 l-10 -122Z" fill="currentColor"/>'+
 repeat(16,i=>`<ellipse cx="${-153+i*4}" rx="17" ry="48"/>`)+
 repeat(35,i=>`<ellipse cx="${-93+i*5.3}" rx="${16+i*.67}" ry="${48+i*2.8}"/>`)+
 '<ellipse cx="92" rx="41" ry="145" fill="var(--sheet)" stroke-width="4"/>'+
 repeat(16,i=>`<ellipse cx="92" rx="${40-i*1.55}" ry="${141-i*6}"/>`)+
 repeat(6,i=>`<path d="M${146+i*10} ${-25-i*11} Q${151+i*15} 0 ${146+i*10} ${25+i*11}" stroke-width="3"/>`)+
 '</g>'

]

document.querySelectorAll('.trio svg').forEach((svg,i)=>{
 svg.innerHTML='<g fill="none" stroke="currentColor" stroke-width="1.55">'+plates[i]+'</g>'
 // Normalize the wire outlines only; filled shapes stay solid.
 svg.querySelectorAll('ellipse:not([fill]),path:not([fill])').forEach(line=>{
   line.setAttribute('pathLength','1')
   line.classList.add('wire')
 })
})
})()
