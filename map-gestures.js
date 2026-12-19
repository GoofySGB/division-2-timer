// Add two-finger zoom without changing the maps' existing tap and drag actions.
function bindMapPinch(map,readCamera,writeCamera,cancelDrag){
 const pointers=new Map();let pinch=null,blocking=false,suppressClickUntil=0;
 const pair=()=>{const [a,b]=[...pointers.values()];return{distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
 const localPoint=(x,y)=>{const p=map.createSVGPoint();p.x=x;p.y=y;const matrix=map.getScreenCTM();return matrix?p.matrixTransform(matrix.inverse()):null};
 map.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>=2){e.preventDefault();e.stopImmediatePropagation();cancelDrag();blocking=true;const p=pair(),anchor=localPoint(p.x,p.y);pinch=anchor?{...p,camera:{...readCamera()},anchor}:null;try{map.setPointerCapture(e.pointerId)}catch{}}
 },true);
 map.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(!blocking)return;e.preventDefault();e.stopImmediatePropagation();
  if(!pinch||pointers.size<2)return;
  const p=pair(),rect=map.getBoundingClientRect(),original=pinch.camera;
  // SVG maps keep a fixed viewBox aspect ratio; account for letterboxing too.
  const width=Math.max(60,Math.min(1600,original.w*pinch.distance/p.distance)),height=width*665/1080;
  const scale=Math.min(rect.width/width,rect.height/height),left=rect.left+(rect.width-width*scale)/2,top=rect.top+(rect.height-height*scale)/2;
  if(!scale)return;
  writeCamera({x:pinch.anchor.x-(p.x-left)/scale,y:pinch.anchor.y-(p.y-top)/scale,w:width,h:height});
 },true);
 function end(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(blocking){e.preventDefault();e.stopImmediatePropagation();cancelDrag();suppressClickUntil=Date.now()+500;pinch=null;if(!pointers.size)blocking=false}}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])map.addEventListener(event,end,true);
 map.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
}
