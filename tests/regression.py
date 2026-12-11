from pathlib import Path
import re,io
from PIL import Image
from playwright.sync_api import sync_playwright
s=(Path(__file__).resolve().parents[1]/'index.html').read_text(encoding='utf-8');js=re.findall(r'<script(?: type="module")?>(.*?)</script>',s,re.S)[-1]
html=re.sub(r'<script(?: type="module")?>.*?</script>','',s,flags=re.S)
helpers=js[js.index('// Continuous piecewise'):js.index('function resize()')]
engine=js[js.index('// Test 18: independent'):js.index('let shown=-1')]+js[js.index('// Version 1.0 project persistence'):js.index('for(const type of [')]
bg=js[js.index('const bgMediaDefault='):js.index('// A normalized integral')]
img=js[js.index('// Screen assets'):js.index('const bgMediaDefault=')]
reset=js[js.index('function resetImage(){'):js.index('function resetLighting()')]
pre='''const $=id=>document.getElementById(id);const THREE={MathUtils:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),degToRad:v=>v*Math.PI/180,radToDeg:v=>v*180/Math.PI},CanvasTexture:class{constructor(canvas){this.canvas=canvas}},Color:class{constructor(v){this.v=v}}};let projectBusy=false,exportBusy=false,exportCancelled=false,exportSize=null;let mode='match',elapsed=0,angle=0,tilt=0,zoom=0,playing=false;const camera={aspect:.8},W=.85,H=1.8,D=.08,duration=18,keys=[[0,0,1,4,1,0,39,0],[4,0,1,3,1,0,39,1],[18,0,1,4,1,0,39,0]];const studio={},studioMat={},scene={},canvas=$('stage'),themes={ivory:{back:0xe5e3df},blue:{back:0x9cbaca},graphite:{back:0x30343d}};function videoEstimate(){}function setTheme(){}function drawRamp(){}function resize(){}function setPlaying(v){playing=v}function spinLength(){return 8}function spinProgress(u){return u}function resetMatch(){}function resetLighting(){}function resetSpin(){}function resetPlayback(){}let uploads=[];const renderer={capabilities:{getMaxAnisotropy:()=>1},initTexture(m){uploads.push(m);}};const ref=document.createElement('canvas');ref.width=466;ref.height=1010;ref.getContext('2d').fillStyle='#ff0000';ref.getContext('2d').fillRect(0,0,466,1010);const texture={image:ref};window.SCREEN_DATA=ref.toDataURL();const screenMat={map:texture};function applySampling(m=screenMat.map){renderer.initTexture(m);}'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox']);page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.set_content(html)
 page.evaluate('()=>{'+pre+helpers+img+bg+reset+engine+'''window.T={makeProject,loadProject,validateProject,exportDimensions,FrameZip,ffmpegCommand,sampleKey,goKey,trackKeys,commitDraft,renderScreen,renderBackdrop,pixelBg(x=.002,y=.002){return Array.from(bgCanvas.getContext("2d").getImageData(Math.floor(x*(bgCanvas.width-1)),Math.floor(y*(bgCanvas.height-1)),1,1).data)},applied(){return {uploaded:uploads.at(-1)===screenMat.map, label:$("activeScreenStatus").textContent, count:uploads.length}},pixel(){return Array.from(mixCanvas.getContext('2d').getImageData(466,1010,1,1).data)}};}''')
 def seek(t):page.evaluate('(t)=>T.goKey(t)',t)
 def select(id,v):page.locator('#'+id).select_option(v)
 def setval(id,v):page.evaluate('([id,v])=>{const el=document.getElementById(id);el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));}',[id,str(v)])
 def track(k):return page.evaluate('(k)=>T.trackKeys(k)',k)
 def sample(t):return page.evaluate('(t)=>T.sampleKey(t)',t)
 def upload(name,color):
  buf=io.BytesIO();Image.new('RGB',(466,1010),color).save(buf,format='PNG');page.locator('#screenFile').set_input_files({'name':name,'mimeType':'image/png','buffer':buf.getvalue()});page.wait_for_function('(n)=>[...document.querySelector("#screenAsset").options].some(o=>o.textContent===n)',arg=name)
 seek(8);setval('kf_ry',720);page.locator('#kfSave').click(); baseline=[sample(t/4)['ry'] for t in range(33)]
 seek(3);upload('blue.png','blue');page.locator('#saveScreenKey').click();assert sample(2.99)['screenState'][0]['id']=='ref';assert sample(3)['screenState'][0]['id']=='asset1'
 page.evaluate('()=>T.renderScreen(T.sampleKey(2.99))');assert 'Preferred reference' in page.evaluate('()=>T.applied().label');page.evaluate('()=>T.renderScreen(T.sampleKey(3))');assert page.evaluate('()=>T.applied().uploaded') and '3.00s · blue.png' in page.evaluate('()=>T.applied().label');page.evaluate('()=>T.renderScreen(T.sampleKey(2.99))');assert 'Preferred reference' in page.evaluate('()=>T.applied().label');
 seek(6);upload('green.png','lime');select('screenTransition','fade');page.locator('#screenFade').fill('2');page.locator('#screenFade').dispatch_event('change');page.locator('#saveScreenKey').click()
 assert sample(3.99)['screenState'][0]['id']=='asset1';a=sample(5)['screenState'];assert len(a)==2 and all(abs(x['weight']-.5)<1e-6 for x in a),a
 seek(5);pix=page.evaluate('()=>T.pixel()');assert pix[0]==0 and abs(pix[1]-128)<=1 and abs(pix[2]-128)<=3,pix
 assert [k['t'] for k in track('Img')]==[0,3,6] and [k['t'] for k in track('Rot')]==[0,8] and baseline==[sample(t/4)['ry'] for t in range(33)]
 seek(7);select('screenAsset','ref');seek(8);assert sample(7)['screenState'][0]['id']=='ref';assert len(track('Img'))==4
 select('kfSource','spin');page.locator('#kfLoadSource').click();assert len(track('Img'))==4 and len(track('Rot'))==2
 page.locator('#resetImage').click();assert len(track('Img'))==1 and len(track('Rot'))==2 and sample(5)['screenState'][0]['id']=='ref'
 # Test independent background tracks, including built-in to image and back.
 seek(0);select('bgMode','solid');setval('bgA','#ff0000');page.locator('#saveBgKey').click()
 def uploadbg(name,color):
  buf=io.BytesIO();Image.new('RGB',(64,64),color).save(buf,format='PNG');page.locator('#bgFile').set_input_files({'name':name,'mimeType':'image/png','buffer':buf.getvalue()});page.wait_for_function('(n)=>[...document.querySelector("#bgAsset").options].some(o=>o.textContent===n)',arg=name)
 seek(2);uploadbg('blue.png','blue');select('bgMediaTransition','fade');page.locator('#bgMediaFade').fill('2');page.locator('#bgMediaFade').dispatch_event('change')
 seek(1);px=page.evaluate('()=>T.pixelBg()');assert abs(px[0]-127)<=2 and abs(px[2]-128)<=2,px
 seek(2);assert page.evaluate('()=>T.pixelBg()')[:3]==[0,0,255]
 seek(4);select('bgAsset','none');select('bgMediaTransition','linear');page.locator('#bgMediaFade').fill('2');page.locator('#bgMediaFade').dispatch_event('change')
 seek(3);px=page.evaluate('()=>T.pixelBg()');assert abs(px[0]-127)<=2 and abs(px[2]-128)<=2,px
 seek(4);assert page.evaluate('()=>T.pixelBg()')[:3]==[255,0,0]
 assert [k['t'] for k in track('BgImg')]==[0,2,4]
 page.locator('#resetBackground').click();assert len(track('BgImg'))==1 and len(track('Rot'))==2
 assert not errors,errors
 print('PASS startup, existing screen tests, background upload, two-way crossfade pixel test, independent reset')
 # Overlay-specific: white backdrop, keyframed gradient and vignette; preserve motion and media keys.
 seek(0);uploadbg('white.png','white');setval('fxLinAngle',90);page.locator('#saveFxKey').click()
 seek(4);setval('fxLinStart',100);setval('fxLinEnd',0);page.locator('#saveFxKey').click()
 assert [k['t'] for k in track('Fx')]==[0,4]
 assert sample(2)['fxLinStart']==50 and sample(2)['fxLinEnd']==0
 seek(2); left=page.evaluate('()=>T.pixelBg(.01,.5)');right=page.evaluate('()=>T.pixelBg(.99,.5)');assert 125<=left[0]<=132 and right[0]>=250,(left,right)
 seek(4);left=page.evaluate('()=>T.pixelBg(.01,.5)');right=page.evaluate('()=>T.pixelBg(.99,.5)');assert left[0]<=5 and right[0]>=250,(left,right)
 seek(6);setval('fxLinStart',0);setval('fxVigOpacity',100);setval('fxVigSize',35);page.locator('#saveFxKey').click()
 seek(6);center=page.evaluate('()=>T.pixelBg(.5,.5)');edge=page.evaluate('()=>T.pixelBg(.002,.002)');assert center[:3]==[255,255,255] and edge[0]<=5,(center,edge)
 seek(5);assert sample(5)['fxVigOpacity']==50 and sample(5)['fxLinStart']==50
 # Crossfade to red image while effects still on.
 seek(8);uploadbg('red.png','red');select('bgMediaTransition','fade');page.locator('#bgMediaFade').fill('2');page.locator('#bgMediaFade').dispatch_event('change')
 seek(7);center=page.evaluate('()=>T.pixelBg(.5,.5)');assert center[0]==255 and 126<=center[1]<=129 and 126<=center[2]<=129,center
 assert [k['t'] for k in track('Rot')]==[0,8] and [k['t'] for k in track('BgImg')]==[0,8]
 # Custom Bezier control and preset load preservation.
 seek(4);select('kf_easeFx','bezier');page.locator('#saveFxKey').click();assert sample(4)['easeFx']=='bezier'
 select('kfSource','spin');page.locator('#kfLoadSource').click();assert [k['t'] for k in track('Fx')]==[0,4,6]
 page.locator('#resetFx').click();assert len(track('Fx'))==1 and len(track('BgImg'))==2 and len(track('Rot'))==2
 assert sample(6)['fxVigOpacity']==0 and sample(4)['fxLinStart']==0
 assert not errors,errors
 print('PASS overlay track, midpoint interpolation, gradient pixels, vignette pixels, crossfade with effects, custom easing, preset preservation, independent reset')
 # Project round-trip, including screen assets, bg assets, overlays, keyframe tangents and scene settings.
 seek(3);upload('second.png','yellow');seek(6);setval('fxVigOpacity',70);page.locator('#saveFxKey').click();select('ratio','portrait');setval('brightness',1.1);select('theme','graphite');seek(5)
 saved=page.evaluate('()=>T.makeProject()');assert len(saved['assets'])>=3;assert saved['settings']['ratio']=='portrait';assert saved['playhead']==5
 before=[sample(t/4) for t in range(33)]
 # New browser page with no uploaded assets or timeline state.
 second=b.new_page();second.on('pageerror',lambda e:errors.append(str(e)));second.set_content(html)
 second.evaluate('()=>{'+pre+helpers+img+bg+reset+engine+'''window.T={makeProject,loadProject,validateProject,sampleKey,trackKeys,exportDimensions,FrameZip,ffmpegCommand};}''')
 second.evaluate('(p)=>T.loadProject(p)',saved)
 after=second.evaluate('()=>Array.from({length:33},(_,i)=>T.sampleKey(i/4))');assert before==after
 assert second.locator('#theme').input_value()=='graphite' and second.locator('#ratio').input_value()=='portrait' and second.locator('#brightness').input_value()=='1.1'
 assert second.locator('#screenAsset option').count()>=2 and second.locator('#bgAsset option').count()>=3
 assert second.evaluate('()=>T.exportDimensions(1080)')==[1080,1920]
 assert second.evaluate('''(p)=>{p.timeline[0].t=1;try{T.validateProject(p);return false}catch(e){return true}}''',saved)
 # Actual ZIP writer bytes and PNG encoding via browser canvas.
 data=second.evaluate("""async()=>{const z=new T.FrameZip();const c=document.createElement('canvas');c.width=64;c.height=64;const g=c.getContext('2d');for(let i=0;i<3;i++){g.fillStyle=['red','green','blue'][i];g.fillRect(0,0,64,64);await z.add('frame_'+String(i).padStart(6,'0')+'.png',await new Promise(r=>c.toBlob(r)));}return Array.from(new Uint8Array(await z.finish().arrayBuffer()));}""")
 zip_bytes=bytes(data)
 import zipfile
 with zipfile.ZipFile(io.BytesIO(zip_bytes)) as z: assert z.testzip() is None and len(z.namelist())==3
 assert not errors,errors
 print('PASS project restoration in fresh session, all sampled values identical, settings/assets restored, invalid project rejected, portrait dimensions, PNG ZIP integrity')
 b.close()
