import * as THREE from 'three';
import {OrbitControls} from './three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from './three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from './three/examples/jsm/loaders/RGBELoader.js';
export function installLiveViewer(host){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#aeb6a6');scene.fog=new THREE.Fog('#aeb6a6',65,155);
 const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=1.05;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.domElement.style.cssText='display:block;width:100%;height:100%;touch-action:none;';host.replaceChildren(renderer.domElement);
 const camera=new THREE.PerspectiveCamera(30,1,.1,220),controls=new OrbitControls(camera,renderer.domElement);
 controls.target.set(7,.5,-3.55);camera.position.set(26,35,38);controls.enableDamping=true;controls.dampingFactor=.085;controls.minDistance=5;controls.maxDistance=110;controls.minPolarAngle=.045;controls.maxPolarAngle=1.49;controls.enablePan=true;controls.update();
 const sky=new THREE.HemisphereLight('#d8e7ff','#b5a58b',1.0);scene.add(sky);
 const sun=new THREE.DirectionalLight('#fff1cd',3.3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-23;sun.shadow.camera.right=23;sun.shadow.camera.top=23;sun.shadow.camera.bottom=-23;sun.shadow.camera.near=.5;sun.shadow.camera.far=105;sun.shadow.normalBias=.018;sun.shadow.bias=-.00015;sun.shadow.radius=3;sun.target.position.set(7,0,-6);scene.add(sun,sun.target);
 const pmrem=new THREE.PMREMGenerator(renderer),envs=new Map();let envRequest=0;
 const settings={day:{p:[-12,31,9],color:'#fff1d8',intensity:3.1,hemi:.85,ambient:'#d9e7fa'},dawn:{p:[7,10,37],color:'#ffe0ac',intensity:3.2,hemi:.55,ambient:'#c8d8ec'},sunset:{p:[-23,9,-38],color:'#ffc18f',intensity:3.3,hemi:.55,ambient:'#bdcde3'}};
 function light(path){const key=path.includes('dawn')?'dawn':path.includes('sunset')?'sunset':'day';const s=settings[key];sun.position.set(...s.p);sun.color.set(s.color);sun.intensity=s.intensity;sky.intensity=s.hemi;sky.color.set(s.ambient);sun.target.updateMatrixWorld();const serial=++envRequest;if(envs.has(key)){scene.environment=envs.get(key);scene.environmentIntensity=.62;render();return}
 new RGBELoader().load(path,tex=>{try{const texture=pmrem.fromEquirectangular(tex).texture;tex.dispose();envs.set(key,texture);if(serial===envRequest){scene.environment=texture;scene.environmentIntensity=.62;render()}}catch(e){console.warn('Ambiente HDR non disponibile',e)}},undefined,()=>{render()});render();
 }
 let active=null,currentSrc='',version=0,stopped=false,renderPending=false;
 function render(){if(!stopped)renderer.render(scene,camera)}
 let hasFrame=false;function tick(){if(stopped)return;requestAnimationFrame(tick);if(controls.update()||!hasFrame){render();hasFrame=true}}tick();
 function resize(){const r=host.getBoundingClientRect();if(r.width<2||r.height<2)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();render()}new ResizeObserver(resize).observe(host);resize();controls.addEventListener('change',render);
 function disposeObject(o){o.traverse(x=>{if(x.isMesh){x.geometry?.dispose();for(const m of Array.isArray(x.material)?x.material:[x.material])m?.dispose()}})}
 function load(src){if(!src)return;currentSrc=src;const serial=++version;
  new GLTFLoader().load(src,g=>{if(serial!==version){disposeObject(g.scene);return}if(active){scene.remove(active);disposeObject(active)}active=g.scene;
   active.traverse(x=>{if(!x.isMesh)return;const ms=Array.isArray(x.material)?x.material:[x.material];const glass=ms.some(mat=>/vetro/i.test(mat?.name||'')||mat?.transmission>.04);
    x.castShadow=!glass;x.receiveShadow=true;
    for(const mat of ms){if(!mat)continue;if(mat.map){mat.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());mat.map.needsUpdate=true}
      if(glass){mat.transparent=true;mat.opacity=.34;mat.depthWrite=false;mat.transmission=0;mat.roughness=.12;mat.color.set('#b5dce0');mat.needsUpdate=true}
      if(/contesto/i.test(x.name||'')){mat.roughness=.98}
    }
   });scene.add(active);host.dispatchEvent(new Event('load'));render()
  },e=>{host.dispatchEvent(new CustomEvent('progress',{detail:{totalProgress:e.total?Math.min(1,e.loaded/e.total):.4}}))},err=>{console.error(err);host.dispatchEvent(new Event('error'))})
 }
 const parse=(v,unit)=>String(v).split(/\s+/).map(x=>x.endsWith('deg')?parseFloat(x)*Math.PI/180:parseFloat(x));
 Object.defineProperties(host,{src:{get:()=>currentSrc,set:v=>load(v)},environmentImage:{get:()=>'',set:v=>light(v)},exposure:{get:()=>renderer.toneMappingExposure,set:v=>{renderer.toneMappingExposure=Number(v)||1;render()}},cameraTarget:{get:()=>controls.target.toArray().join(' '),set:v=>{const target=new THREE.Vector3(...parse(v));const delta=target.clone().sub(controls.target);camera.position.add(delta);controls.target.copy(target);controls.update();render()}},cameraOrbit:{get:()=>'',set:v=>{const [theta,phi,radius]=parse(v);const sph=new THREE.Spherical(radius,phi,theta);camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));controls.update();render()}},fieldOfView:{get:()=>camera.fov,set:v=>{camera.fov=parseFloat(v);camera.updateProjectionMatrix();render()}}});
 host.getCameraOrbit=()=>{const v=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));return {theta:v.theta,phi:v.phi,radius:v.radius}};host.jumpCameraToGoal=()=>{controls.update();render()};host.toDataURL=(type='image/png')=>{render();return renderer.domElement.toDataURL(type)};
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();stopped=true;host.dispatchEvent(new Event('error'))});
 light(host.getAttribute('environment-image')||'lighting/day.hdr');load(host.getAttribute('src')||'casa.glb');
}
