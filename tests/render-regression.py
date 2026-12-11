"""Test actual geometry generator and video muxers with Node + FFmpeg (no GPU)."""
import json, re, subprocess, tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

def run(*args):
    return subprocess.check_output(args,stderr=subprocess.STDOUT)

def hexdata(text):
    return ''.join(line.split(':',1)[1].split('  ',1)[0].replace(' ','') for line in text.strip('\n').splitlines() if ':' in line)

with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp)
    scene=(ROOT/'src/scene.js').read_text()
    geometry=scene[scene.index('function smoothRoundedGeometry'):scene.index('function rounded(')]
    test="""const assert=require('node:assert/strict');
const THREE={BufferGeometry:class{constructor(){this.attributes={}}setAttribute(k,v){this.attributes[k]=v}setIndex(v){this.index=v}computeBoundingSphere(){}},Float32BufferAttribute:class{constructor(v,n){this.array=Float32Array.from(v);this.itemSize=n}}};
"""+geometry+"""
for(const [w,h,d,r] of [[.85,1.812,.081,.08],[.25,.4,.025,.04],[.04,.24,.012,.01]]){
 const g=smoothRoundedGeometry(w,h,d,r),p=g.attributes.position.array,n=g.attributes.normal.array,idx=g.index;
 assert(p.length===n.length&&p.length>10000);for(let i=0;i<p.length;i+=3){assert(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-6);for(let k=0;k<3;k++)assert(Number.isFinite(p[i+k]));}
 for(let k=0;k<3;k++){const values=Array.from(p).filter((_,i)=>i%3===k);assert(Math.abs(Math.max(...values)-[w,h,d][k]/2)<1e-6);assert(Math.abs(Math.min(...values)+[w,h,d][k]/2)<1e-6);}
 for(let i=0;i<idx.length;i+=3){const [a,b,c]=idx.slice(i,i+3).map(x=>x*3);const u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k]);const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(Math.hypot(...cross)>1e-10)assert(cross.reduce((s,x,k)=>s+x*(n[a+k]+n[b+k]+n[c+k]),0)>0);}
}
console.log('PASS geometry bounds, unit normals and triangle orientation (3 dimensions)');
"""
    (p/'geometry.cjs').write_text(test)
    print(run('node',str(p/'geometry.cjs')).decode().strip())
    video=(ROOT/'src/video-export.js').read_text().split('async function videoConfig')[0]
    for fmt,codec in [('mp4','libx264'),('webm','libvpx-vp9')]:
        source=p/f'source.{fmt}'
        run('ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=size=64x64:rate=30','-frames:v','12','-c:v',codec,'-g','6','-bf','0','-pix_fmt','yuv420p',str(source))
        meta=json.loads(run('ffprobe','-v','error','-select_streams','v:0','-show_streams','-show_packets','-show_data','-of','json',str(source)))
        sample=[{'data':hexdata(pkt['data']),'key':'K' in pkt['flags'],'ts':round(i*1e6/30)} for i,pkt in enumerate(meta['packets'])]
        conf=hexdata(meta['streams'][0].get('extradata',''))
        output=p/f'actual.{fmt}'
        js=video+f"\nconst fs=require('node:fs');const samples={json.dumps(sample)}.map(s=>({{...s,data:Uint8Array.from(Buffer.from(s.data,'hex'))}}));\n"+f"const blob={'muxMP4(samples,Uint8Array.from(Buffer.from('+json.dumps(conf)+',\"hex\")),64,64,30)' if fmt=='mp4' else 'muxWebM(samples,64,64,30,\"vp09.00.51.08\")'};blob.arrayBuffer().then(b=>fs.writeFileSync({json.dumps(str(output))},Buffer.from(b)));"
        (p/'mux.cjs').write_text(js)
        run('node',str(p/'mux.cjs'))
        stream=json.loads(run('ffprobe','-v','error','-count_frames','-select_streams','v:0','-show_streams','-of','json',str(output)))['streams'][0]
        assert int(stream['nb_read_frames'])==12 and stream['width']==64 and stream['height']==64
        run('ffmpeg','-v','error','-i',str(output),'-f','null','-')
        print(f'PASS {fmt.upper()} muxer: 12 real encoded frames decoded successfully')
