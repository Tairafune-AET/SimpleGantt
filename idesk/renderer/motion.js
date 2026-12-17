'use strict';
(() => {
  // Match Gantt: 160ms controls, 200ms fade, 260ms movement, 280ms panels.
  const ease='cubic-bezier(.2,.8,.2,1)',animations=new Map(),jobs=new Map(),tweens=new Map();
  let scheduled=0;
  const visible=node=>node?.isConnected&&!node.closest('[hidden]')&&node.getClientRects().length>0;
  function play(node,frames,duration){
    if(document.documentElement.hasAttribute('data-quick-swapping')||matchMedia('(prefers-reduced-motion: reduce)').matches||!visible(node)||document.readyState==='loading')return null;
    animations.get(node)?.cancel();
    const animation=node.animate(frames,{duration,easing:ease});animations.set(node,animation);
    animation.finished.catch(()=>{}).then(()=>{if(animations.get(node)===animation)animations.delete(node);});
    return animation;
  }
  function enter(node,kind='panel'){
    if(!visible(node))return;
    const previous=animations.get(node),opacity=previous?getComputedStyle(node).opacity:(kind==='result'?.55:0);
    const focused=node.contains(document.activeElement),move=kind!=='result'&&!focused;
    return play(node,[{opacity,transform:move?'translateY(6px)':'none'},{opacity:1,transform:'none'}],kind==='result'?200:280);
  }
  function frame(key,work){
    jobs.set(key,work);
    if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;const batch=[...jobs.values()];jobs.clear();for(const job of batch)job();});
  }
  function flush(key){
    const work=jobs.get(key);jobs.delete(key);if(work)work();
  }
  function cancel(key){
    jobs.delete(key);
    const tween=tweens.get(key);if(tween){cancelAnimationFrame(tween.frame);tweens.delete(key);}
  }
  // Evaluate Gantt's cubic-bezier for numerical viewport interpolation.
  function progress(x){
    const value=(t,a,b)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t;
    let lo=0,hi=1;
    for(let i=0;i<14;i++){const mid=(lo+hi)/2;if(value(mid,.2,.2)<x)lo=mid;else hi=mid;}
    return value((lo+hi)/2,.8,1);
  }
  function tween(key,from,to,apply,duration=260){
    cancel(key);
    if(Object.keys(to).every(name=>from[name]===to[name])){apply({...to});return;}
    const state={frame:0,finish:()=>apply({...to})},start=performance.now();tweens.set(key,state);
    const step=now=>{
      if(tweens.get(key)!==state)return;
      const t=Math.min(1,(now-start)/duration),p=progress(t),next={};
      for(const name of Object.keys(to))next[name]=from[name]*(1-p)+to[name]*p;
      apply(t===1?{...to}:next);
      if(t<1)state.frame=requestAnimationFrame(step);else tweens.delete(key);
    };
    state.frame=requestAnimationFrame(step);
  }
  function finish(){
    // A queued render can create a geometry tween. Settle that work too before
    // a screenshot or a completed-interaction assertion reads the final frame.
    for(let pass=0;pass<8&&(jobs.size||tweens.size);pass++){
      for(const key of [...jobs.keys()])flush(key);
      for(const [key,state] of [...tweens]){cancel(key);state.finish();}
    }
    for(const animation of animations.values())animation.finish();
    animations.clear();
  }
  function tool(node){
    for(const [element,animation] of animations)if(element.closest('main > section')!==node){animation.cancel();animations.delete(element);}
    enter(node);
  }
  function remove(node,commit){
    if(!node?.isConnected)return;
    const bounds=node.getBoundingClientRect(),style=getComputedStyle(node),ghost=node.cloneNode(true),space=document.createElement('div');
    for(const element of [ghost,...ghost.querySelectorAll('*')]){element.removeAttribute('id');element.removeAttribute('data-plot-row');}
    ghost.inert=true;ghost.setAttribute('aria-hidden','true');
    Object.assign(ghost.style,{position:'fixed',left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:bounds.height+'px',margin:'0',zIndex:'20',pointerEvents:'none',overflow:'clip',boxSizing:'border-box'});
    Object.assign(space.style,{height:bounds.height+'px',marginTop:style.marginTop,marginBottom:style.marginBottom,pointerEvents:'none'});space.setAttribute('aria-hidden','true');
    node.before(space);document.body.append(ghost);commit();
    const collapse=play(ghost,[{height:bounds.height+'px',paddingTop:style.paddingTop,paddingBottom:style.paddingBottom,opacity:1,transform:'none'},{height:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:0,transform:'translateY(-8px)'}],340);
    const gap=play(space,[{height:bounds.height+'px',marginTop:style.marginTop,marginBottom:style.marginBottom},{height:'0px',marginTop:'0px',marginBottom:'0px'}],340);
    if(collapse)collapse.finished.catch(()=>{}).then(()=>ghost.remove());else ghost.remove();
    if(gap)gap.finished.catch(()=>{}).then(()=>space.remove());else space.remove();
  }
  const leave=node=>play(node,[{opacity:getComputedStyle(node).opacity},{opacity:0}],200)?.finished.catch(()=>{});
  function insert(node){
    const height=node.getBoundingClientRect().height,style=getComputedStyle(node);
    return play(node,[
      {height:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:0,overflow:'clip',transform:'translateY(-8px)'},
      {height:height+'px',paddingTop:style.paddingTop,paddingBottom:style.paddingBottom,opacity:1,overflow:'clip',transform:'none'},
    ],340);
  }
  window.iDeskMotion=Object.freeze({enter,tool,frame,flush,cancel,tween,finish,remove,leave,insert});
  document.addEventListener('DOMContentLoaded',()=>{
    const tools=[...document.querySelectorAll('main > section')].filter(node=>node.id!=='gantt');
    const shown=tools.find(node=>!node.hidden);if(shown)enter(shown);
    // Gantt-style sliding selection markers in the common dock and mode groups.
    const groups=new Map();
    for(const [selector,attribute] of [['[data-tab],[data-settings]','data-nav-current'],['[data-analysis]','aria-pressed'],['[data-conv]','aria-pressed'],['[data-angle]','aria-pressed'],['[data-energy-unit]','aria-pressed'],['[data-temperature-unit]','aria-pressed'],['.sourceTabs button','aria-pressed']]){
      for(const button of document.querySelectorAll(selector))groups.set(button.parentElement,{selector,attribute});
    }
    for(const [group,{selector,attribute}] of groups){
      group.classList.add('motion-segment');
      const thumb=document.createElement('span');thumb.className='motion-thumb';thumb.setAttribute('aria-hidden','true');group.prepend(thumb);
      const update=()=>{
        if(!visible(group))return;
        const selected=[...group.querySelectorAll(selector)].find(button=>button.getAttribute(attribute)==='true');if(!selected)return;
        const a=group.getBoundingClientRect(),b=selected.getBoundingClientRect();
        Object.assign(thumb.style,{left:b.left-a.left-group.clientLeft+'px',top:b.top-a.top-group.clientTop+'px',width:b.width+'px',height:b.height+'px'});
        if(!group.hasAttribute('data-motion-ready')){thumb.getBoundingClientRect();group.setAttribute('data-motion-ready','');}
      };
      new MutationObserver(()=>frame(group,update)).observe(group,{attributes:true,attributeFilter:[attribute],subtree:true});
      new ResizeObserver(()=>frame(group,update)).observe(group);frame(group,update);
    }
    // Animate revealed controls, not the thousands of SVG nodes rebuilt during panning.
    const reveals=new MutationObserver(records=>{
      for(const {target} of records)if(!target.hidden)frame(target,()=>enter(target));
    });
    for(const section of tools)reveals.observe(section,{attributes:true,attributeFilter:['hidden'],subtree:true});
    const resultIds=['calcResult','relOut','plist','elementPanel','pn','branchValues','branchLegend','analysisNumbers','analysisResult'];
    for(const id of resultIds){
      const node=document.getElementById(id);if(!node)continue;
      new MutationObserver(()=>frame(node,()=>{
        if(id!=='calcResult'||node.classList.contains('ready'))enter(node,'result');
      })).observe(node,{childList:true,characterData:true,subtree:true});
    }
    // FLIP only displaced panels/rows, preserving the size of text and focused fields.
    const capture=event=>{
      if(event.target.closest('input,textarea,[contenteditable=true]'))return;
      const section=event.target.closest('main > section');if(!section||section.id==='gantt')return;
      const nodes=[...section.querySelectorAll('.panel,.plotInputRow')].filter(visible);
      const before=nodes.map(node=>[node,node.getBoundingClientRect()]);
      frame('layout',()=>{
        for(const [node,old] of before){
          if(!visible(node)||node.contains(document.activeElement))continue;
          const current=node.getBoundingClientRect(),dx=old.left-current.left,dy=old.top-current.top;
          if(Math.abs(dx)+Math.abs(dy)>1)play(node,[{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],260);
        }
      });
    };
    document.addEventListener('click',capture,true);document.addEventListener('change',capture,true);
    document.addEventListener('focusin',event=>{
      if(!event.target.matches('input,textarea,[contenteditable=true]'))return;
      for(const [node,animation] of animations)if(node.contains(event.target)){animation.finish();animations.delete(node);}
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();});
  });
})();
