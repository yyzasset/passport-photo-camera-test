const all=(s,r=document)=>[...r.querySelectorAll(s)]
const panel=document.createElement('dialog')
panel.id='builder'
panel.setAttribute('aria-label','Passport photo builder')
document.body.append(panel)
const find=s=>panel.querySelector(s)
const formats=['US Passport Photo','Passport renewal photo','Baby Passport Photo','600x600 Photo','2x2 Photo']
let title,photo,zoom,x,y,turn,back
const canvas=document.createElement('canvas')
canvas.width=canvas.height=600
const ctx=canvas.getContext('2d')
function page(name,content,previous){
  back=previous
  panel.innerHTML=`<header><button id="prev">${previous?'← Back':'Onlinepassport.photos'}</button><button aria-label="Close" id="closeBuilder">✕</button></header><article><h2>${name}</h2>${content}</article>`
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  find('#prev').onclick=previous||(()=>panel.close())
  find('#closeBuilder').onclick=()=>panel.close()
  find('h2').tabIndex=-1
  find('h2').focus()
}
panel.onclose=()=>{portrait=null;photo=null;ctx.clearRect(0,0,600,600);panel.replaceChildren()}
panel.onclick=e=>{if(e.clientX<panel.getBoundingClientRect().left && e.target===panel)panel.close()}
function choose(){
  page('Choose document',`<input type="search" aria-label="Search documents" placeholder="Search documents"><small>United States</small>${formats.map((f,i)=>`<button class="row"><img src="assets/${i===3?1:0}.webp" alt=""><span>${f}<br><small>2 × 2 in · 600 × 600 px</small></span>›</button>`).join('')}<p hidden>No matching US passport formats.</p>`)
  const rows=all('.row',panel)
  rows.forEach((b,i)=>b.onclick=()=>upload(formats[i]))
  find('input').oninput=e=>{
    rows.forEach(b=>b.hidden=!b.innerText.toLowerCase().includes(e.target.value.toLowerCase().trim()) && !b.textContent.toLowerCase().includes(e.target.value.toLowerCase().trim()))
    find('p').hidden=rows.some(b=>!b.hidden)
  }
}
function upload(f){
  title=f
  page(f,`<small>2 × 2 in · 600 × 600 px</small><div class="drop"><img src="assets/0.webp" alt="Example portrait">Drop your photo here</div>
  <input type="file" accept="image/*" hidden><button class="primary">Upload photo</button><button id="camera">Take a photo</button>
  <p role="alert"></p><p>Face the camera in even light against a plain white background. Leave space around your head and shoulders.</p><small>Your photo stays on this device. Automatic framing and background removal run locally. No expert review or acceptance guarantee is included.</small>`,choose)
  const input=find('input'),drop=find('.drop')
  find('.primary').onclick=drop.onclick=()=>{input.removeAttribute('capture');input.click()}
  find('#camera').onclick=async()=>{
    if(matchMedia('(pointer:coarse)').matches){input.setAttribute('capture','user');input.click();return}
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:true})
      if(!panel.contains(input)){stream.getTracks().forEach(t=>t.stop());return}
      page('Take a photo','<video autoplay playsinline muted style="width:100%"></video><button class="primary">Capture photo</button>',()=>{stop();upload(f)})
      function stop(){stream.getTracks().forEach(t=>t.stop())}
      panel.addEventListener('close',stop,{once:true})
      const video=find('video')
      video.srcObject=stream
      find('.primary').onclick=()=>{
        if(!video.videoWidth)return
        photo=document.createElement('canvas')
        photo.width=video.videoWidth;photo.height=video.videoHeight
        photo.getContext('2d').drawImage(video,0,0)
        stop();reset();preparePhoto()
      }
    }catch{if(panel.contains(input))find('[role=alert]').textContent='Camera unavailable. Allow camera access or upload a photo.'}
  }
  input.onchange=()=>read(input.files[0])
  drop.ondragover=e=>e.preventDefault()
  drop.ondrop=e=>{e.preventDefault();read(e.dataTransfer.files[0])}
  async function read(file){
    if(!file)return
    const url=URL.createObjectURL(file),img=new Image()
    img.src=url
    try{await img.decode();if(panel.contains(input)){photo=img;reset();preparePhoto()}}
    catch{if(panel.contains(input))find('[role=alert]').textContent='Could not read this image. Try a JPEG or PNG.'}
    finally{URL.revokeObjectURL(url);input.value=''}
  }
}
function reset(){zoom=1;x=y=turn=0}
function draw(){
  const scale=600*zoom/Math.min(photo.width,photo.height)
  const w=photo.width*scale,h=photo.height*scale
  const clamp=(v,d)=>Math.sign(v)*Math.min(Math.abs(v),Math.max(0,(d-600)/2))
  x=clamp(x,turn%2?h:w);y=clamp(y,turn%2?w:h)
  ctx.fillStyle='white';ctx.fillRect(0,0,600,600)
  ctx.save();ctx.translate(300+x,300+y);ctx.rotate(turn*Math.PI/2)
  ctx.imageSmoothingQuality='high';ctx.drawImage(photo,-w/2,-h/2,w,h);ctx.restore()
}
function edit(){
  page('Adjust your photo',`<p>Drag to center your face in the oval. The guide won’t appear in the download.</p><div class="frame guide"></div>
  <label>Zoom <input type="range" min="1" max="12" step=".01" value="${zoom}"></label>
  <div style="display:flex;justify-content:space-between"><button id="rotate">↻ Rotate</button><button id="reset">Reset</button></div><button id="bgMode"></button>
  <button class="primary">Preview photo</button><button id="replace">Choose another photo</button>`,()=>upload(title))
  find('.frame').append(canvas);draw()
  let drag
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,x,y]}
  canvas.onpointermove=e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return
    const k=600/canvas.clientWidth
    x=drag[2]+(e.clientX-drag[0])*k;y=drag[3]+(e.clientY-drag[1])*k;draw()
  }
  canvas.onlostpointercapture=()=>drag=null
  find('input').oninput=e=>{zoom=+e.target.value;draw()}
  find('#rotate').onclick=()=>{turn++;[x,y]=[-y,x];draw()}
    const toggle=find('#bgMode')
  toggle.hidden=!portrait
  function refresh(){
    find('input').value=zoom
    toggle.textContent=portrait&&photo===portrait.white?'Use original background':'Use white background'
    draw()
  }
  toggle.onclick=()=>{photo=photo===portrait.white?portrait.original:portrait.white;refresh()}
  find('#reset').onclick=()=>{reset();if(portrait)restoreFrame();refresh()}
  refresh()
  find('#replace').onclick=()=>upload(title)
  find('.primary').onclick=preview
}
function preview(){
  page('Preview your photo',`<p>${title} · 600 × 600 px</p><div class="frame"></div><p>${portrait&&photo===portrait.white?"White background applied. For US passport submission, use a photo taken against a plain white or off-white wall without digital replacement.":"Check framing, lighting and background before downloading."}</p>
  <button class="primary">Download JPEG</button><button class="row">Download 4 × 6 in print sheet</button><button id="again">Start over</button>`,edit)
  find('.frame').append(canvas);canvas.onpointerdown=canvas.onpointermove=null
  find('.primary').onclick=()=>save(canvas,portrait&&photo===portrait.white?'passport-white':'passport')
  find('.row').onclick=()=>{
    const sheet=document.createElement('canvas')
    sheet.width=1200;sheet.height=1800
    for(let i=0;i<6;i++)sheet.getContext('2d').drawImage(canvas,i%2*600,Math.floor(i/2)*600)
    save(sheet,'passport-4x6')
  }
  find('#again').onclick=()=>{photo=null;choose()}
}
function save(source,name){
  source.toBlob(async blob=>{
    const data=new Uint8Array(await blob.arrayBuffer())
    // Set JFIF density to 300 pixels per inch.
    if(String.fromCharCode(...data.slice(6,10))==='JFIF')data.set([1,1,44,1,44],13)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([data],{type:'image/jpeg'}))
    a.download=name+'.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  },'image/jpeg',.96)
}
all('.drawer-trigger-button,.navbar-go-to-button,[data-testid=drawerTriggerButton]').forEach(b=>b.onclick=choose)
all('[class*=DocumentList_documentCardButton]').forEach((b,i)=>b.onclick=()=>upload(formats[[1,0,3][i]]))
all('a').forEach(a=>{
  if(a.hostname.replace(/^www\./,'')!=='onlinepassport.photos')return
  if(a.pathname==='/')a.href='./index.html'+a.hash
  if(/^\/(passport-photos|us-passport-photo|digital-passport-photo|baby-passport-photo|passport-renewal-photo|600x600-pixels-photo|2x2-photo)$/.test(a.pathname))
    a.onclick=e=>{e.preventDefault();upload(formats.find(f=>a.textContent.toLowerCase().includes(f.toLowerCase()))||formats[0])}
})
const tabs=all('.AllDocuments_tab__NPckY'),grids=all('.DocumentList_documentsRoot__keUfZ').slice(1)
tabs.forEach((t,i)=>t.onclick=()=>{
  tabs.forEach((b,j)=>{b.classList.toggle('AllDocuments_tabActive__AWie1',i===j);b.classList.toggle('AllDocuments_tabInactive__n3ut_',i!==j)})
  grids.forEach((g,j)=>g.classList.toggle('hidden',i!==j))
})
function menu(group){
  page(group?group.querySelector('button').innerText:'Menu','<button class="primary">Choose document</button>')
  find('.primary').onclick=choose
  const groups=group?[group]:all('.Submenu_submenu__trmxv').slice(0,4)
  for(const g of groups){
    if(!group){
      const b=document.createElement('button')
      b.className='row'
      b.textContent=g.querySelector('button').textContent.trim()+' ›'
      b.onclick=()=>menu(g)
      find('article').append(b)
    }else{
      for(const a of all('a',g)){
        const link=document.createElement('a')
        link.className='row'
        link.href=a.href
        link.textContent=(a.querySelector('[class*=submenuLinkTitle]')||a).textContent.replace('Most Popular','').trim()
        link.onclick=a.onclick
        if(link.textContent)find('article').append(link)
      }
    }
  }
  if(group&&innerWidth<900)find('#prev').onclick=()=>menu()
}
all('[aria-label="Open Navigation Menu"]').forEach(b=>b.onclick=()=>menu())
all('.menu-link').forEach(b=>b.onclick=()=>menu(b.closest('li')))
all('.DocumentList_showMoreButton__9KDom').forEach(b=>b.onclick=()=>{
  all('.Hidden_onMobile480__41XVJ',b.parentElement.parentElement).forEach(x=>x.style.setProperty('display','block','important'))
  b.parentElement.hidden=true
})
all('.TopFooter_accordionTrigger__3_qie').forEach((b,i)=>b.onclick=()=>{
  const g=all('.Submenu_submenu__trmxv').slice(0,4).find(x=>x.querySelector('button').textContent.trim()===b.textContent.trim())
  if(g)menu(g)
  else choose()
})
all('.BottomFooter_dropdownTrigger__b8o6r').forEach(b=>b.onclick=()=>{
  page('Choose region','<button class="primary">English (USA)</button>')
  find('.primary').onclick=()=>panel.close()
  for(const [code,name] of [['en-ca','Canada'],['en-gb','United Kingdom'],['en-au','Australia'],['fr-fr','France'],['de-de','Germany'],['es-es','Spain']]){
    find('article').insertAdjacentHTML('beforeend','<a class="row" href="https://onlinepassport.photos/'+code+'">'+name+' ↗</a>')
  }
})
const picker=document.createElement('div')
picker.id='picker'
picker.hidden=true
picker.append(document.getElementById('picker-template').content.cloneNode(true))
document.querySelector('main.theme').append(picker)
function hidePicker(){picker.hidden=true;document.body.style.overflow=''}
function openPicker(f=formats[0]){
  if(panel.open)panel.close()
  title=f
  picker.hidden=false
  document.body.style.overflow='hidden'
  const walk=document.createTreeWalker(picker,NodeFilter.SHOW_TEXT)
  while(walk.nextNode()){
    const node=walk.currentNode
    for(const name of formats)if(node.data.includes(name)){node.data=node.data.replace(name,f);break}
  }
  picker.querySelector('[role=dialog]').focus()
}
picker.querySelector('[data-testid=dialog-xButton]').onclick=hidePicker
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.hidden)hidePicker()})
picker.querySelector('[aria-haspopup=menu]').onclick=()=>{hidePicker();choose();all('.row',panel).forEach((b,i)=>b.onclick=()=>openPicker(formats[i]));find('#prev').onclick=()=>openPicker(title)}
const sample=document.createElement('button')
sample.textContent='Try a sample photo'
sample.className='tryPortrait'
picker.querySelector('[data-testid=drawer-uploadButton]').after(sample)
sample.onclick=async()=>{
  const im=new Image()
  im.src='assets/picker1.webp'
  await im.decode()
  hidePicker();photo=im;reset();preparePhoto()
}
if(location.protocol==='file:')sample.hidden=true
const pickerFile=picker.querySelector('input[type=file]')
all('[data-testid=drawer-uploadButton]',picker).forEach(b=>b.onclick=()=>pickerFile.click())
pickerFile.onchange=async()=>{
  const file=pickerFile.files[0]
  if(!file)return
  const img=new Image()
  img.src=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file)})
  try{await img.decode();hidePicker();photo=img;reset();preparePhoto()}
  catch{hidePicker();upload(title);find('[role=alert]').textContent='Please choose a JPEG or PNG photo.'}
  pickerFile.value=''
}
all('.drawer-trigger-button,.navbar-go-to-button,[data-testid=drawerTriggerButton]').forEach(b=>b.onclick=()=>openPicker())
all('[class*=DocumentList_documentCardButton]').forEach((b,i)=>b.onclick=()=>openPicker(formats[[1,0,3][i]]))
all('.NavbarLanguageSwitcher_trigger__5iRnF').forEach(b=>b.onclick=()=>document.querySelector('.BottomFooter_dropdownTrigger__b8o6r').click())




let portrait=null,toolPromise
function getTools(){
  if(!toolPromise)toolPromise=new Promise((resolve,reject)=>{
    if(window.createPortraitTools)return resolve(window.createPortraitTools())
    const script=document.createElement('script')
    script.src='assets/portrait.js'
    script.onload=()=>resolve(window.createPortraitTools())
    script.onerror=()=>reject(Error('Model files unavailable'))
    document.head.append(script)
  }).catch(e=>{toolPromise=null;throw e})
  return toolPromise
}
function square(size){
  const c=document.createElement('canvas')
  c.width=c.height=size
  return c
}
function restoreFrame(){
  zoom=portrait.zoom;x=portrait.x;y=portrait.y;turn=0
}
function identify(tools,image){
  const w=image.width,h=image.height
  const scale=Math.min(1,1080/Math.max(w,h))
  const input=square(Math.round(w*scale))
  input.height=Math.round(h*scale)
  input.getContext('2d').drawImage(image,0,0,input.width,input.height)
  const results=tools.face.detect(input).detections
  if(results.length>1)throw Error('Use a photo with just one person.')
  if(!results.length)throw Error('No face found. Try a closer, front-facing portrait.')
  const {keypoints:k,boundingBox:b}=results[0]
  return {cx:w*(k[0].x+k[1].x)/2,eye:h*(k[0].y+k[1].y)/2,unit:b.height*h/input.height}
}
function isolate(tools,image,{cx,eye,unit}){
  const n=960,w=image.width,h=image.height
  // Analyze a face-centered square so a wide room does not shrink the portrait.
  const side=Math.min(Math.min(w,h),unit*3.2)
  const left=Math.max(0,Math.min(w-side,cx-side/2))
  const top=Math.max(0,Math.min(h-side,eye-side*.42))
  const original=square(n),white=square(n)
  const o=original.getContext('2d',{willReadFrequently:true})
  o.drawImage(image,left,top,side,side,0,0,n,n)
  const result=tools.segment.segment(original)
  try{
    const [bg,hair,,skin]=result.confidenceMasks.map(m=>m.getAsFloat32Array())
    const center=(cx-left)*n/side,eyes=(eye-top)*n/side,face=unit*n/side
    let crown=Infinity,chin=0,fg=0
    const pixels=o.getImageData(0,0,n,n)
    for(let v=0;v<n;v++){
      let hits=0,jaw=0
      for(let u=0;u<n;u++){
        const i=v*n+u
        if(Math.abs(u-center)<face*.32){
          if(skin[i]+hair[i]>.55)hits++
          if(skin[i]>.48)jaw++
        }
        // Smooth the uncertain transition around hair while keeping the interior opaque.
        const t=Math.min(1,Math.max(0,(.83-bg[i])/.63))
        const a=t*t*(3-2*t)
        fg+=a
        for(let j=4*i;j<4*i+3;j++)pixels.data[j]=255-(255-pixels.data[j])*a
        pixels.data[4*i+3]=255
      }
      if(hits>face*.085&&v<eyes)crown=Math.min(crown,v)
      if(jaw>face*.09&&v>eyes)chin=v
    }
    if(fg<n*n*.035||fg>n*n*.985)throw Error('Could not separate the person. Try a clearer photo.')
    white.getContext('2d').putImageData(pixels,0,0)
    if(!isFinite(crown)||eyes-crown<face*.33)crown=eyes-face*.69
    if(chin-eyes<face*.4||chin-eyes>face*.98)chin=eyes+face*.66
    // Match the reference square: about 13% headroom and 65% visible head including hair.
    // Keep the eyes within a narrow band for different hairlines.
    const head=chin-crown
    const width=Math.min(n,Math.max(head/.65,(eyes-crown)/.34))
    const eyeLine=Math.max(.40,Math.min(.425,.128+(eyes-crown)/width))
    const cropTop=Math.max(0,Math.min(n-width,eyes-eyeLine*width))
    const z=n/width
    return {original,white,zoom:z,x:(n/2-center)*600/width,y:(n/2-cropTop)*600/width-300,
      size:Math.round(side*width/n),tight:crown-cropTop<width*.065||head>width*.6875}
  }finally{result.close()}
}
async function preparePhoto(){
  portrait=null
  const source=photo
  const names=['Reading your photo','Finding your face','Checking head size and position','Replacing the background with white','Centering your head and shoulders','Checking crop resolution','Preparing the 600 × 600 JPEG']
  // Minimum display times measured from the reference mobile checklist.
  const durations=[4160,2410,2360,5230,4650,2430,5050]
  page('Preparing your photo',`<div class="processing"><div class="scan"></div><div><div class="progressInfo"><strong>${title}</strong><span aria-live="polite">0 / 7</span></div><progress max="7" value="0" aria-label="Photo editing"></progress><ol>${names.map(name=>'<li><i>✓</i><div>'+name+'<small></small></div></li>').join('')}</ol><p role="status">Processing on your device…</p><button class="primary" hidden>Preview photo</button><button id="adjust" hidden>Adjust framing or background</button></div></div>`,()=>upload(title))
  const view=find('.processing'),rows=all('li',view)
  const live=()=>panel.open&&panel.contains(view)
  const thumb=square(600),c=thumb.getContext('2d')
  const side=Math.min(source.width,source.height)
  c.drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,600,600)
  find('.scan').append(thumb)
  let index=0
  let started
  const list=find('ol')
  function activate(){
    const row=rows[index]
    row.className='running'
    row.querySelector('i').textContent=index+1
    row.setAttribute('aria-current','step')
    const offset=row.getBoundingClientRect().top-list.getBoundingClientRect().top
    list.scrollTo({top:list.scrollTop+offset-list.clientHeight*.32,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
    started=performance.now()
  }
  // Include actual inference time so slower phones don't wait twice.
  const pause=()=>new Promise(resolve=>setTimeout(resolve,Math.max(0,durations[index]-(performance.now()-started))))
  function finish(detail,ok=true){
    const row=rows[index++]
    row.removeAttribute('aria-current')
    row.className=ok?'done':'review'
    row.querySelector('i').textContent=ok?'✓':'!'
    row.querySelector('small').textContent=detail
    find('progress').value=index
    find('.progressInfo span').textContent=index+' / '+names.length
    if(rows[index])activate()
    else list.scrollTop=0
  }
  activate()
  try{
    const tools=await getTools();if(!live())return
    await pause();if(!live())return
    finish(source.width+' × '+source.height+' px')
    const face=identify(tools,source)
    await pause();if(!live())return
    finish('One face detected')
    const framed=isolate(tools,source,face)
    await pause();if(!live())return
    portrait=framed
    finish(portrait.tight?'Try a photo with more space above your head.':'Head and eye positions measured',!portrait.tight)
    await pause();if(!live())return
    photo=portrait.white
    c.drawImage(photo,0,0,600,600)
    finish('White background applied')
    await pause();if(!live())return
    restoreFrame();draw();c.drawImage(canvas,0,0)
    finish('Face-centered square crop')
    await pause();if(!live())return
    finish(portrait.size<600?'Enlarged from a '+portrait.size+' px crop. A larger original will look sharper.':'Source crop is at least 600 px',portrait.size>=600)
    const proof=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.96))
    if(!live())return
    if(!proof)throw Error('JPEG encoding failed')
    await pause();if(!live())return
    finish('2 × 2 in at 300 dpi')
    find('h2').textContent='Review your photo'
    find('[role=status]').textContent='Check the edges of your hair and shoulders before saving.'
    find('.primary').onclick=preview
    find('#adjust').hidden=false
    find('#adjust').onclick=edit
  }catch(e){
    if(!live())return
    console.error(e)
    rows[index]?.classList.remove('running')
    find('h2').textContent='Automatic editing paused'
    find('[role=status]').textContent=/^(No face|Use a photo|Could not separate)/.test(e.message)?e.message:'The portrait model could not run here. Try a WebGL-enabled browser.'
    find('.primary').textContent='Try another photo'
    find('.primary').onclick=()=>upload(title)
    find('#adjust').hidden=false
    find('#adjust').textContent='Crop original manually'
    find('#adjust').onclick=edit
  }
  view.classList.add('finished')
  list.scrollTop=0
  panel.scrollTop=0
  find('.primary').hidden=false
}
// Keep the native camera picker in the original tap event on iOS and Android.
pickerFile.accept='image/*'
const cameraFile=pickerFile.cloneNode(false)
cameraFile.setAttribute('capture','user')
picker.append(cameraFile)
cameraFile.onchange=async()=>{
  const file=cameraFile.files[0]
  if(!file)return
  cameraFile.value=''
  const image=new Image(),url=URL.createObjectURL(file)
  try{
    image.src=url
    await image.decode()
    hidePicker()
    photo=image
    reset()
    preparePhoto()
  }catch{
    hidePicker()
    upload(title)
    find('[role=alert]').textContent='Could not open this photo. Try a JPEG or PNG from your library.'
  }finally{URL.revokeObjectURL(url)}
}
all('[data-testid=drawer-uploadButton]',picker).forEach(b=>{
  const group=document.createElement('div')
  group.className='captureChoices'
  const take=document.createElement('button')
  take.textContent='Take a photo'
  take.onclick=()=>{
    if(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0)cameraFile.click()
    else{hidePicker();upload(title);find('#camera').click()}
  }
  b.textContent='Upload photo'
  b.before(group)
  group.append(take,b)
})
