const canvas=document.querySelector('#stage'), status=document.querySelector('#status');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.5),3));renderer.shadowMap.enabled=false;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();scene.background=new THREE.Color(0xc9c0b1);const camera=new THREE.PerspectiveCamera(40,1,.05,60);
const room=new THREE.Group();room.position.z=2.4;scene.add(room);
function mat(c,rough=.85,metal=0,map=null){return new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:metal,map});}
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;}
let seed=43;function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
const M={black:mat(0x15191b,.34,.18),metal:new THREE.MeshPhysicalMaterial({color:0xc4ccd2,metalness:.96,roughness:.17,clearcoat:.65,clearcoatRoughness:.13})};
function rr(w,h,r){let s=new THREE.Shape(),x=-w/2,y=-h/2;r=Math.min(r,w/2,h/2);s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
function mesh(g,m,x,y,z,parent=room){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function box(w,h,d,x,y,z,m,parent=room){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,parent);}
// Smooth analytic surface normals on rounded handset hardware. Separate flat caps from the curved bevel.
function smoothRoundedGeometry(w,h,d,r){
 const bevel=Math.min(r*.45,d*.25), ix=w/2-bevel,iy=h/2-bevel;
 const rad=Math.max(0,Math.min(ix,iy,r-bevel)), quarter=32, steps=16;
 const boundary=[];for(let c=0;c<4;c++){const cx=(c===0||c===1?1:-1)*(ix-rad),cy=(c===1||c===2?1:-1)*(iy-rad);for(let j=0;j<=quarter;j++){const theta=(-1+c+j/quarter)*Math.PI/2,nx=Math.cos(theta),ny=Math.sin(theta);const pt={x:cx+rad*nx,y:cy+rad*ny,nx,ny};const prev=boundary.at(-1);if(!prev||Math.abs(pt.x-prev.x)>1e-10||Math.abs(pt.y-prev.y)>1e-10||Math.abs(pt.nx-prev.nx)>1e-10||Math.abs(pt.ny-prev.ny)>1e-10)boundary.push(pt);}}
 const first=boundary[0],last=boundary.at(-1);if(Math.hypot(first.x-last.x,first.y-last.y,first.nx-last.nx,first.ny-last.ny)<1e-10)boundary.pop();
 const n=boundary.length,positions=[],normals=[],indices=[];
 function vertex(x,y,z,nx,ny,nz){const k=positions.length/3;positions.push(x,y,z);normals.push(nx,ny,nz);return k;}
 function ring(phi,side){const co=Math.abs(Math.cos(phi))<1e-12?0:Math.cos(phi),si=Math.sin(phi);for(const p of boundary)vertex(p.x+bevel*co*p.nx,p.y+bevel*co*p.ny,side*(d/2-bevel)+bevel*si,co*p.nx,co*p.ny,si);}
 for(let j=0;j<=steps;j++)ring(-Math.PI/2+j/steps*Math.PI/2,-1);
 for(let j=0;j<=steps;j++)ring(j/steps*Math.PI/2,1);
 for(let k=0;k<2*steps+1;k++)for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n,c=a+n,e=b+n;indices.push(a,b,c,b,e,c);}
 for(const sign of [-1,1]){const center=vertex(0,0,sign*d/2,0,0,sign),start=positions.length/3;for(const p of boundary)vertex(p.x,p.y,sign*d/2,0,0,sign);for(let i=0;i<n;i++){const a=start+i,b=start+(i+1)%n;if(sign>0)indices.push(center,a,b);else indices.push(center,b,a);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setIndex(indices);g.computeBoundingSphere();return g;
}
function rounded(w,h,d,r,x,y,z,m,parent=room){return mesh(smoothRoundedGeometry(w,h,d,r),m,x,y,z,parent);}

function cyl(rt,rb,h,x,y,z,m,parent=room){return mesh(new THREE.CylinderGeometry(rt,rb,h,96),m,x,y,z,parent);}
function ball(sx,sy,sz,x,y,z,m,parent=room){const o=mesh(new THREE.SphereGeometry(1,28,20),m,x,y,z,parent);o.scale.set(sx,sy,sz);return o;}
// Seamless studio cyclorama: one continuous surface from floor to back wall.
const studioMat=mat(0xe5e3df,.82);studioMat.side=THREE.DoubleSide;
const profile=[[6,0],[-1,0]];for(let i=1;i<=32;i++){let a=i/32*Math.PI/2;profile.push([-1-2.2*Math.sin(a),2.2*(1-Math.cos(a))]);}profile.push([-3.2,9]);
const verts=[],indices=[];for(let i=0;i<profile.length;i++){let [z,y]=profile[i];verts.push(-10,y,z,10,y,z);if(i){let k=i*2;indices.push(k-2,k,k-1,k-1,k,k+1);}}const sweep=new THREE.BufferGeometry();sweep.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));sweep.setIndex(indices);sweep.computeVertexNormals();const studio=mesh(sweep,studioMat,0,0,2.4,scene);studio.castShadow=false;
const pedestal=new THREE.Group();pedestal.position.set(0,0,3.1);scene.add(pedestal);
const pedestalMat=new THREE.MeshPhysicalMaterial({color:0xe5e3df,roughness:.48,metalness:.12,clearcoat:.2});cyl(.76,.76,.25,0,.125,0,pedestalMat,pedestal);const cap=cyl(.76,.76,.024,0,.256,0,pedestalMat,pedestal);pedestal.visible=false;
// Hero phone: genuine 3D body, exact screenshot as its display texture.
const phone=new THREE.Group();scene.add(phone);
// Front-hardware match pass: build the device around the screen so bezel thickness,
// rounded corners and the centered punch-hole match the uploaded reference more closely.
const SH=1.76, SW=SH*466/1010, D=.081, sideBezel=.018, topBezel=.024, bottomBezel=.028;
const W=SW+sideBezel*2, H=SH+topBezel+bottomBezel, screenY=(bottomBezel-topBezel)/2;
// HDR-style reflection rig tuned for a bright silver frame and gentle window highlights.
const ew=512,eh=256,ed=new Float32Array(ew*eh*4);
for(let y=0;y<eh;y++)for(let x=0;x<ew;x++){
 const u=x/ew,v=y/eh,i=(y*ew+x)*4;
 const ceiling=Math.max(0,1-v*1.7), floor=Math.max(0,v-.5);
 let r=.34+ceiling*.46+floor*.10,g=.35+ceiling*.48+floor*.09,b=.37+ceiling*.52+floor*.11;
 function panel(cx,cy,wx,hy,power){const dx=Math.min(Math.abs(u-cx),1-Math.abs(u-cx));const q=Math.max(dx/wx,Math.abs(v-cy)/hy);return power*(1-THREE.MathUtils.smoothstep(q,.83,1));}
 let bigWindow=panel(.16,.40,.115,.22,3.8);if(Math.abs(u-.16)<.003||Math.abs(v-.4)<.005)bigWindow*=.15;
 const softBounce=panel(.62,.36,.12,.24,1.0), rimStripe=panel(.88,.36,.018,.28,3.6);
 ed[i]=r+bigWindow*.90+softBounce*.95+rimStripe*.92;ed[i+1]=g+bigWindow*.96+softBounce*.94+rimStripe*.95;ed[i+2]=b+bigWindow*1.06+softBounce*.88+rimStripe*1.02;ed[i+3]=1;
}
const env=new THREE.DataTexture(ed,ew,eh,THREE.RGBAFormat,THREE.FloatType);env.mapping=THREE.EquirectangularReflectionMapping;env.needsUpdate=true;const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.72;

const frameMat=new THREE.MeshPhysicalMaterial({color:0xd8dee3,metalness:1,roughness:.11,clearcoat:1,clearcoatRoughness:.08});
const frontMat=new THREE.MeshPhysicalMaterial({color:0x111418,metalness:.12,roughness:.24,clearcoat:.55,clearcoatRoughness:.10});
const backMat=new THREE.MeshPhysicalMaterial({color:0x66717a,metalness:.78,roughness:.22,clearcoat:.38,clearcoatRoughness:.18});
rounded(W+.026,H+.026,D,.104,0,0,0,frameMat,phone);
rounded(W+.010,H+.010,.020,.096,0,0,D/2-.007,frontMat,phone);
rounded(W+.006,H+.006,.015,.100,0,0,-D/2+.002,backMat,phone);
// subtle black lip around the emissive screen so it sits inside the front glass like a real display
rounded(SW+.008,SH+.008,.006,.074,0,screenY,D/2+.004,mat(0x080a0d,.36,.02),phone);
// Full reference-display ratio and explicit UVs. Preserve the preferred render without nonuniform scaling.
const texture=new THREE.TextureLoader().load(window.SCREEN_DATA,()=>{status.textContent='Live • Three.js';});
texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=renderer.capabilities.getMaxAnisotropy();texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=true;
const screenGeo=new THREE.ShapeGeometry(rr(SW,SH,.064),48);const pos=screenGeo.attributes.position,uv=screenGeo.attributes.uv;for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/SW+.5,pos.getY(i)/SH+.5);uv.needsUpdate=true;
const screenMat=new THREE.MeshBasicMaterial({map:texture,color:0xffffff,toneMapped:false,fog:false});
const display=mesh(screenGeo,screenMat,0,screenY,D/2+.011,phone);display.castShadow=false;display.receiveShadow=false;
// Independent optical layer: lower-glare cover glass, with a broad upper reflection similar to the reference render.
const glassUniforms={strength:{value:.015}};
const glassMat=new THREE.ShaderMaterial({uniforms:glassUniforms,transparent:true,depthWrite:false,toneMapped:false,vertexShader:`varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`varying vec2 vUv;varying vec3 vN;varying vec3 vV;uniform float strength;void main(){vec3 V=normalize(vV);float fres=1.-max(0.,dot(normalize(vN),V));float band1=smoothstep(.05,.18,vUv.x+vUv.y*.14+V.x*.34)*(1.-smoothstep(.31,.50,vUv.x+vUv.y*.14+V.x*.34));float sky=smoothstep(.58,.98,vUv.y);float cloud=.08*smoothstep(.62,.86,vUv.y)*(1.-smoothstep(.72,.99,vUv.x));float alpha=strength*(.18*band1*sky + .22*pow(fres,3.) + cloud);gl_FragColor=vec4(.92,.96,1.,alpha);
#include <colorspace_fragment>
}`});
const glass=mesh(screenGeo,glassMat,0,screenY,D/2+.013,phone);glass.castShadow=false;glass.receiveShadow=false;glass.renderOrder=3;
// Speaker slit and centered punch-hole camera like the uploaded target phone.
const detailMat=mat(0x0e1114,.22,.06), lensMat=new THREE.MeshPhysicalMaterial({color:0x1a2028,roughness:.08,metalness:.35,transmission:0,clearcoat:.9,clearcoatRoughness:.02});
// Using the cropped display from the new reference image, which already includes the apparent punch-hole and top details.
// Side controls refined to feel closer to the bright silver handset in the reference.
const edge=frameMat;
rounded(.012,.18,.018,.006,(W+.026)/2+.002,.23,0,edge,phone);
rounded(.012,.10,.018,.006,(W+.026)/2+.002,-.02,0,edge,phone);
rounded(.010,.11,.016,.005,-(W+.026)/2-.002,.12,0,edge,phone);
// Rear-view upper right: local negative X projects to the right when viewed from behind.
// Preserve the two vertically stacked lenses and their original outward orientation.
const rearX=-W/2+.104, rearY=H/2-.135;
const cameraIslandMat=new THREE.MeshPhysicalMaterial({color:0x111418,roughness:.26,metalness:.12,clearcoat:.55,clearcoatRoughness:.13});
rounded(.21,.32,.026,.052,rearX+.032,rearY-.07,-D/2+.001,cameraIslandMat,phone);
const lensGlassMat=new THREE.MeshPhysicalMaterial({color:0x0c1624,metalness:.12,roughness:.065,clearcoat:1,clearcoatRoughness:.025,ior:1.52,reflectivity:.85,envMapIntensity:1.65,iridescence:.17,iridescenceIOR:1.35,iridescenceThicknessRange:[110,240]});
const innerLensMat=new THREE.MeshPhysicalMaterial({color:0x050a12,metalness:.45,roughness:.16,clearcoat:.75,clearcoatRoughness:.08});
for(const y of [rearY,rearY-.14]){
 const ring=cyl(.058,.058,.020,rearX,y,-D/2-.016,frameMat,phone);ring.rotation.x=Math.PI/2;
 const barrel=cyl(.049,.049,.022,rearX,y,-D/2-.024,innerLensMat,phone);barrel.rotation.x=Math.PI/2;
 const innerRing=mesh(new THREE.TorusGeometry(.044,.0018,24,128),frameMat,rearX,y,-D/2-.036,phone);innerRing.castShadow=false;
 // Convex optical glass catches the actual environment panels as the phone rotates.
 const optic=ball(.042,.042,.010,rearX,y,-D/2-.035,lensGlassMat,phone);optic.castShadow=false;optic.receiveShadow=false;
}
ball(.018,.018,.012,rearX+.11,rearY-.01,-D/2-.018,new THREE.MeshPhysicalMaterial({color:0xeae4c5,roughness:.25,clearcoat:.8}),phone);
// Soft contact shadow under the hovering hero.
const st=canvasTex(128,128,(g,w,h)=>{let d=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);d.addColorStop(0,'rgba(42,34,26,.37)');d.addColorStop(1,'rgba(42,34,26,0)');g.fillStyle=d;g.fillRect(0,0,w,h);});const shadow=mesh(new THREE.PlaneGeometry(1.35,.85),new THREE.MeshBasicMaterial({map:st,transparent:true,depthWrite:false}),0,.002,3.1,scene);shadow.rotation.x=-Math.PI/2;shadow.castShadow=false;
const hemi=new THREE.HemisphereLight(0xf4f7ff,0xbdb7ad,1.0);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff4e6,2.1);sun.position.set(-3,5,6);sun.castShadow=false;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-4;sun.shadow.camera.right=4;sun.shadow.camera.top=4;sun.shadow.camera.bottom=-4;sun.shadow.normalBias=.015;sun.shadow.bias=-.00015;scene.add(sun);sun.target.position.set(0,1,3.1);scene.add(sun.target);
const fill=new THREE.DirectionalLight(0xe8efff,.75);fill.position.set(4,2,7);scene.add(fill);const rim=new THREE.DirectionalLight(0xffffff,2.2);rim.position.set(2,4,-1);scene.add(rim);
const themes={ivory:{color:0xe5e3df,back:0xe5e3df,ground:0xbdb7ad,key:0xfff4e6,fill:0xe8efff,rim:0xffffff,base:0xe5e3df},graphite:{color:0x30343d,back:0x30343d,ground:0x3d4551,key:0xe3edff,fill:0x9caedb,rim:0xffffff,base:0x464a54},blue:{color:0x9cbaca,back:0x9cbaca,ground:0x6d93a8,key:0xf1f9ff,fill:0xc9e6ff,rim:0xb9eaff,base:0x8faebf}};
function setTheme(name){const t=themes[name];studioMat.color.setHex(t.color);scene.background=new THREE.Color(t.back);hemi.groundColor.setHex(t.ground);sun.color.setHex(t.key);fill.color.setHex(t.fill);rim.color.setHex(t.rim);pedestalMat.color.setHex(t.base);}
setTheme('ivory');document.querySelector('#theme').onchange=e=>setTheme(e.target.value);document.querySelector('#pedestal').onchange=e=>{pedestal.visible=e.target.checked;shadow.position.y=pedestal.visible?.273:.002;};document.querySelector('#daylight').oninput=e=>{const v=+e.target.value;sun.intensity=2.1*v;hemi.intensity=.55+.45*v;rim.intensity=2.2*v;scene.environmentIntensity=.35+.30*v;};document.querySelector('#glass').oninput=e=>{glassUniforms.strength.value=+e.target.value;document.querySelector('#glassvalue').textContent=Math.round(+e.target.value*100)+'%';};
document.querySelector('#brightness').oninput=e=>{let v=+e.target.value;screenMat.color.setRGB(v,v,v);document.querySelector('#brightnessvalue').textContent=Math.round(v*100)+'%';};
function applySampling(m=screenMat.map){const f=document.querySelector('#sampling').value==='sharp'?THREE.LinearFilter:THREE.LinearMipmapLinearFilter;if(m.minFilter!==f){m.minFilter=f;m.needsUpdate=true;}if(m.image)renderer.initTexture(m);}
document.querySelector('#sampling').onchange=()=>applySampling();
// Test 03: reproducible cinematic camera timeline. Each shot is keyed in seconds.
const duration=18, tau=Math.PI*2;
const $=id=>document.getElementById(id);
let projectBusy=false,exportBusy=false,exportCancelled=false,exportSize=null;
