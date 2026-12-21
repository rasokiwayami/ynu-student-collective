document.querySelectorAll('.album').forEach(album => {
  const frames = album.querySelector('.frames')
  const controls = album.querySelector('.transport')
  const count = frames.children.length
  const output = controls.querySelector('output')
  let current = 0
  function show(index) {
    current = (index + count) % count
    frames.scrollTo({left:current * frames.clientWidth, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
  }
  controls.hidden = false
  controls.querySelectorAll('button').forEach((button,i) => button.onclick = () => show(current + (i ? 1 : -1)))
  frames.addEventListener('scroll', () => {
    if (!frames.clientWidth) return
    const index = Math.round(frames.scrollLeft / frames.clientWidth)
    output.textContent = (index+1) + ' / ' + count
    current = index
  }, {passive:true})
})
