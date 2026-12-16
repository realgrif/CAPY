'use strict';
const actors=(()=>{
  let action='idle', start=0;
  const barriers=new Map();
  function play(name){
    action=name;
    start=performance.now();
  }
  function reset(){
    barriers.clear();
    play('idle');
  }
  function raise(lane){
    barriers.set(lane,performance.now());
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  async function init(){
    const buffer=document.createElement('canvas');
    buffer.width=buffer.height=384;
    const context=new spine.ManagedWebGLRenderingContext(buffer);
    const gl=context.gl, renderer=new spine.SceneRenderer(buffer,context);
    const [hero,gate]=await Promise.all(sprites.map(async asset=>{
      const img=new Image();
      img.src=asset.src;
      await img.decode();
      const atlas=new spine.TextureAtlas(asset.atlas);
      atlas.pages[0].setTexture(new spine.GLTexture(context,img,true));
      const reader=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
      return new spine.Skeleton(reader.readSkeletonData(asset.data));
    }));
    function draw(s,name,time,x,y,size,loop){
      const a=s.data.findAnimation(name);
      s.setupPose();
      a.apply(s,-1,loop?time%a.duration:Math.min(time,a.duration),false,[],1,1,false,false,false);
      s.updateWorldTransform(spine.Physics.update);
      gl.viewport(0,0,384,384);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      renderer.camera.position.set(x,y,0);
      renderer.camera.setViewport(size,size);
      renderer.begin();
      renderer.drawSkeleton(s);
      renderer.end();
    }
    function copy(parent){
      let canvas=parent.querySelector('canvas');
      if(!canvas){
        canvas=document.createElement('canvas');
        canvas.width=canvas.height=384;
        parent.prepend(canvas);
      }
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,384,384);
      ctx.drawImage(buffer,0,0);
    }
    const intro=gate.data.findAnimation('intro').duration;
    const run=hero.data.findAnimation('run').duration;
    let last=-100;
    function frame(now){
      if(now-last<30){requestAnimationFrame(frame);return}
      last=now;
      const elapsed=Math.max(0,now-start)/1000;
      const reduced=motion.matches;
      const name=reduced&&action==='run'?'idle':action;
      const time=reduced?(name==='death'?6:0):name==='run'?elapsed*run/.51:elapsed;
      draw(hero,name,time,8,90,360,name==='idle'||name==='win');
      copy(document.getElementById('hero'));
      const idle=[];
      for(const [lane,at] of barriers){
        const rect=lane.getBoundingClientRect();
        if(rect.right<0||rect.left>innerWidth)continue;
        const t=Math.max(0,now-at)/1000;
        const target=lane.querySelector('.gate');
        if(reduced||t>=intro)idle.push(target);
        else{
          draw(gate,'intro',t,-2,118,352,false);
          copy(target);
        }
      }
      if(idle.length){
        draw(gate,'idle',reduced?0:now/1000,-2,118,352,true);
        idle.forEach(copy);
      }
      document.documentElement.classList.add('animated');
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  init().catch(error=>console.error('Spine initialization failed',error));
  return {play,reset,raise};
})();
