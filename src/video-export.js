// Local WebCodecs encoding, with self-contained MP4 and WebM container writers.
const vBytes=(...a)=>Uint8Array.from(a),vText=s=>new TextEncoder().encode(s);
function vU(n,len=4){const a=new Uint8Array(len);for(let i=len-1;i>=0;i--){a[i]=n%256;n=Math.floor(n/256);}return a;}
function vJoin(...parts){const n=parts.reduce((s,p)=>s+p.length,0),a=new Uint8Array(n);let o=0;for(const p of parts){a.set(p,o);o+=p.length;}return a;}
const vZero=n=>new Uint8Array(n),vBox=(name,...p)=>vJoin(vU(8+p.reduce((s,a)=>s+a.length,0)),vText(name),...p),vFull=(name,flags,...p)=>vBox(name,vU(flags),...p);
const vMatrix=vJoin(vU(65536),vZero(12),vU(65536),vZero(12),vU(1073741824));
function muxMP4(samples,description,w,h,fps){
 if(!description?.length)throw Error('H.264 encoder did not supply AVC configuration. Try WebM.');
 const n=samples.length, timescale=90000,delta=timescale/fps,duration=n*delta;
 const ftyp=vBox('ftyp',vText('isom'),vU(512),vText('isomiso2avc1mp41'));
 const mvhd=vFull('mvhd',0,vZero(8),vU(timescale),vU(duration),vU(65536),vU(256,2),vZero(10),vMatrix,vZero(24),vU(2));
 const tkhd=vFull('tkhd',7,vZero(8),vU(1),vZero(4),vU(duration),vZero(16),vMatrix,vU(w*65536),vU(h*65536));
 const mdhd=vFull('mdhd',0,vZero(8),vU(timescale),vU(duration),vU(0x55c4,2),vZero(2));
 const hdlr=vFull('hdlr',0,vZero(4),vText('vide'),vZero(12),vText('VideoHandler\0'));
 const avc1=vBox('avc1',vZero(6),vU(1,2),vZero(16),vU(w,2),vU(h,2),vU(0x00480000),vU(0x00480000),vZero(4),vU(1,2),vZero(32),vU(24,2),vU(65535,2),vBox('avcC',description));
 const stsd=vFull('stsd',0,vU(1),avc1),stts=vFull('stts',0,vU(1),vU(n),vU(delta)),stsc=vFull('stsc',0,vU(1),vU(1),vU(n),vU(1)),stsz=vFull('stsz',0,vZero(4),vU(n),...samples.map(s=>vU(s.data.length)));
 const keys=samples.flatMap((s,i)=>s.key?[vU(i+1)]:[]),stss=vFull('stss',0,vU(keys.length),...keys);
 const dinf=vBox('dinf',vFull('dref',0,vU(1),vFull('url ',1))),vmhd=vFull('vmhd',1,vZero(8));
 const makeMoov=offset=>vBox('moov',mvhd,vBox('trak',tkhd,vBox('mdia',mdhd,hdlr,vBox('minf',vmhd,dinf,vBox('stbl',stsd,stts,stsc,stsz,vFull('stco',0,vU(1),vU(offset)),stss)))));
 const moov=makeMoov(ftyp.length+makeMoov(0).length+8),length=samples.reduce((n,s)=>n+s.data.length,0);
 if(length>0xffffffff-8)throw Error('MP4 exceeds container size limit.');
 return new Blob([ftyp,moov,vU(length+8),vText('mdat'),...samples.map(s=>s.data)],{type:'video/mp4'});
}
function ebSize(n){for(let l=1;l<=7;l++)if(n<2**(7*l)-1){const b=vU(n,l);b[0]|=1<<(8-l);return b;}throw Error('WebM element too large.');}
function ebID(id){return vU(id,Math.ceil(id.toString(16).length/2));}
function ebEl(id,...p){return vJoin(ebID(id),ebSize(p.reduce((n,b)=>n+b.length,0)),...p);}
function ebUInt(id,n){let l=1;while(n>=2**(8*l))l++;return ebEl(id,vU(n,l));}
const ebStr=(id,s)=>ebEl(id,vText(s));
function ebFloat(id,n){const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,n);return ebEl(id,b);}
function muxWebM(samples,w,h,fps,codec){
 const header=ebEl(0x1a45dfa3,ebUInt(0x4286,1),ebUInt(0x42f7,1),ebUInt(0x42f2,4),ebUInt(0x42f3,8),ebStr(0x4282,'webm'),ebUInt(0x4287,4),ebUInt(0x4285,2));
 const info=ebEl(0x1549a966,ebUInt(0x2ad7b1,1000000),ebStr(0x4d80,'Phone Studio'),ebStr(0x5741,'Phone Studio'),ebFloat(0x4489,samples.length*1000/fps));
 const tracks=ebEl(0x1654ae6b,ebEl(0xae,ebUInt(0xd7,1),ebUInt(0x73c5,1),ebUInt(0x83,1),ebUInt(0x9c,0),ebStr(0x86,codec==='vp8'?'V_VP8':'V_VP9'),ebUInt(0x23e383,Math.round(1e9/fps)),ebEl(0xe0,ebUInt(0xb0,w),ebUInt(0xba,h))));
 let base=0,blocks=[],clusters=[],offset=info.length+tracks.length,cue=[];
 function finishCluster(){if(!blocks.length)return;const c=ebEl(0x1f43b675,ebUInt(0xe7,base),...blocks);cue.push(ebEl(0xbb,ebUInt(0xb3,base),ebEl(0xb7,ebUInt(0xf7,1),ebUInt(0xf1,offset))));clusters.push(c);offset+=c.length;blocks=[];}
 for(const s of samples){const t=Math.round(s.ts/1000);if(s.key&&blocks.length)finishCluster();if(!blocks.length)base=t;if(t-base>32767)throw Error('WebM keyframe interval too long.');blocks.push(ebEl(0xa3,vBytes(0x81),vU(t-base,2),vBytes(s.key?0x80:0),s.data));}finishCluster();
 const cues=ebEl(0x1c53bb6b,...cue),len=info.length+tracks.length+clusters.reduce((n,b)=>n+b.length,0)+cues.length;
 return new Blob([header,ebID(0x18538067),ebSize(len),info,tracks,...clusters,cues],{type:'video/webm'});
}
function videoBitrate(w,h,fps,quality){return Math.round(Math.max(250000,Math.min(100000000,w*h*fps*({compact:.045,balanced:.09,high:.17,master:.35}[quality]||.09))));}
async function videoConfig(format,w,h,fps,quality){
 if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined')throw Error('WebCodecs is unavailable here. Open the HTML directly in a current Chrome or Edge browser; PNG export remains available.');
 const base={width:w,height:h,framerate:fps,bitrate:videoBitrate(w,h,fps,quality),latencyMode:'realtime'};
 const codecs=format==='mp4'?(w*h*fps<=1920*1080*30?['avc1.420028','avc1.4d0028','avc1.640028','avc1.420034','avc1.4d0034','avc1.640034']:['avc1.420034','avc1.4d0034','avc1.640034']):['vp09.00.51.08','vp8'];
 for(const codec of codecs){const conf={...base,codec,...(format==='mp4'?{avc:{format:'avc'}}:{})};try{const support=await VideoEncoder.isConfigSupported(conf);if(support.supported)return support.config;}catch{}}
 throw Error(format==='mp4'?'H.264 MP4 encoding is not supported at this resolution/FPS on this browser. Select WebM or lower the resolution.':'WebM encoding is not supported at these settings. Try a lower resolution or PNG frames.');
}
async function encodeLocalVideo({format,w,h,fps,n,quality,draw,progress,cancelled}){
 const config=await videoConfig(format,w,h,fps,quality);let samples=[],description=null,failure=null,bytes=0;
 const encoder=new VideoEncoder({output(chunk,metadata){try{const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);if(metadata?.decoderConfig?.description){const next=new Uint8Array(metadata.decoderConfig.description);if(description&&(next.length!==description.length||next.some((v,i)=>v!==description[i])))throw Error('Encoder configuration changed mid-video.');description=next;}samples.push({ts:chunk.timestamp,key:chunk.type==='key',data});bytes+=data.length;if(bytes>512*1024*1024)throw Error('Encoded video exceeded 512 MB. Reduce quality or duration.');}catch(e){failure=e;}},error(e){failure=e;}});
 try{encoder.configure(config);for(let i=0;i<n;i++){if(cancelled())return null;if(failure)throw failure;const source=draw(i/fps);const ts=Math.round(i*1e6/fps),end=Math.round((i+1)*1e6/fps),f=new VideoFrame(source,{timestamp:ts,duration:end-ts,alpha:'discard'});try{encoder.encode(f,{keyFrame:i%(fps*2)===0});}finally{f.close();}while(encoder.encodeQueueSize>5){if(cancelled())return null;if(failure)throw failure;await new Promise(r=>setTimeout(r,8));}progress(i+1);if(i%3===0)await new Promise(r=>setTimeout(r,0));}await encoder.flush();if(cancelled())return null;if(failure)throw failure;if(samples.length!==n||!samples[0]?.key||samples.some((s,i)=>s.ts!==Math.round(i*1e6/fps)))throw Error('Encoder returned missing or reordered frames. Try another format or lower resolution.');return {blob:format==='mp4'?muxMP4(samples,description,w,h,fps):muxWebM(samples,w,h,fps,config.codec),codec:config.codec};}finally{if(encoder.state!=='closed')encoder.close();}
}

let preparedVideoURL=null,preparedPosterURL=null;
function videoStatus(s){setExportProgress(s);}
function videoEstimate(){const [w,h]=exportDimensions(+$('exportResolution').value),fps=+$('exportFps').value,b=videoBitrate(w,h,fps,$('videoQuality').value);$('videoEstimate').textContent=`${w} × ${h} · target ${(b/1e6).toFixed(1)} Mbps · approx. ${(b*keyLength/8e6).toFixed(1)} MB for ${keyLength}s (actual size varies)`;}
function showVideoResult(blob,name,poster){if(preparedVideoURL)URL.revokeObjectURL(preparedVideoURL);if(preparedPosterURL)URL.revokeObjectURL(preparedPosterURL);preparedVideoURL=URL.createObjectURL(blob);preparedPosterURL=URL.createObjectURL(poster);const a=$('videoDownloadLink');a.href=preparedVideoURL;a.download=name;a.textContent='Download '+name;const p=$('posterDownloadLink');p.href=preparedPosterURL;p.download=name.replace(/\.[^.]+$/,'-poster.png');$('videoResult').hidden=false;$('videoResult').style.display='flex';$('videoEmbed').value=`<video autoplay muted loop playsinline preload="metadata" poster="${p.download}" style="width:100%;height:auto;display:block;">\n  <source src="${name}" type="${blob.type}">\n</video>`;}
$('copyVideoEmbed').onclick=async()=>{try{await navigator.clipboard.writeText($('videoEmbed').value);videoStatus('HTML embed copied. Upload the video and poster to your website.');}catch{$('videoEmbed').focus();$('videoEmbed').select();videoStatus('Select and copy the HTML using Ctrl+C.');}};
for(const id of ['exportResolution','exportFps','videoQuality','ratio','kfDuration'])$(id).addEventListener('change',()=>setTimeout(videoEstimate,0));
$('webPreset').onclick=()=>{$('exportResolution').value='720';$('exportFps').value='30';$('videoQuality').value='compact';$('videoFormat').value='webm';videoEstimate();};
$('exportVideo').onclick=async()=>{let started=false,oldTime,oldMode,oldRatio,handle=null;try{checkReady();if(!texture.image||!texture.image.width)throw Error('The reference display has not finished loading.');const format=$('videoFormat').value,quality=$('videoQuality').value,fps=+$('exportFps').value,[w,h]=exportDimensions(+$('exportResolution').value),n=Math.ceil(keyLength*fps-1e-9);if(!Number.isFinite(n)||n<1||n>7200)throw Error('Invalid frame count.');if(Math.max(w,h)>renderer.capabilities.maxTextureSize)throw Error('Resolution exceeds GPU texture limits.');if(typeof VideoEncoder==='undefined')throw Error('Video encoding requires WebCodecs. Open directly in current Chrome or Edge.');const name=safeName($('projectName').value)+'.'+format;projectBusy=true;busyState();if(window.showSaveFilePicker){try{handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:format==='mp4'?'MP4 video':'WebM video',accept:{['video/'+format]:['.'+format]}}]});}catch(e){if(e.name==='AbortError')throw e;videoStatus('Save picker unavailable; a download link will be prepared.');}}
 commitDraft();oldTime=elapsed;oldMode=mode;oldRatio=renderer.getPixelRatio();setPlaying(false);enterKeys();projectBusy=false;exportBusy=true;exportCancelled=false;started=true;busyState();$('exportProgress').value=0;exportSize={w,h};renderer.setPixelRatio(1);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();lastBackdropSignature='';for(const k of trackKeys('Img'))prewarmScreen(k);for(const k of trackKeys('BgImg'))prewarmBgMedia(k);function draw(t){applyKeyframePose(sampleKey(t));renderer.render(scene,camera);return canvas;}draw(0);const poster=await frameBlob();const start=performance.now();videoStatus('Initializing local encoder…');const result=await encodeLocalVideo({format,w,h,fps,n,quality,draw,cancelled:()=>exportCancelled,progress:i=>{const eta=i>5?Math.max(0,(performance.now()-start)/1000*(n-i)/i):0;$('exportProgress').value=i/n;videoStatus(`Encoding ${i} / ${n} · ${w}×${h} · ${fps} fps${eta?' · approx. '+Math.ceil(eta)+'s remaining':''}`);}});if(!result||exportCancelled){videoStatus('Video export cancelled. No completed video written.');return;}showVideoResult(result.blob,name,poster);let saved=false;if(handle){let writer;try{writer=await handle.createWritable();await writer.write(result.blob);await writer.close();saved=true;}catch(e){if(writer)try{await writer.abort();}catch{}videoStatus('File write failed; use the prepared download link. '+e.message);}}$('exportProgress').value=1;videoStatus(`${saved?'Saved '+handle.name:'Video prepared — click Download to save it'} · ${(result.blob.size/1e6).toFixed(2)} MB · ${result.codec} · ${n} frames. Poster and website embed available below.`);
 }catch(e){videoStatus(e.name==='AbortError'?'Export cancelled.':e.message||String(e));}finally{projectBusy=false;if(started){exportBusy=false;exportSize=null;renderer.setPixelRatio(oldRatio);resize();mode=oldMode;$('shot').value=mode;elapsed=oldTime;lastBackdropSignature='';if(mode==='keyframes')goKey(elapsed);last=performance.now();}busyState();}};
videoEstimate();

requestAnimationFrame(frame);
