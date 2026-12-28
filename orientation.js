// These points lie on the actual ellipsoids in the foot and hand groups.
// Both local matrices are current after the 3D render.
function extremity(mesh,x,y,z){
 return mesh.position.clone().set(x,y,z).applyMatrix4(mesh.matrix).applyMatrix4(mesh.parent.matrix)
}

// Both views use the same local joints and scale. Only the projection
// changes, so neither the wave nor the camera affects the diagrams.
function diagram(svg,top,deckPoint,fins=[]){
 const limb=(kind)=>`<g class="${kind}">
   <path data-foot stroke="currentColor" stroke-width="6"/>
   <path data-shin stroke="currentColor" stroke-width="5.5"/>
   <path data-thigh stroke="currentColor" stroke-width="8"/>
   <circle data-knee r="3.5" fill="currentColor" stroke="#f4fbfb" stroke-width="1.25"/>
 </g>`
 const arm=side=>`<g data-arm-side="${side}" stroke="currentColor" stroke-width="4.5">
   <title></title>
   <path data-outline stroke="#f4fbfb" stroke-width="6.5"/>
   <path data-arm/><circle data-elbow r="2.6" fill="#f4fbfb" stroke-width="1.5"/>
   <path data-hand stroke-width="5.5"/>
 </g>`
 // Paint fin 3 first and fin 1 last so fin 1 covers fin 3 in the side view.
 svg.innerHTML=`
  ${!top?fins.map((_,i)=>i).reverse().map(i=>`<path data-fin data-fin-index="${i}" fill="#39787b" stroke="#f4fbfb" stroke-width="1.4"/>`).join(''):''}
  <path id="${top?'deck':'sideDeck'}" fill="#f3fbf9" stroke="#39787b" stroke-width="1.8"/>
  <path id="${top?'stringer':'sideStringer'}" stroke="#538c89" stroke-width="1.2"/>
  <path data-pad fill="#88a8ac"/>
  <path data-body fill="#163642" stroke="#163642" stroke-width="6"/>
  ${limb('rear')}${limb('lead')}
  <path data-hips stroke="#173644" stroke-width="6"/>
  <path data-hips stroke="#ffb628" stroke-width="3.5"/>
  ${arm('rear')}${arm('lead')}
  <path data-shoulders stroke="#173644" stroke-width="7"/>
  <path data-shoulders stroke="#68d5bb" stroke-width="4"/>
  <g data-gaze id="${top?'gaze':'sideGaze'}">
   <circle r="7" fill="#123046" stroke="white" stroke-width="1.6"/>
   <path d="M8 0H25 M20 -4L25 0 20 4" stroke="#123046" stroke-width="5"/>
   <path d="M8 0H25 M20 -4L25 0 20 4" stroke="white" stroke-width="2"/>
  </g>`
 const parts=name=>[...svg.querySelectorAll('[data-'+name+']')]
 const [deck,stringer]=svg.querySelectorAll('path[id]')
 const [pad]=parts('pad'),[torso]=parts('body'),[gaze]=parts('gaze')
 const finPaths=fins.map((_,i)=>svg.querySelector('[data-fin-index="'+i+'"]'))
 const shoulders=parts('shoulders'),hips=parts('hips')
 const feet=parts('foot'),shins=parts('shin'),thighs=parts('thigh'),knees=parts('knee')
 const arms=parts('arm'),outlines=parts('outline'),elbows=parts('elbow'),hands=parts('hand')
 const armGroups=parts('arm-side')
 let direction,stance,nearArm
 const project=v=>[100+direction*76*v.x,top?94+direction*76*v.z:136-76*v.y]
 // A slight lateral skew keeps the canted side fins visible in this
 // otherwise straight-on side projection.
 const projectFin=v=>[100+direction*76*(v.x+.35*v.z),136-76*v.y]
 const path=(node,points,close=false,projectPoint=project)=>node.setAttribute('d','M'+points.map(projectPoint).join(' L')+(close?' Z':''))
 function dot(node,v){
  const [x,y]=project(v)
  node.setAttribute('cx',x)
  node.setAttribute('cy',y)
 }
 function drawDeck(){
  const edge=(a,b,j)=>Array.from({length:b-a+1},(_,k)=>deckPoint(a+k,j))
  const upper=edge(0,60,top?0:6),lower=edge(0,60,top?12:18)
  path(deck,upper.concat(lower.reverse()),true)
  path(stringer,top?[deckPoint(0,6),deckPoint(60,6)]:edge(0,60,0))
  const grip=edge(9,21,top?3:6),opposite=edge(9,21,top?9:6)
  if(!top)for(const p of grip)p.y+=.023
  path(pad,grip.concat(opposite.reverse()),true)
  if(!top)fins.forEach((points,i)=>path(finPaths[i],points,true,projectFin))
 }
 return ({nose:dir,face},head,sides)=>{
  if(direction!==dir){
   direction=dir
   drawDeck()
  }
  // Regular leads with the left arm, goofy with the right. Wave direction
  // and depth change the projection and stacking, never the arm's identity.
  if(stance!==face){
   stance=face
   for(const [i,group] of armGroups.entries()){
    const left=sides[i].side===face
    group.setAttribute('color',left?'#1554b8':'#c1410a')
    group.querySelector('title').textContent=left?'Left arm':'Right arm'
   }
  }
  const upper=sides.map(s=>s.shoulder.position)
  const lower=sides.map(s=>s.thigh.position)
  if(!top){
   // The side view looks along the deck's Z axis. Move the entire arm,
   // including its elbow and hand, when the shoulders turn past each other.
   const near=dir*(upper[1].z-upper[0].z)>0?1:0
   if(near!==nearArm){
    const front=armGroups[near],back=armGroups[1-near]
    svg.prepend(back)
    svg.append(front)
    nearArm=near
   }
  }
  path(torso,[...upper,lower[1],lower[0]],true)
  for(const node of shoulders)path(node,upper)
  for(const node of hips)path(node,lower)
  for(const [i,s] of sides.entries()){
   const {foot,knee,shoulder,elbow,hand}=s
   path(feet[i],[extremity(s.heel,0,0,-1),extremity(s.toes,0,0,1)])
   path(shins[i],[foot.position,knee.position])
   path(thighs[i],[knee.position,lower[i]])
   dot(knees[i],knee.position)
   const tip=extremity(s.finger,0,1,0).lerp(hand.position,.40)
   path(outlines[i],[shoulder.position,elbow.position,hand.position,tip])
   path(arms[i],[shoulder.position,elbow.position,hand.position])
   dot(elbows[i],elbow.position)
   path(hands[i],[hand.position,tip])
  }
  const [x,y]=project(head.position)
  const look=head.position.clone().set(0,0,1).applyQuaternion(head.quaternion)
  const angle=Math.atan2(top?dir*look.z:-look.y,dir*look.x)*180/Math.PI
  gaze.setAttribute('transform','translate('+x+' '+y+') rotate('+angle+')')
 }
}

export function createDiagrams(deckPoint,fins=[]){
 const overhead=diagram(document.querySelector('#rotation svg'),true,deckPoint)
 const side=diagram(document.querySelector('#sideView svg'),false,deckPoint,fins)
 return (pose,head,sides)=>{
  overhead(pose,head,sides)
  side(pose,head,sides)
 }
}
