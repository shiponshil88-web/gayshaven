import * as T from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';

// Filter only the sky, not six copies of the city. Refresh by solar phase,
// with finer steps at twilight; intensity still changes continuously.
export function reflections(renderer:T.WebGLRenderer,scene:T.Scene,dome:T.Mesh<T.SphereGeometry,T.ShaderMaterial>) {
  const generator=new T.PMREMGenerator(renderer);
  const capture=new T.Scene();
  const shader=dome.material.clone();
  shader.uniforms=dome.material.uniforms;
  shader.defines={ENV_CAPTURE:1};
  capture.add(new T.Mesh(dome.geometry,shader));
  let current:T.WebGLRenderTarget|undefined,phase='';
  return {
    update(angle:number,day:number){
      scene.environmentIntensity=.48+day*.27;
      const next=`${Math.floor(angle*6)}:${Math.round(day*5)}`;
      if(next===phase)return;
      phase=next;
      const previous=current;
      current=generator.fromScene(capture,0,.1,650,{size:128});
      scene.environment=current.texture;
      previous?.dispose();
    },
    dispose(){scene.environment=null;current?.dispose();generator.dispose();shader.dispose();}
  };
}

class SoftGlow extends UnrealBloomPass {
  override setSize(w:number,h:number){super.setSize(Math.max(64,Math.round(w/2)),Math.max(64,Math.round(h/2)));}
}
export function output(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera){
  const gl=renderer.getContext() as WebGL2RenderingContext;
  if(matchMedia('(pointer: coarse)').matches || !renderer.extensions.has('EXT_color_buffer_float') ||
    !gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)?.length ||
    innerWidth*innerHeight*renderer.getPixelRatio()**2>3400000) return;
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:2});
  const composer=new EffectComposer(renderer,target);
  composer.addPass(new RenderPass(scene,camera));
  composer.addPass(new SoftGlow(new T.Vector2(128,128),.18,.28,1.18));
  composer.addPass(new OutputPass());
  return {
    resize(){composer.setSize(innerWidth,innerHeight);},
    draw(){composer.render();},
    dispose(){composer.passes.forEach(p=>p.dispose());composer.dispose();}
  };
}
