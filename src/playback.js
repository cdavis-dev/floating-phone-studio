// A normalized integral of a smoothly interpolated speed curve: exact full turns, independent of frame rate.
function spinLength(){return THREE.MathUtils.clamp(+$('spinDuration').value||8,2,60);}
function totalDuration(){return mode==='keyframes'?keyLength:mode==='spin'?spinLength():duration;}
function rampValues(){let a=+$('rampStart').value,b=+$('rampMid').value,c=+$('rampEnd').value,p=+$('rampPosition').value/100;if(a+b+c===0)a=b=c=1;return [a,b,c,p];}
function spinProgress(u){const [a,b,c,p]=rampValues();u=THREE.MathUtils.clamp(u,0,1);const F=(x,v,w)=>v*x+(w-v)*(x*x*x-.5*x*x*x*x);const area=p*(a+b)/2+(1-p)*(b+c)/2;return (u<=p?p*F(u/p,a,b):p*(a+b)/2+(1-p)*F((u-p)/(1-p),b,c))/area;}
function drawRamp(){const [a,b,c,p]=rampValues();let path='';for(let i=0;i<=100;i++){const u=i/100,j=u<=p?u/p:(u-p)/(1-p),e=j*j*(3-2*j),v=u<=p?a+(b-a)*e:b+(c-b)*e;path+=(i?'L':'M')+(u*300).toFixed(2)+' '+(64-v/4*56).toFixed(2)+' ';}$('rampCurve').setAttribute('d',path);for(const id of ['rampStart','rampMid','rampEnd'])$(id+'Value').textContent=(+$(id).value).toFixed(1)+'×';$('rampPositionValue').textContent=$('rampPosition').value+'%';}
for(const id of ['rampStart','rampMid','rampEnd','rampPosition'])$(id).oninput=drawRamp;
function preset(a,b,c){$('rampStart').value=a;$('rampMid').value=b;$('rampEnd').value=c;$('rampPosition').value=50;drawRamp();}
$('rampPreset').onclick=()=>preset(.3,2.5,.3);$('linearPreset').onclick=()=>preset(1,1,1);drawRamp();
$('spinDuration').onchange=()=>{$('spinDuration').value=spinLength();if(mode==='spin')elapsed=Math.min(elapsed,spinLength());};$('spinTurns').onchange=()=>{$('spinTurns').value=Math.round(THREE.MathUtils.clamp(+$('spinTurns').value||1,1,5));};
$('startSpin').onclick=()=>{if(mode==='keyframes')commitDraft();mode='spin';$('shot').value=mode;elapsed=0;angle=tilt=zoom=0;$('zoom').value=0;setPlaying(true);};
let playing=true,elapsed=0,last=performance.now(),angle=0,tilt=0,zoom=0,drag=false,lastX=0,lastY=0,mode='match',speed=1;
const keys=[
 // t, camera x, camera y, distance from phone, target y, target x, vertical FOV, phone yaw
 [0,  -.92,1.91,4.48,1.60,-.10,40,-.13],
 [4,  -.26,1.69,3.25,1.60, 0,  39, .035],
 [8,   .91,1.74,3.34,1.61, .02,39,-.04],
 [12,  .20,1.52,2.18,1.26, 0,  37, .015],
 [15, -.22,1.67,3.35,1.60, 0,  39, .02],
 [18, -.92,1.91,4.48,1.60,-.10,40,-.13]
];
const chapters=['01 · Establishing reveal','02 · Hero push-in','03 · Lateral orbit','04 · Screen close-up','05 · Pull back'];
const labels=['01 / ESTABLISHING','02 / HERO','03 / ORBIT','04 / DETAIL','05 / RETURN'];
// Continuous piecewise cubic Hermite with shape-preserving slopes. Time is in seconds.
// Interior tangents are shared by neighboring continuous segments; endpoints start/end at rest.
function tangentAt(list,i,time,value){
 if(i===0||i===list.length-1)return 0;
 const a=list[i-1],b=list[i],c=list[i+1],h0=time(b)-time(a),h1=time(c)-time(b);
 if(h0<=0||h1<=0)return 0;
 const d0=(value(b)-value(a))/h0,d1=(value(c)-value(b))/h1;
 if(d0===0||d1===0||Math.sign(d0)!==Math.sign(d1))return 0;
 const w0=2*h1+h0,w1=h1+2*h0;
 return (w0+w1)/(w0/d0+w1/d1);
}
function continuousValue(list,i,u,time,value){
 const a=list[i],b=list[i+1],h=time(b)-time(a),v0=value(a),v1=value(b);
 const m0=tangentAt(list,i,time,value),m1=tangentAt(list,i+1,time,value);
 const u2=u*u,u3=u2*u;
 return (2*u3-3*u2+1)*v0+(u3-2*u2+u)*h*m0+(-2*u3+3*u2)*v1+(u3-u2)*h*m1;
}
function bezierProgress(u,x1,y1,x2,y2){
 if(u<=0)return 0;if(u>=1)return 1;
 const cubic=(t,a,b)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t;
 let lo=0,hi=1;for(let n=0;n<28;n++){const m=(lo+hi)/2;if(cubic(m,x1,x2)<u)lo=m;else hi=m;}
 return cubic((lo+hi)/2,y1,y2);
}
// Built-in cinematic mode uses the same continuous spline as the editable timeline.
function sample(t){let i=0;while(i<keys.length-2&&t>=keys[i+1][0])i++;const a=keys[i],b=keys[i+1],u=THREE.MathUtils.clamp((t-a[0])/(b[0]-a[0]),0,1);return {i,values:a.slice(1).map((_,j)=>continuousValue(keys,i,u,k=>k[0],k=>k[j+1]))};}
function resize(){if(exportBusy)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();updateBackground();}new ResizeObserver(resize).observe(canvas);resize();
function setPlaying(v){if(v&&(pendingScreenUpload||pendingBgUpload||exportBusy||projectBusy))v=false;playing=v;$('play').textContent=v?'Pause':'Play';}
function seek(v,forceCinema=false){if(mode==='keyframes'&&!forceCinema){goKey(v);return;}if(mode==='keyframes')commitDraft();if(forceCinema||!['spin','keyframes'].includes(mode))mode='cinema';clearDraft();elapsed=THREE.MathUtils.clamp(v,0,totalDuration());$('shot').value=mode;angle=0;tilt=0;zoom=0;$('zoom').value=0;setPlaying(false);if(mode==='keyframes')syncKeyEditor(elapsed);}
function resetMatch(){ $('brightness').value=1;$('brightness').oninput({target:{value:1}});$('sampling').value='balanced';applySampling();$('scene-row').classList.remove('compare');$('compare').setAttribute('aria-pressed','false');if(mode==='inspect'){mode='match';$('shot').value=mode;} }
function resetImage(){++uploadToken;screenGeneration++;pendingScreen(null);commitDraft();for(const k of customKeys)k._tracks=(k._tracks||trackNames).filter(t=>t!=='Img');customKeys=customKeys.filter(k=>k._tracks.length);upsertKey({...basePose,t:0},['Img']);clearDraft();$('screenFile').value='';const p=sampleKey(mode==='keyframes'?elapsed:0);syncScreenUI(p);renderScreen(p);refreshKeys();keyMessage('Screen image track reset; other tracks preserved.');}
function resetBackground(){++bgUploadToken;bgGeneration++;pendingBg(null);commitDraft();for(const k of customKeys)k._tracks=(k._tracks||trackNames).filter(t=>t!=='Bg'&&t!=='BgImg'&&t!=='Fx');customKeys=customKeys.filter(k=>k._tracks.length);upsertKey({...basePose,t:0},['Bg','BgImg','Fx']);clearDraft();$('bgFile').value='';const p=mode==='keyframes'?sampleKey(elapsed):{...basePose,t:0};syncBackgroundUI(p);syncBgMediaUI(p);syncFxUI(p);renderBackdrop(p);refreshKeys();keyMessage('Background section reset. Background images and overlay keys cleared too.');}
function resetLighting(){ $('theme').value='ivory';$('theme').onchange({target:$('theme')});$('pedestal').checked=false;$('pedestal').onchange({target:$('pedestal')});$('daylight').value=1;$('daylight').oninput({target:{value:1}});$('glass').value=.015;$('glass').oninput({target:{value:.015}}); }
function resetSpin(){ $('spinDuration').value=8;$('spinTurns').value=1;$('spinDirection').value=1;preset(.3,2.5,.3);if(mode==='spin'){elapsed=0;angle=tilt=zoom=0;$('zoom').value=0;setPlaying(false);} }
function resetPlayback(){if(mode==='keyframes')commitDraft();elapsed=0;angle=tilt=zoom=0;clearDraft();mode='match';speed=1;$('speed').value=1;$('shot').value=mode;$('zoom').value=0;$('ratio').value='classic';$('ratio').onchange({target:$('ratio')});$('viewport').classList.remove('reference');$('refbutton').textContent='Show reference image';setPlaying(true);}
function reset(){resetMatch();resetImage();resetBackground();resetLighting();resetSpin();resetKeyframes();resetPlayback();goKey(0);}
canvas.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(!drag)return;if(mode==='keyframes'){const pose={...(draftPose||sampleKey(elapsed))};pose.ry+=(e.clientX-lastX)*.5;pose.rx=THREE.MathUtils.clamp(pose.rx+(e.clientY-lastY)*.46,-720,720);lastX=e.clientX;lastY=e.clientY;setDraft(pose);return;}angle+=(e.clientX-lastX)*.009;tilt=Math.max(-.7,Math.min(.7,tilt+(e.clientY-lastY)*.008));lastX=e.clientX;lastY=e.clientY;});canvas.addEventListener('pointerup',()=>drag=false);canvas.addEventListener('pointercancel',()=>drag=false);canvas.addEventListener('wheel',e=>{e.preventDefault();if(mode==='keyframes'){const pose=draftPose||sampleKey(elapsed);const unit=e.deltaMode===1?16:e.deltaMode===2?400:1;const z=pose.cz+e.deltaY*unit*.002;editKeyField('cz',z);return;}zoom=Math.max(-1,Math.min(1,zoom-e.deltaY*.002));syncZoomControl();},{passive:false});
$('play').onclick=()=>{if(pendingScreenUpload||pendingBgUpload)return;if(mode==='keyframes'){if(!playing){commitDraft();for(const k of trackKeys('Img'))prewarmScreen(k);for(const k of trackKeys('BgImg'))prewarmBgMedia(k);if(elapsed>=keyLength)elapsed=0;syncKeyEditor(elapsed);}else{setPlaying(false);syncKeyEditor(elapsed);return;}}setPlaying(!playing);};$('reset').onclick=reset;$('zoom').oninput=e=>{if(mode==='keyframes'){editKeyField('cz',+e.target.value);return;}zoom=+e.target.value;syncZoomControl();};function inspect(){if(mode==='keyframes')commitDraft();mode='inspect';$('shot').value=mode;angle=0;tilt=0;zoom=0;$('zoom').value=0;setPlaying(false);$('inspect').setAttribute('aria-pressed','true');}
$('inspect').onclick=()=>{if(mode==='inspect'){mode='match';$('shot').value=mode;$('inspect').setAttribute('aria-pressed','false');}else inspect();};
$('compare').onclick=()=>{const active=$('scene-row').classList.toggle('compare');$('compare').setAttribute('aria-pressed',String(active));if(active)inspect();};
$('shot').onchange=e=>{if(mode==='keyframes')commitDraft();mode=e.target.value;clearDraft();angle=0;tilt=0;zoom=0;$('zoom').value=0;if(mode==='inspect')inspect();else{ $('inspect').setAttribute('aria-pressed','false');if(mode==='rear')setPlaying(false);if(mode==='spin'){elapsed=0;$('spin-config').open=true;setPlaying(true);}else if(mode==='keyframes'){elapsed=0;$('kf-config').open=true;setPlaying(false);syncKeyEditor(0);}else elapsed=elapsed%duration;}};$('ratio').onchange=e=>{$('viewport').dataset.ratio=e.target.value;};$('speed').onchange=e=>speed=+e.target.value;$('scrub').oninput=e=>seek(+e.target.value);document.querySelectorAll('[data-seek]').forEach(b=>b.onclick=()=>seek(+b.dataset.seek,true));

