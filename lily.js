window.Lily=(function(){
  "use strict";
  var C=window.CONFIG,canvas,ctx,w=0,h=0,dpr=1,cols=0,rows=0,cw=0,ch=0,z,glyph,color;
  var palette=[],glyphs=[],rampN=0,starGlyphAt=0,lineGlyph=0,petalColors=0,stemColor=0,antherColor=0,pistilColor=0,starColorAt=0,constellationColor=0;
  var st,su,sp,sampleN=0,sx,sy,sv,stw,sk,px,py,pvx,pvy,plife,pglyph,pcolor,pnext=0,cellIds,cellCount=0,frameInterval=1000/30;
  var running=false,paused=false,raf=0,last=0,time=0,reduced=false,bloom=0,placeX=C.layout.centerX,placeY=C.layout.flowerY,scale=C.layout.flowerScale,rot=0,dragV=0,dragging=false,noSpeed=0,noMax=1,noNear=0,dipAt=-100,yesAt=-1,constellation=0,starsVisible=true,particlesVisible=true,heart=0,mx=0,my=0,lastScatter=-100;
  var PI=Math.PI,TAU=PI*2,tilt=C.visual.cameraTiltDeg*PI/180,sinTilt=Math.sin(tilt),cosTilt=Math.cos(tilt);

  function clamp(v,a,b){return v<a?a:(v>b?b:v)}
  function mix(a,b,t){return a+(b-a)*t}
  function rgb(hex,amount){return"rgb("+Math.round(parseInt(hex.slice(1,3),16)*amount)+","+Math.round(parseInt(hex.slice(3,5),16)*amount)+","+Math.round(parseInt(hex.slice(5,7),16)*amount)+")"}
  function makePalette(){
    var i,j,b=[.52,.68,.84,1];
    for(i=0;i<C.lily.petalColors.length;i++)for(j=0;j<b.length;j++)palette.push(rgb(C.lily.petalColors[i],b[j]));
    petalColors=palette.length;stemColor=palette.length;palette.push(C.lily.stamenColor);antherColor=palette.length;palette.push(C.lily.antherColor);pistilColor=palette.length;palette.push(C.lily.pistilColor);
    starColorAt=palette.length;for(i=0;i<C.visual.starColors.length;i++)palette.push(C.visual.starColors[i]);constellationColor=palette.length;palette.push(C.visual.constellationColor);
  }
  function makeGlyphs(){
    var i;for(i=0;i<C.lily.ramp.length;i++)glyphs.push(C.lily.ramp.charAt(i));rampN=glyphs.length;starGlyphAt=glyphs.length;
    for(i=0;i<C.visual.starGlyphs.length;i++)glyphs.push(C.visual.starGlyphs[i]);lineGlyph=glyphs.length;glyphs.push(C.visual.constellationLineGlyph);
  }
  function makeSamples(){
    var r=C.lily.radialSamples,q=C.lily.crossSamples,p,i,j,k=0,per=r*q;
    sampleN=per*6;st=new Float32Array(sampleN);su=new Float32Array(sampleN);sp=new Uint8Array(sampleN);
    for(p=0;p<6;p++)for(i=0;i<r;i++)for(j=0;j<q;j++){
      var t=i/(r-1),u=j/(q-1)*2-1;
      st[k]=t;su[k]=u;sp[k]=p;k++;
    }
  }
  function makeStars(){
    var i,n=C.visual.stars;sx=new Float32Array(n);sy=new Float32Array(n);sv=new Float32Array(n);stw=new Float32Array(n);sk=new Uint8Array(n);
    for(i=0;i<n;i++){var a=Math.sin((i+1)*73.917)*457.21,b=Math.sin((i+1)*19.347)*983.41;sx[i]=a-Math.floor(a);sy[i]=b-Math.floor(b);sv[i]=.002+(i*29%13)*.00045;stw[i]=i*.79%TAU;sk[i]=i%C.visual.starGlyphs.length}
  }
  function makeParticles(){var n=C.lily.particleCount;px=new Float32Array(n);py=new Float32Array(n);pvx=new Float32Array(n);pvy=new Float32Array(n);plife=new Float32Array(n);pglyph=new Uint8Array(n);pcolor=new Uint8Array(n)}
  function resize(){
    if(!ctx)return;w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);cols=Math.max(100,Math.min(C.visual.columns,Math.floor(w/3.6)));cw=w/cols;ch=cw*C.visual.cellHeightFactor;rows=Math.ceil(h/ch);
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));canvas.style.width=w+"px";canvas.style.height=h+"px";ctx.setTransform(dpr,0,0,dpr,0,0);ctx.font=Math.max(4,ch*1.04)+"px "+C.visual.font;ctx.textAlign="center";ctx.textBaseline="middle";
    z=new Float32Array(cols*rows);glyph=new Uint8Array(cols*rows);color=new Uint8Array(cols*rows);cellIds=new Uint32Array(cols*rows);mx=w*.5;my=h*.5;
  }
  function put(x,y,depth,g,c){
    var col=Math.floor(x/cw),row=Math.floor(y/ch);if(col<0||row<0||col>=cols||row>=rows)return;
    var i=row*cols+col;if(depth>z[i]){if(z[i]<=-9990)cellIds[cellCount++]=i;z[i]=depth;glyph[i]=g;color[i]=c}
  }
  function solid(x,y,zv,g,c){
    var cr=Math.cos(rot),sr=Math.sin(rot),rx=(x*cr+zv*sr)*scale,rz=(-x*sr+zv*cr)*scale,ry=y*scale,dist=C.visual.cameraDistance-(rz*cosTilt+ry*sinTilt);
    if(dist<2.5)return;var focal=Math.min(w,h)*C.visual.focalScale;put(placeX*w+rx/dist*focal,placeY*h-(ry*cosTilt-rz*sinTilt)/dist*focal,1/dist,g,c);
  }
  function petal(x,y,zv,nx,ny,nz,brightness,band,cross){
    var cr=Math.cos(rot),sr=Math.sin(rot),rx=(x*cr+zv*sr)*scale,rz=(-x*sr+zv*cr)*scale,ry=y*scale,rnx=nx*cr+nz*sr,rnz=-nx*sr+nz*cr,dist=C.visual.cameraDistance-(rz*cosTilt+ry*sinTilt);
    if(dist<2.5)return;var faceLight=Math.max(0,rnx*-.49+ny*.78+rnz*.39),ridge=Math.exp(-cross*cross*18),lum=clamp(brightness*(.74+.26*faceLight)+ridge*.06-Math.abs(cross)*.1,.5,1),focal=Math.min(w,h)*C.visual.focalScale;
    var glyphShade=clamp((lum-.68)/.32,0,1);
    put(placeX*w+rx/dist*focal,placeY*h-(ry*cosTilt-rz*sinTilt)/dist*focal,1/dist,clamp(Math.floor(glyphShade*(rampN-1)),1,rampN-1),band*4+clamp(Math.floor(lum*4),0,3));
  }
  function stars(){
    if(!starsVisible)return;
    var i,parX=(mx-w*.5)*.012,parY=(my-h*.5)*.009,ms=reduced?C.visual.reducedMotionScale:1;
    for(i=0;i<sx.length;i++){var x=sx[i]+time*sv[i]*ms,y=sy[i]+time*sv[i]*.37*ms,p=.5+.5*Math.sin(time*(1.1+i%5*.24)+stw[i]);x=(x-Math.floor(x))*w+parX*(.35+i%4*.2);y=(y-Math.floor(y))*h+parY*(.35+i%3*.2);put(x,y,.001,starGlyphAt+sk[i],starColorAt+(p>.72?2:p>.38?1:0))}
  }
  function pointX(i){return mix(C.visual.constellation.points[i*2],C.visual.constellation.heart[i*2],heart)*w}
  function pointY(i){return mix(C.visual.constellation.points[i*2+1],C.visual.constellation.heart[i*2+1],heart)*h}
  function asciiLine(x1,y1,x2,y2){
    var dx=x2-x1,dy=y2-y1,n=Math.ceil(Math.max(Math.abs(dx)/cw,Math.abs(dy)/ch)),i;for(i=0;i<=n;i++){var t=i/Math.max(1,n);put(x1+dx*t,y1+dy*t,.002,lineGlyph,constellationColor)}
  }
  function drawConstellation(){
    if(!constellation)return;var n=C.visual.constellation.points.length/2,show=Math.min(n,Math.ceil(n*constellation)),e=C.visual.constellation.edges,i;
    for(i=0;i<e.length;i+=2)if(e[i]<show&&e[i+1]<show)asciiLine(pointX(e[i]),pointY(e[i]),pointX(e[i+1]),pointY(e[i+1]));
    for(i=0;i<show;i++)put(pointX(i),pointY(i),.004,starGlyphAt+4,constellationColor);
  }
  function drawPetals(open){
    var i;for(i=0;i<sampleN;i++){
      var t=st[i],u=su[i],p=sp[i],outer=p<3,len=outer?C.lily.outerPetalLength:C.lily.innerPetalLength,maxW=outer?C.lily.outerPetalWidth:C.lily.innerPetalWidth,theta=p%3*TAU/3+(outer?0:PI/3),ct=Math.cos(theta),sn=Math.sin(theta);
      var beta=Math.pow(t,.8)*Math.pow(1-t,1.2)*2.08,ripple=Math.sin(t*18+p*2.13+time*2.4)*(.018+noSpeed/Math.max(1,noMax)*.13)*u*u,edge=Math.sin(t*15+p*1.73)*.07*len*u*u*open;
      var radial=len*t*(.3+open*.7)+open*len*.18*t*t*t*t+edge,lateral=u*maxW*beta*(.22+open*.78),x=radial*ct-lateral*sn,zv=radial*sn+lateral*ct;
      var ridge=Math.exp(-u*u*16),y=len*(.9*(1-open)*t+.12*open*Math.sin(PI*t)-.22*open*t*t*t)-open*.1*(1-u*u)*Math.sin(PI*t)+open*.055*ridge*Math.sin(PI*t)+ripple,nx=-ct*(.24+open*.34*(t-.24)),nz=-sn*(.24+open*.34*(t-.24)),brightness=clamp(.78+t*.18-Math.abs(u)*.08+(outer?0:.02),.62,.99),band=clamp(Math.floor((.63+t*.3-Math.abs(u)*.18+(outer?0:.03))*C.lily.petalColors.length),0,C.lily.petalColors.length-1);
      petal(x,y,zv,nx,.97,nz,brightness,band,u);
    }
  }
  function drawStamens(open){
    if(open<.08)return;var p,s,count=C.lily.stamenCount;
    for(p=0;p<count;p++){var th=p*TAU/count+.28,ct=Math.cos(th),sn=Math.sin(th);for(s=0;s<C.lily.stamenSteps;s++){var t=s/(C.lily.stamenSteps-1),r=.22+(1.2+open*.48)*t,curve=Math.sin(t*PI)*.28,tip=t>.87;solid(ct*r-sn*curve,.17+1.85*t-.66*t*t,sn*r+ct*curve,tip?rampN-1:Math.max(4,rampN-3),tip?antherColor:stemColor)}}
    for(s=0;s<C.lily.pistilSteps;s++){var q=s/(C.lily.pistilSteps-1);solid(Math.sin(q*PI*1.4+.3)*.1*q,.1+2.38*q-.5*q*q,Math.cos(q*PI*1.15)*.1*q,q>.89?rampN-1:rampN-3,pistilColor)}
  }
  function spawn(x,y,vx,vy,life,g,c){var i=pnext;pnext=(pnext+1)%plife.length;px[i]=x;py[i]=y;pvx[i]=vx;pvy[i]=vy;plife[i]=life;pglyph[i]=g;pcolor[i]=c}
  function particles(dt,visible){
    var i;for(i=0;i<plife.length;i++)if(plife[i]>0){plife[i]-=dt;px[i]+=pvx[i]*dt;py[i]+=pvy[i]*dt;pvy[i]+=4*dt;if(visible&&plife[i]>0)put(px[i],py[i],.16+plife[i]*.02,pglyph[i],pcolor[i])}
  }
  function emitScatter(){
    var i,cx=placeX*w,cy=placeY*h,base=Math.atan2(my-cy,mx-cx);for(i=0;i<C.lily.scatterCount;i++){var a=base+(i-1.5)*.8+Math.sin(time*11+i)*.35,s=25+i*13;spawn(mx,my,Math.cos(a)*s,Math.sin(a)*s-9,.38+i*.055,starGlyphAt+(i+2)%C.visual.starGlyphs.length,starColorAt+2)}
  }
  function motion(dt){
    var ms=reduced?C.visual.reducedMotionScale:1,mul=1+2*clamp(noSpeed/Math.max(1,noMax),0,1);
    if(yesAt>=0){var e=time-yesAt;mul+=e<3?2.45*Math.sin(e/3*PI*.5):2.45*Math.exp(-(e-3)*1.16)}
    rot+=C.visual.autoSpin*ms*mul*dt;if(!dragging){rot+=dragV*dt;dragV*=Math.exp(-dt*2.1)}
  }
  function render(dt){
    var i,index,dip=0,e=time-dipAt;if(e>=0&&e<.6)dip=.15*Math.sin(e/.6*PI)*Math.exp(-e*2.4);var open=clamp(bloom*(1-noNear*.1)-dip,0,1);
    ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.clearRect(0,0,w,h);z.fill(-9999);cellCount=0;
    stars();drawConstellation();drawPetals(open);drawStamens(open);particles(dt,particlesVisible);
    for(i=0;i<cellCount;i++){index=cellIds[i];if(glyph[index]===0)continue;ctx.fillStyle=palette[color[index]];ctx.fillText(glyphs[glyph[index]],(index%cols+.5)*cw,(Math.floor(index/cols)+.5)*ch)}
    ctx.globalAlpha=C.lily.glowAlpha;ctx.shadowBlur=C.lily.glowBlur;ctx.shadowColor="#ffd0e4";
    for(i=0;i<cellCount;i++){index=cellIds[i];if(glyph[index]<rampN-2||color[index]<petalColors-8)continue;ctx.fillStyle=palette[color[index]];ctx.fillText(glyphs[glyph[index]],(index%cols+.5)*cw,(Math.floor(index/cols)+.5)*ch)}
    ctx.shadowBlur=0;ctx.globalAlpha=1;
  }
  function loop(now){if(paused||!running){raf=0;return}if(last&&now-last<frameInterval){raf=requestAnimationFrame(loop);return}var dt=last?Math.min(1/20,Math.max(0,(now-last)/1000)):0;last=now;time+=dt;motion(dt);render(dt);raf=requestAnimationFrame(loop)}
  function mount(el,opt){canvas=el;ctx=canvas.getContext("2d",{alpha:true});reduced=!!(opt&&opt.reducedMotion);frameInterval=1000/(reduced?24:30);makePalette();makeGlyphs();makeSamples();makeStars();makeParticles();resize()}
  function start(){if(running||!canvas)return;running=true;paused=false;last=0;raf=requestAnimationFrame(loop)}
  function setPaused(v){paused=v;if(v){if(raf){cancelAnimationFrame(raf);raf=0}}else if(running&&!raf){last=0;raf=requestAnimationFrame(loop)}}
  function pointer(x,y){mx=x;my=y;var dx=x-placeX*w,dy=y-placeY*h,r=Math.min(w,h)*C.lily.scatterRadius;if(dx*dx+dy*dy<r*r&&time-lastScatter>.07){lastScatter=time;emitScatter()}}
  function isNear(x,y){var dx=x-placeX*w,dy=y-placeY*h,r=Math.min(w,h)*.285;return dx*dx+dy*dy<r*r}
  function celebrate(){var i,cx=placeX*w,cy=placeY*h;yesAt=time;for(i=0;i<C.lily.burstCount;i++){var a=i/C.lily.burstCount*TAU+Math.sin(i*1.7)*.17,s=42+i%11*12;spawn(cx,cy,Math.cos(a)*s,Math.sin(a)*s-12,.8+i%7*.11,starGlyphAt+i%C.visual.starGlyphs.length,starColorAt+i%C.visual.starColors.length)}}
  return{mount:mount,start:start,resize:resize,setPaused:setPaused,setBloom:function(v){bloom=clamp(v,0,1)},setPlacement:function(x,y,s){placeX=x;placeY=y;scale=s},setConstellation:function(v){constellation=clamp(v,0,1)},setStarsVisible:function(v){starsVisible=!!v},setParticlesVisible:function(v){particlesVisible=!!v},setHeart:function(v){heart=clamp(v,0,1)},setNoMotion:function(s,m,n){noSpeed=Math.max(0,s);noMax=Math.max(1,m);noNear=clamp(n,0,1)},pointer:pointer,isNear:isNear,beginDrag:function(){dragging=true},drag:function(dx){var a=dx*.008;rot+=a;dragV=a*45},endDrag:function(){dragging=false},dip:function(){dipAt=time},celebrate:celebrate};
}());
