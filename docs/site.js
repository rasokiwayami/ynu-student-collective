// 全ページ共通の動き
// 現れる動き
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'})
document.querySelectorAll('.reveal, .examples-list li, .trio svg, .spread .amount, .story time, .upcoming figure, .mast em').forEach(el=>io.observe(el))
// ヘッダーの下線
const header=document.querySelector('.header')
addEventListener('scroll',()=>header.classList.toggle('is-stuck',scrollY>8),{passive:true})
// 作品のフィルム: 右から左へ流れ続ける。乗せると減速して止まり、押すと作品が開く
;(()=>{
const film=document.querySelector('.film');if(!film)return
const track=film.querySelector('.film-track'),base=[...track.children]
// 途切れないように、同じ並びを3回くり返す。くり返しの分は読み上げとTabの対象から外す
for(let k=0;k<2;k++)base.forEach(li=>{const c=li.cloneNode(true);c.setAttribute('aria-hidden','true');c.querySelector('a').tabIndex=-1;track.append(c)})
const cards=[...track.querySelectorAll('.film-card')],n=cards.length
const preference=matchMedia('(prefers-reduced-motion: reduce)')
let still=preference.matches
let w=0,L=0,R=0,half=0,off=0,speed=still?0:1,want=speed,hover=false,drag=null,moved=0,seen=false,raf=0,last=0
function measure(){w=cards[0].offsetWidth;L=w*n;half=film.clientWidth/2;R=Math.max(film.clientWidth*0.95,900)}
function place(){
for(let i=0;i<n;i++){
let x=((i*w+off)%L+L)%L;if(x>L/2)x-=L
const c=cards[i]
if(Math.abs(x)>half+w*1.2){c.style.visibility='hidden';continue}
const t=x/R
// 円の内側に並べる: 中央がいちばん奥、両端が手前に来て内側を向く
c.style.visibility='visible'
c.style.transform=`translate3d(${(R*Math.sin(t)).toFixed(1)}px,0,${(R*(1-Math.cos(t))+1).toFixed(1)}px) rotateY(${(-t*57.2958).toFixed(2)}deg)`}}
function tick(now){
const dt=Math.min(50,now-last);last=now
want=still||hover||drag?0:1
speed+=(want-speed)*Math.min(1,dt/260)
if(!drag)off-=speed*dt*0.055
place()
if(seen&&!still)raf=requestAnimationFrame(tick)}
film.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover=true})
film.addEventListener('pointerleave',()=>hover=false)
film.addEventListener('focusin',e=>{hover=true
// キーボードで選んだ作品を中央に寄せる
const i=cards.indexOf(e.target);if(i>=0&&e.target.matches(':focus-visible')){let x=((i*w+off)%L+L)%L;if(x>L/2)x-=L;off-=x;place()}})
film.addEventListener('focusout',()=>hover=false)
// 指やマウスで横に送れる。動かしたあとのクリックでは作品を開かない
film.addEventListener('pointerdown',e=>{drag=e;moved=0})
addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.pointerId)return;const dx=e.clientX-drag.clientX;moved+=Math.abs(dx);off+=dx;drag=e;if(still||!seen)place()})
;['pointerup','pointercancel'].forEach(t=>addEventListener(t,()=>drag=null))
film.addEventListener('click',e=>{if(moved>8){e.preventDefault();moved=0}},true)
film.addEventListener('dragstart',e=>e.preventDefault())
new ResizeObserver(()=>{measure();place()}).observe(film)
function resumeFilm(){
 cancelAnimationFrame(raf)
 if(seen&&!still){last=performance.now();raf=requestAnimationFrame(tick)}
}
preference.addEventListener('change',e=>{still=e.matches;speed=0;resumeFilm()})
new IntersectionObserver(e=>{seen=e[0].isIntersecting;resumeFilm()}).observe(film)
measure();place()
})()
// 写真2枚の入れ替え: 小さい方を押すと大きくなり、説明も入れ替わる
;(()=>{
const shots=[...document.querySelectorAll('.shot')],shotCap=document.querySelector('.shots .caption');if(!shots.length)return
shots.forEach(b=>b.addEventListener('click',()=>{if(!b.classList.contains('is-sub'))return
shots.forEach(s=>{const main=s===b;s.classList.toggle('is-main',main);s.classList.toggle('is-sub',!main)
if(main){s.removeAttribute('aria-label');shotCap.textContent=s.dataset.cap}else s.setAttribute('aria-label',document.documentElement.lang==='en'?'Enlarge photo: '+s.dataset.cap:s.dataset.cap.split('　')[0]+'の写真を大きく表示する')})}))
})()
// てのひら分子の本体は、枠が見えてから読み込む（読み込み時に本体が親ページを動かすのを避ける）
;(()=>{const live=document.querySelector('.work-live');if(!live)return
const frame=live.querySelector('iframe')
const lio=new IntersectionObserver(es=>{if(es[0].isIntersecting){lio.disconnect();frame.addEventListener('load',()=>live.classList.add('is-ready'));frame.src=frame.dataset.src}},{threshold:0.6})
lio.observe(live)})()
// 種類で絞り込む: .chip を押すと、同じページの [data-kind] の行を切り替える。月の中が空になったら月ごと隠す
;(()=>{const chips=[...document.querySelectorAll('.chip')];if(!chips.length)return
const rows=[...document.querySelectorAll('li[data-kind]')],groups=[...document.querySelectorAll('.ledger-month')]
chips.forEach(c=>c.addEventListener('click',()=>{chips.forEach(x=>x.setAttribute('aria-pressed',x===c))
rows.forEach(r=>{r.hidden=c.dataset.kind!=='all'&&r.dataset.kind!==c.dataset.kind;r.classList.add('is-in')})
groups.forEach(g=>g.hidden=![...g.querySelectorAll('li[data-kind]')].some(r=>!r.hidden))}))})()
