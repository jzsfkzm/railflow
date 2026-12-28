import {run} from './line.js'
import {ride,cameras,sceneryVersion,currentCourse} from './ride.js'

import '@fontsource-variable/manrope'
import './style.css'
import {createIcons,Settings2,Maximize,Play,Pause,Volume2,VolumeX,TriangleRight,MoveDiagonal,Activity,RotateCcw} from 'lucide'
const $=s=>document.querySelector(s), icons=()=>createIcons({icons:{Settings2,Maximize,Play,Pause,Volume2,VolumeX,TriangleRight,MoveDiagonal,Activity,RotateCcw}})
const bottom=[
['Pick your exit','Look up the wave to the ring.','Switch rails halfway down the face and lean most at the trough.'],
['Get low','Bend both knees. Lower your hips.','Compress as the board reaches the bottom. Keep your chest lifted and both feet planted.'],
['Carve the arc','Stay low. Guide your chest toward the exit.','On the wave, lean onto the toe-side edge to curve back up the face. On land, just soften your ankles and turn your chest. Keep both heels down.'],
['Drive up the face','Rise as the nose points up the wave.','Extend smoothly through both legs. Follow the new line with your eyes and finish with soft knees.']]
const topTurn=[
 ['Spot the descent','Look down the face toward the ring.','Switch rails halfway up the face and lean most at the crest.'],
 ['Engage the rail','Bend your knees as you roll onto the new edge.','Gradually load the new rail as you approach the crest.'],
 ['Redirect the nose','',''],
 ['Follow the drop','Stay soft as the board drops away.','As the nose points down, center your hips between your feet. Let your legs lengthen as the board drops away. Keep your knees soft for the next bottom turn.']]
let down=false,phases=bottom
const canvas=$('#pool')
function preference(key,fallback){
 try{
  const saved=localStorage.getItem('railflow.'+key)
  if(saved!==null)return saved
  const previous=localStorage.getItem('turn.'+key)
  if(previous!==null)savePreference(key,previous)
  return previous??fallback
 }
 catch{return fallback}
}
function savePreference(key,value){
 try{localStorage.setItem('railflow.'+key,String(value))}
 catch{/* Practice still works when browser storage is disabled. */}
}
// Preserve the playback pace selected before the 1× speed was introduced.
const legacySpeed=preference('speed')
const storedRate=Number(preference('playbackRate',legacySpeed===undefined?1:Number(legacySpeed)/2))
let rate=[.25,.5,1].includes(storedRate)?storedRate:1
// Keep the seek bar in lesson units so the same positions select the
// same poses at every speed. A full-speed phase now takes 800 ms.
const tempo=1.25
const lessonRate=()=>4*tempo*rate
let goofy=preference('stance','regular')==='goofy'
let leftWave=preference('wave','right')==='left'
let t=0,playing=!matchMedia("(prefers-reduced-motion: reduce)").matches,phase=-1,voice=false,prev=performance.now()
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
 look:'Look down.',
 'heels-down':'Roll to your heels.','toes-down':'Roll to your toes.',absorb:'Absorb the drop.'
}
const verbText={turn:'Turn',bend:'Bend',carve:'Carve',rise:'Rise',look:'Look',redirect:'Redirect',absorb:'Absorb'}
function instruction(){
 const clips=rate===1
  ? down?['look','bend','redirect','absorb']:['turn','bend','carve','rise']
  : down?['look','compress',frontside()?'heels-down':'toes-down','absorb']
        :[leftWave?'left':'right','compress',frontside()?'toes':'shoulder','rise']
 const clip=clips[phase]
 const folder=rate===.5?'medium/':rate===1?'verb/':''
 const text=rate===1?verbText[clip]:rate===.5?mediumText[clip]:lessonCue(phase)
 return {src:'/coach/'+folder+clip+'.mp3',text}
}
const instructor=new Audio()
function speak(){
 if(!voice)return
 feedback('')
 instructor.pause()
 instructor.src=instruction().src
 instructor.playbackRate=tempo
 instructor.play().catch(error=>{
  if(error.name==='AbortError')return
  voice=false
  controls()
  feedback('Instructor audio unavailable. Tap the speaker to retry.')
 })
}
function select(n){
 if(phase===n)return
 phase=n
 phases[0][1]=lessonCue(0)
 phases[3][1]=lessonCue(3)
 $('#cue').textContent=instruction().text
 $('#steps').innerHTML=phases.map(([title,desc],i)=>`<button class="${i===n?'active':''}" data-index="${i}"><span>${i+1}</span><div>${title}<small>${desc}</small></div></button>`).join('')
 speak()
}
$('#steps').onclick=e=>{let b=e.target.closest('button');if(b){t=b.dataset.index*4000+3000;pause()}}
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
 select(Math.floor(t/4000))
 course(t/16000)
}
function chooseTurn(next){
 if(next===down)return
 down=next
 $('h1').textContent=down?'Top turn':'Bottom turn'
 announceTurn()
 resetLesson()
}
function announceTurn(){
 const title=$('#turnTitle')
 title.getAnimations().forEach(animation=>animation.cancel())
 title.animate([
  {opacity:1,transform:'scale(1)',offset:0},
  {opacity:1,transform:'scale(1)',offset:.35},
  {opacity:0,transform:'scale(1.35)',offset:1}
 ],{duration:(rate===1?600:900)/tempo,easing:'ease-in-out'})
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
 t=0
 resetLesson()
 playing=true
 controls()
 lastDemo=null
 announceTurn()
}
const arc=$('#arc')
const samples=160
let rideLine,linePoints
const distances=[0]
function drawCourse(line){
 rideLine=line
 linePoints=Array.from({length:samples+1},(_,i)=>{
  const {along,across}=rideLine(line.lessonPhase(2*i/samples))
  return [18+132*(along-run*line.lowerEntry)/(2*run),40+across*15]
 })
 arc.setAttribute('d','M'+linePoints.join(' L'))
 for(let i=1;i<=samples;i++){
  const [x,y]=linePoints[i], [a,b]=linePoints[i-1]
  distances[i]=distances[i-1]+Math.hypot(x-a,y-b)
 }
}
function course(progress){
 const edge=$('#surfer path:last-child')
 const line=currentCourse()
 if(rideLine!==line)drawCourse(line)
 const [x,y]=linePoints[down?samples:samples/2]
 $('#course circle').setAttribute('cx',x)
 $('#course circle').setAttribute('cy',y)
 const phase=line.lessonPhase(Number(down)+progress)
 const {load}=line(phase)
 const edgeName=load===0?'Flat':(frontside()===(load>0)?'Toes':'Heels')
 const stance=(frontside()!==down?'Frontside · ':'Backside · ')+edgeName+' · '+(goofy?'Right foot forward':'Left foot forward')
 if($('#foot').textContent!==stance)$('#foot').textContent=stance
 edge.setAttribute('transform',load<0?'scale(1 -1)':'')
 edge.style.opacity=Math.min(1,Math.abs(load)*2)
 const index=(Number(down)+progress)*samples/2
 const i=Math.min(samples-1,Math.floor(index))
 const distance=distances[i]+(distances[i+1]-distances[i])*(index-i)
 const point=arc.getPointAtLength(distance),next=arc.getPointAtLength(distance+.01)
 $('#course').setAttribute('transform',leftWave?'':'translate(170 0) scale(-1 1)')
 $('#trail').setAttribute('stroke-dasharray',distance+' '+(distances[samples]+1))
 $('#surfer').setAttribute('transform','translate('+point.x+' '+point.y+') rotate('+Math.atan2(next.y-point.y,next.x-point.x)*180/Math.PI+')')
 return phase
}
// Keep world travel independent of the two-turn lesson clock.
let completedPairs=0
let view=cameras.indexOf('Deck')
$('#view').onclick=e=>{
 view=(view+1)%cameras.length
 e.currentTarget.textContent=cameras[view]+' ↻'
}
function demo(w,h){
 const phase=course(t/16000)
 select(Math.floor(t/4000));const elapsed=t+(down?16000:0)
 $('#timeline').value=elapsed
 $('#time').textContent='0:'+String(Math.floor(elapsed/(1000*lessonRate()))).padStart(2,'0')
 $('#duration').textContent='0:'+(32/lessonRate()).toFixed(1).padStart(4,'0')
 const pose={nose:leftWave?1:-1,face:goofy?-1:1}
 metrics(ride(w,h,completedPairs*2+phase,pose,cameras[view]))
}
function feedback(msg){$('#feedback').textContent=msg}
let lastDemo
function frame(now){
 const w=canvas.clientWidth,h=canvas.clientHeight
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
 demo(w,h)
 }
 prev=now;requestAnimationFrame(frame)
}
syncPreferences();resetLesson();controls();announceTurn();requestAnimationFrame(frame)
const dialog=$('dialog')
function show(title,html){$('#content').innerHTML='<h2>'+title+'</h2>'+html;dialog.showModal()}
$('#close').onclick=()=>dialog.close()
$('#settings').onclick=()=>show('Practice setup','<p>Regular means left foot forward. Goofy means right foot forward. The board points down the line. Changing stance turns the rider around. The two checkerboard views keep the deck fixed. In both views, blue marks the rider’s left arm and orange marks the right. Mint marks the shoulders, gold marks the hips, and the head arrow shows where she looks. The dark leg leads and the lighter leg trails. Left and right are fixed at takeoff, looking down the wave. From the pool deck, the surfer’s right appears on the left of the screen. The label follows the current turn. Regular on a left or goofy on a right turns frontside at the crest and backside at the trough. The other combinations reverse that pattern.</p><p>Knee bend averages both legs from straight. Torso lean uses vertical and shoulder tilt uses horizontal as references.</p><p>Use the speaker button for spoken cues.</p><p><b>Technique notes</b> A bottom turn compresses through the knees and hips, engages the rail, then extends up the face. A top turn looks down the intended line, releases the rail, redirects, and absorbs the drop.</p><p>References: <a href="https://tutorials.barefootsurftravel.com/articles/proper-bottom-turn/" target="_blank" rel="noreferrer">Bottom turn guide</a> · <a href="https://tutorials.barefootsurftravel.com/articles/top-turns-surf/" target="_blank" rel="noreferrer">Top turn guide</a>.</p>')
