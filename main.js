import {rideLine,run,railLoad} from './line.js'
import {ride,cameras,sceneryVersion} from './ride.js'

import '@fontsource-variable/manrope'
import './style.css'
import {createIcons,Settings2,Video,Maximize,Play,Pause,Volume2,VolumeX,TriangleRight,MoveDiagonal,Activity,RotateCcw} from 'lucide'
const $=s=>document.querySelector(s), icons=()=>createIcons({icons:{Settings2,Video,Maximize,Play,Pause,Volume2,VolumeX,TriangleRight,MoveDiagonal,Activity,RotateCcw}})
const bottom=[
['Pick your exit','Look up the wave to the ring.','The board gains speed on the drop. Choose where you want to come back up the face. Keep your knees soft.'],
['Get low','Bend both knees. Lower your hips.','Compress as the board reaches the bottom. Keep your chest lifted and both feet planted.'],
['Carve the arc','Stay low. Guide your chest toward the exit.','On the wave, lean onto the toe-side edge to curve back up the face. On land, just soften your ankles and turn your chest. Keep both heels down.'],
['Drive up the face','Rise as the nose points up the wave.','Extend smoothly through both legs. Follow the new line with your eyes and finish with soft knees.']]
const topTurn=[
 ['Spot the descent','Look down the face toward the ring.','Turn on the upper face, below the crest. Pick a clear line back down. Start looking before the board turns.'],
 ['Release the rail','Soften your knees. Let the board flatten.','Ease off the edge that carried you up. Keep your weight centered as the board passes through flat.'],
 ['Redirect the nose','',''],
 ['Follow the drop','Bend your knees to absorb the descent.','As the nose points down, center your hips between your feet. Absorb the drop and settle into a balanced stance for the next bottom turn.']]
let down=false,phases=bottom
const video=$('video'),canvas=$('#stage canvas:last-of-type'),ctx=canvas.getContext('2d'),mint='#8ed8c6'
function preference(key,fallback){
 try{return localStorage.getItem('turn.'+key)??fallback}
 catch{return fallback}
}
function savePreference(key,value){
 try{localStorage.setItem('turn.'+key,String(value))}
 catch{/* Practice still works when browser storage is disabled. */}
}
// Preserve the playback pace selected before the 1× speed was introduced.
const legacySpeed=preference('speed','0.5')
const storedRate=Number(preference('playbackRate',Number(legacySpeed)/2))
let rate=[.25,.5,1].includes(storedRate)?storedRate:.25
// Keep the seek bar in lesson units so the same positions select the
// same poses at every speed. A full-speed phase now takes 800 ms.
const tempo=1.25
const lessonRate=()=>4*tempo*rate
let goofy=preference('stance','regular')==='goofy'
let leftWave=preference('wave','right')==='left'
let t=0,playing=!matchMedia("(prefers-reduced-motion: reduce)").matches,phase=-1,voice=false,stream,model,reps=0,held=0,lastVideo=-1,startTime,prev=performance.now()
const frontside=()=>goofy===leftWave
const toeCue=phases[2]
toeCue[1]='Stay low. Turn toward your toes.'
const heelCue=['Carve the arc','Stay low. Look over your lead shoulder.','With your back to the wave, open your chest toward the exit. On the water, engage the heel-side rail. On land, keep both feet flat.']
function lessonCue(n){
 if(down)return phases[n][1]
 const direction=leftWave?'left':'right'
 if(n===0)return 'From takeoff, turn to your '+direction+'. Follow the ring.'
 if(n===3)return 'Rise as the board climbs back up the face.'
 return phases[n][1]
}
const mediumText={
 right:'Turn right.',left:'Turn left.',compress:'Bend your knees.',
 toes:'Shift to your toes.',shoulder:'Shift to your heels.',rise:'Rise up.',
 look:'Look down.',flatten:'Flatten the board.',
 'heels-down':'Roll to your heels.','toes-down':'Roll to your toes.',absorb:'Absorb the drop.'
}
const verbText={turn:'Turn',bend:'Bend',carve:'Carve',rise:'Rise',look:'Look',flatten:'Flatten',redirect:'Redirect',absorb:'Absorb'}
function instruction(){
 const clips=rate===1
  ? down?['look','flatten','redirect','absorb']:['turn','bend','carve','rise']
  : down?['look','flatten',frontside()?'heels-down':'toes-down','absorb']
        :[leftWave?'left':'right','compress',frontside()?'toes':'shoulder','rise']
 const clip=clips[phase]
 const folder=rate===.5?'medium/':rate===1?'verb/':''
 const text=rate===1?verbText[clip]:rate===.5?mediumText[clip]:lessonCue(phase)
 return {src:'/coach/'+folder+clip+'.mp3',text}
}
const instructor=new Audio()
function speak(){
 if(!voice)return
 instructor.pause()
 instructor.src=instruction().src
 instructor.playbackRate=stream?1:tempo
 instructor.play().catch(error=>{
  if(error.name==='AbortError')return
  voice=false
  controls()
  feedback('Instructor audio unavailable. Tap the speaker to retry.')
 })
}
function select(n){
 if(phase===n)return
 phase=n;held=0
 phases[0][1]=lessonCue(0)
 phases[3][1]=lessonCue(3)
 $('#cue').textContent=instruction().text
 $('#foot').textContent=(frontside()?'Frontside · ':'Backside · ')+(down&&n===1?'Flat':(frontside()!==(down&&n>=2)?'Toes':'Heels'))+' · '+(goofy?'Right foot forward':'Left foot forward')
 $('#steps').innerHTML=phases.map(([title,desc],i)=>`<button class="${i===n?'active':''}" data-index="${i}"><span>${i+1}</span><div>${title}<small>${desc}</small></div></button>`).join('')
 speak()
}
$('#steps').onclick=e=>{let b=e.target.closest('button');if(b&&!stream){t=b.dataset.index*4000+3000;pause()}}
$('.metrics').innerHTML=['Knee bend','Torso lean','Shoulder tilt'].map((m,i)=>`<div class="metric"><i data-lucide="${['triangle-right','move-diagonal','activity'][i]}"></i><div><small>${m}</small><b></b></div></div>`).join('')
const values=[...document.querySelectorAll('.metric b')]
function metrics(a=[]){values.forEach((v,i)=>v.textContent=a.length?Math.round(a[i])+'°':'—')}
function controls(){
 $('#play').innerHTML='<i data-lucide="'+(playing?'pause':'play')+'"></i>'
 $('#sound').setAttribute('aria-pressed',String(voice))
 $('#sound').innerHTML='<i data-lucide="'+(voice?'volume-2':'volume-x')+'"></i>';icons()
}
function pause(){instructor.pause();playing=false;controls()}
$('#play').onclick=()=>{if(playing)return pause();playing=true;controls();if(voice&&instructor.paused&&!instructor.ended&&instructor.src)instructor.play().catch(()=>{})}
$('#timeline').oninput=e=>{
 const value=+e.target.value
 pause()
 t=value%16000
 chooseTurn(value>=16000)
}
const speeds=document.querySelectorAll('[data-speed]')
const stances=document.querySelectorAll('[data-stance]')
const directions=document.querySelectorAll('[data-wave]')
function syncPreferences(){
 for(const button of stances)button.setAttribute('aria-pressed',String((button.dataset.stance==='goofy')===goofy))
 for(const button of directions)button.setAttribute('aria-pressed',String((button.dataset.wave==='left')===leftWave))
 for(const button of speeds)button.setAttribute('aria-pressed',String(Number(button.dataset.speed)===rate))
}
for(const button of speeds)button.onclick=()=>{
 if(rate===Number(button.dataset.speed))return
 rate=Number(button.dataset.speed)
 savePreference('playbackRate',rate)
 $('#cue').textContent=instruction().text
 if(voice)speak()
 syncPreferences()
}
$('#sound').onclick=()=>{voice=!voice;controls();if(voice)speak();else instructor.pause()}
function resetLesson(){
 phases=down?topTurn:bottom
 if(down){
   const rail=frontside()?'heels':'toes'
   phases[2]=['Redirect the nose','Roll toward your '+rail+'. Turn down the face.','Change to the '+(frontside()?'heel':'toe')+'-side rail. Guide the board with your back foot as your shoulders and hips come around. On land, keep both feet planted.']
 }else phases[2]=frontside()?toeCue:heelCue
 phase=-1
 baseline=null
 select(stream?0:Math.floor(t/4000))
 course(stream?0:t/16000)
}
function chooseTurn(next){
 if(next===down)return
 down=next
 $('h1').textContent=down?'Top turn':'Bottom turn'
 announceTurn()
 $('#course circle').setAttribute('cx',down?150:84)
 resetLesson()
}
function announceTurn(){
 const title=$('#turnTitle')
 title.getAnimations().forEach(animation=>animation.cancel())
 title.animate([
  {opacity:1,transform:'scale(1)',offset:0},
  {opacity:1,transform:'scale(1)',offset:.35},
  {opacity:0,transform:'scale(1.35)',offset:1}
 ],{duration:(rate===1?600:900)/(stream?1:tempo),easing:'ease-in-out'})
}
for(const button of stances)button.onclick=()=>{
 const next=button.dataset.stance==='goofy'
 if(next===goofy)return
 goofy=next
 savePreference('stance',goofy?'goofy':'regular')
 syncPreferences()
 resetLesson()
}
function setWave(left){
 if(left===leftWave)return
 leftWave=left
 syncPreferences()
 resetLesson()
}
for(const button of directions)button.onclick=()=>{
 savePreference('wave',button.dataset.wave)
 setWave(button.dataset.wave==='left')
}
function alternateWave(){
 if($('#alternate').checked)setWave(!leftWave)
}
$('#expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('article').requestFullscreen()
$('#replay').onclick=()=>{
 if(stream)return
 t=0
 resetLesson()
 playing=true
 controls()
 lastDemo=null
 announceTurn()
}
const mid=([a,b],[x,y])=>[(a+x)/2,(b+y)/2]
const angle=([x,y],[a,b])=>Math.atan2(b-y,a-x)*180/Math.PI
function render(p){
 const [head,l,r,el,er,wl,wr,h,k,a,b,f,g]=p,hip=mid(h,k),chest=mid(l,r)
 const bend=(x,y,z)=>Math.abs((angle(x,y)-angle(y,z)+540)%360-180)
 const kneeBend=(bend(h,a,f)+bend(k,b,g))/2
 metrics([kneeBend,Math.abs(angle(hip,chest)+90),Math.abs(angle(l,r))])
 ctx.lineCap='round';ctx.lineJoin='round'
 function line(points,color,width){ctx.beginPath();for(const q of points)ctx.lineTo(...q);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 function dot(q,size,color){ctx.beginPath();ctx.arc(...q,size,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}

 const bones=[[wl,el,l,r,er,wr],[l,h,k,r],[f,a,h],[g,b,k],[chest,head]]

 ctx.shadowColor='#002d31';ctx.shadowBlur=6
 for(const path of bones)for(let i=1;i<path.length;i++)if(path[i-1]&&path[i])line([path[i-1],path[i]],mint,4)
 line([chest,hip],'#ffffff99',2)
 for(const q of p)if(q){dot(q,8,'#10504c');dot(q,6,'white');dot(q,3,mint)}
 ctx.shadowBlur=0

 return kneeBend
}
const arc=$('#arc')
const samples=160
const linePoints=Array.from({length:samples+1},(_,i)=>{
 const {along,across}=rideLine(2*i/samples)
 return [18+132*along/(2*run),40+across*15]
})
arc.setAttribute('d','M'+linePoints.join(' L'))
$('#course circle').setAttribute('cy',linePoints[samples/2][1])
const distances=[0]
for(let i=1;i<=samples;i++){
 const [x,y]=linePoints[i], [a,b]=linePoints[i-1]
 distances.push(distances[i-1]+Math.hypot(x-a,y-b))
}
function course(progress){
 const edge=$('#surfer path:last-child')
 const load=railLoad(Number(down)+progress)
 edge.setAttribute('transform',load<0?'scale(1 -1)':'')
 edge.style.opacity=Math.min(1,Math.abs(load)*2)
 const index=(Number(down)+progress)*samples/2
 const i=Math.min(samples-1,Math.floor(index))
 const distance=distances[i]+(distances[i+1]-distances[i])*(index-i)
 const point=arc.getPointAtLength(distance),next=arc.getPointAtLength(distance+.01)
 $('#course').setAttribute('transform',leftWave?'':'translate(170 0) scale(-1 1)')
 $('#trail').setAttribute('stroke-dasharray',distance+' '+(distances[samples]+1))
 $('#surfer').setAttribute('transform','translate('+point.x+' '+point.y+') rotate('+Math.atan2(next.y-point.y,next.x-point.x)*180/Math.PI+')')
}
// Keep world travel independent of the two-turn lesson clock.
let completedPairs=0
let view=0
$('#view').onclick=e=>{
 view=(view+1)%cameras.length
 e.currentTarget.textContent=cameras[view]+' ↻'
}
function demo(w,h){
 course(t/16000)
 select(Math.floor(t/4000));const elapsed=t+(down?16000:0)
 $('#timeline').value=elapsed
 $('#time').textContent='0:'+String(Math.floor(elapsed/(1000*lessonRate()))).padStart(2,'0')
 $('#duration').textContent='0:'+(32/lessonRate()).toFixed(1).padStart(4,'0')
 const pose={nose:leftWave?1:-1,face:goofy?-1:1}
 metrics(ride(ctx,w,h,completedPairs*2+(down?1:0)+t/16000,pose,cameras[view]))
}
function feedback(msg){$('#feedback').textContent=msg}
let nextDetection=0,baseline=null,lastSeen=0
function live(now,w,h){
 if(now<nextDetection)return
 if(video.readyState<2||video.currentTime===lastVideo)return
 lastVideo=video.currentTime
 const detection=model.detectForVideo(video,now),result=detection.landmarks[0]
 nextDetection=performance.now()+45
 ctx.clearRect(0,0,w,h)
 let ids=[0,12,11,14,13,16,15,24,23,26,25,28,27]
 const visible=i=>result?.[i]?.visibility>=.5&&result[i].x>=0&&result[i].x<=1&&result[i].y>=0&&result[i].y<=1
 if(![11,12,23,24,25,26,27,28].every(visible)){
 held=0;metrics()
 if(now-lastSeen>300)feedback(!visible(27)||!visible(28)?'Keep both feet in frame':'Bring both shoulders and hips into view')
 if(now-lastSeen>2000){baseline=null;select(0);course(0)}
 return
 }
 const scale=Math.min(w/video.videoWidth,h/video.videoHeight),vw=scale*video.videoWidth,vh=scale*video.videoHeight
 lastSeen=now
 let p=ids.map(i=>!visible(i)?null:[(w-vw)/2+(1-result[i].x)*vw,(h-vh)/2+result[i].y*vh])
 if(p[1][0]>p[2][0])for(let i=1;i<13;i+=2)[p[i],p[i+1]]=[p[i+1],p[i]]
 ctx.save();ctx.scale(w/700,w/700);const knee=render(p.map(q=>q?.map(v=>v*700/w)));ctx.restore()
 const width=Math.abs(p[2][0]-p[1][0]),hip=mid(p[7],p[8])[1]
 const world=detection.worldLandmarks?.[0]
 const yaw=world?Math.atan2(world[11].z-world[12].z,Math.abs(world[11].x-world[12].x)):0
 const ready=width>0&&Math.abs(p[12][0]-p[11][0])>width*1.1&&knee<40
 const low=baseline&&hip>baseline.hip+.1*baseline.width&&knee>baseline.knee+8
 const rotated=baseline&&(down?-1:1)*(leftWave?-1:1)*(yaw-baseline.yaw)>.24
 const ok=[ready,low,low&&rotated,baseline&&hip<baseline.hip+.09*baseline.width&&knee<baseline.knee+10][phase]
 if(!ok)held=0
 else if(!held)held=now
 feedback(phase===0?'Feet apart, face the camera':phase===2&&!low?(down?'Soften your knees as you redirect':'Stay low through the arc'):phases[phase][1])
 if(held&&now-held>(phase===0?450:125)){
   if(phase===0)baseline={hip,width,knee,yaw}
   const complete=phase===3
   if(complete)reps++
   if(complete){
    chooseTurn(!down)
    if(!down)alternateWave()
   }
   else {select((phase+1)%4);course(phase/4)}
   $('#badge').textContent='Live · '+reps+' turns'
 }
}
let lastDemo
function frame(now){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(canvas.width!==w*2||canvas.height!==h*2){canvas.width=w*2;canvas.height=h*2;ctx.setTransform(2,0,0,2,0,0);lastVideo=-1}
 if(stream){lastDemo=null;try{live(now,w,h)}catch(error){stop();feedback(error.message)}}
 else{
 if(playing){
   t+=Math.max(0,Math.min(now-prev,250))*lessonRate()
   if(t>=16000){
     t-=16000
     if(down)completedPairs++
     chooseTurn(!down)
     if(!down)alternateWave()
   }
 }
 const key=[w,h,t,goofy,leftWave,down,view,completedPairs,rate,sceneryVersion].join()
 if(key!==lastDemo){
 lastDemo=key
 $('#badge').hidden=true
 demo(w,h)
 }
 }
 prev=now;requestAnimationFrame(frame)
}
syncPreferences();resetLesson();controls();announceTurn();requestAnimationFrame(frame)
const dialog=$('dialog')
function show(title,html){$('#content').innerHTML='<h2>'+title+'</h2>'+html;dialog.showModal()}
$('#close').onclick=()=>dialog.close()
$('#settings').onclick=()=>show('Practice setup','<p>Set your camera at hip height, facing your chest. Leave room to stretch both arms out. Your video stays on this device.</p><p>Regular means left foot forward. Goofy means right foot forward. The board points down the line. Changing stance turns the rider around. The two checkerboard views keep the deck fixed. In both views, blue marks the rider’s left arm and orange marks the right. Mint marks the shoulders, gold marks the hips, and the head arrow shows where she looks. The dark leg leads and the lighter leg trails. Left and right are fixed at takeoff, looking down the wave. From the pool deck, the surfer’s right appears on the left of the screen. Regular on a right or goofy on a left faces the wave (frontside). The other combinations are backside.</p><p>Angles are 2D estimates. Knee bend averages both legs from straight. Torso lean uses vertical and shoulder tilt uses horizontal as references.</p><p>Use the speaker button for spoken cues. Stop the camera to save your turn count locally.</p><p><b>Technique notes</b> A bottom turn compresses through the knees and hips, engages the rail, then extends up the face. A top turn looks down the intended line, releases the rail, redirects, and absorbs the drop.</p><p>References: <a href="https://tutorials.barefootsurftravel.com/articles/proper-bottom-turn/" target="_blank" rel="noreferrer">Bottom turn guide</a> · <a href="https://tutorials.barefootsurftravel.com/articles/top-turns-surf/" target="_blank" rel="noreferrer">Top turn guide</a>.</p>')
const sessions=()=>JSON.parse(localStorage.turnSessions||'[]')
$('#history').onclick=()=>show('Sessions',sessions().map(s=>`<p>${new Date(s.date).toLocaleString()} · ${s.reps} turns · ${s.seconds}s</p>`).join('')||'<p>Your first practice will appear here when you stop the camera.</p>')
$('#practice').onclick=()=>$('#stage').scrollIntoView({behavior:'smooth',block:'center'})
const start=$('#start')
function stop(){
 stream.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null
 localStorage.turnSessions=JSON.stringify([{date:Date.now(),reps,seconds:Math.round((Date.now()-startTime)/1000)},...sessions()].slice(0,100))
 $('article').classList.remove('live');$('#badge').hidden=true;$('#badge').textContent='';feedback('');start.textContent='Start camera';lastVideo=-1;phase=-1
}
start.onclick=async()=>{
 if(stream)return stop()
 pause();start.disabled=true;start.textContent='Connecting…'
 let camera
 try{
 camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false})
 video.srcObject=camera;await video.play()
 if(!model){
 const {FilesetResolver,PoseLandmarker}=await import('@mediapipe/tasks-vision')
 model=await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/wasm'),{baseOptions:{modelAssetPath:'/pose.task'},runningMode:'VIDEO'})
 }
 stream=camera;announceTurn();baseline=null;course(0);reps=0;startTime=Date.now();phase=-1;select(0);$('article').classList.add('live');$('#badge').hidden=false;$('#badge').textContent='Live · 0 turns';start.textContent='Stop camera'
 camera.getVideoTracks()[0].onended=()=>{if(stream===camera)stop()}
 }catch(e){camera?.getTracks().forEach(track=>track.stop());start.textContent='Start camera';show('Camera unavailable','<p>Check camera permissions and use localhost or HTTPS. Close any other app using your camera, then try again.</p><p></p>');$('#content p:last-child').textContent=e.message}
 finally{start.disabled=false}
}
