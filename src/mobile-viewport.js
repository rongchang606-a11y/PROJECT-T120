// The browser can resize the visible surface independently of the layout viewport.
export function bindMobileViewport(root,clear,fullscreenButton,status) {
  function fullElement(){return document.fullscreenElement??document.webkitFullscreenElement}
  let width,height,pending=false
  function resize(){
    if(pending)return
    pending=true
    requestAnimationFrame(()=>{
      const v=window.visualViewport
      const useVisual=v&&Math.abs(v.scale-1)<.02
      const w=Math.floor(useVisual?v.width:window.innerWidth)
      const h=Math.floor(useVisual?v.height:window.innerHeight)
      if(w!==width||h!==height){
        clear()
        root.style.setProperty('--mobile-vw',w+'px')
        root.style.setProperty('--mobile-vh',h+'px')
        width=w
        height=h
      }
      pending=false
    })
  }
  function sync(){
    fullscreenButton.textContent=fullElement()?'退出全屏':'进入全屏'
    fullscreenButton.setAttribute('aria-pressed',String(Boolean(fullElement())))
    if(fullElement())status.textContent=''
    resize()
  }
  for(const event of ['resize','orientationchange'])window.addEventListener(event,resize)
  window.visualViewport?.addEventListener('resize',resize)
  for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,sync)
  const denied='浏览器未允许全屏，游戏继续铺满可用画面。'
  for(const event of ['fullscreenerror','webkitfullscreenerror'])document.addEventListener(event,()=>{
    status.textContent=denied
    sync()
  })
  fullscreenButton.addEventListener('click',async()=>{
    const rootElement=document.documentElement
    const enter=rootElement.requestFullscreen??rootElement.webkitRequestFullscreen
    const exit=document.exitFullscreen??document.webkitExitFullscreen
    if(!fullElement()&&!enter){
      status.textContent='此浏览器未提供全屏 API，游戏已铺满可用画面。'
      return
    }
    try{
      status.textContent=''
      clear()
      if(fullElement())await exit.call(document)
      else await enter.call(rootElement)
      sync()
    }catch{
      status.textContent=denied
      resize()
    }
  })
  sync()
}
