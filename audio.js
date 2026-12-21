window.Sound=(function(){
  "use strict";
  var C=window.CONFIG,context=null,master=null,padFilter=null,convolver=null,wetGain=null,dryGain=null;
  var oscillators=[],lfo=null,lfoGain=null,failed=false,muted=false,started=false,chordTimer=0,bellTimer=0,chordIndex=0;
  var availability=function(){},state=function(){};
  var chords=[[48,52,59,62],[45,48,55,59],[41,45,48,52],[43,47,52,57]];
  var detunes=[-5,-2,2,5],pentatonic=[72,74,76,79,81,84];

  function frequency(note){return 440*Math.pow(2,(note-69)/12)}
  function fade(param,value,seconds){
    var now=context.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value,now);
    param.linearRampToValueAtTime(value,now+Math.max(.01,seconds));
  }
  function makeReverb(){
    var length=Math.floor(context.sampleRate*C.audio.reverbSeconds),buffer=context.createBuffer(2,length,context.sampleRate),channel,i,falloff;
    for(channel=0;channel<2;channel++){
      var data=buffer.getChannelData(channel);
      data[0]=1;
      for(i=1;i<length;i++){
        falloff=Math.pow(1-i/length,3.8);
        data[i]=(Math.random()*2-1)*falloff;
      }
    }
    convolver=context.createConvolver();
    convolver.buffer=buffer;
    wetGain=context.createGain();
    wetGain.gain.value=C.audio.reverbMix;
    convolver.connect(wetGain);
    wetGain.connect(master);
  }
  function setChord(index){
    var now=context.currentTime,i;
    for(i=0;i<oscillators.length;i++)oscillators[i].frequency.setTargetAtTime(frequency(chords[index][i]),now,1.1);
  }
  function scheduleChord(){
    if(failed||!started)return;
    chordTimer=setTimeout(function(){
      try{
        chordIndex=(chordIndex+1)%chords.length;
        setChord(chordIndex);
        scheduleChord();
      }catch(e){fail()}
    },C.audio.chordSeconds*1000);
  }
  function scheduleBell(){
    if(failed||!started)return;
    bellTimer=setTimeout(function(){
      try{
        playBell();
        scheduleBell();
      }catch(e){fail()}
    },3000+Math.random()*4000);
  }
  function playBell(){
    if(failed||!context)return;
    var now=context.currentTime,note=pentatonic[Math.floor(Math.random()*pentatonic.length)];
    var fundamental=context.createOscillator(),overtone=context.createOscillator(),partialGain=context.createGain(),envelope=context.createGain();
    fundamental.type="sine";
    fundamental.frequency.value=frequency(note);
    overtone.type="sine";
    overtone.frequency.value=frequency(note)*2.01;
    partialGain.gain.value=.2;
    envelope.gain.setValueAtTime(.0001,now);
    envelope.gain.linearRampToValueAtTime(.1,now+.045);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+2.4);
    fundamental.connect(envelope);
    overtone.connect(partialGain);
    partialGain.connect(envelope);
    envelope.connect(dryGain);
    envelope.connect(convolver);
    fundamental.start(now);
    overtone.start(now);
    fundamental.stop(now+2.5);
    overtone.stop(now+2.5);
    overtone.addEventListener("ended",function(){
      fundamental.disconnect();
      overtone.disconnect();
      partialGain.disconnect();
      envelope.disconnect();
    },{once:true});
  }
  function build(){
    var AudioContextType=window.AudioContext||window.webkitAudioContext,i,oscillator,gain;
    if(!AudioContextType)throw new Error("Web Audio is unavailable");
    context=new AudioContextType();
    master=context.createGain();
    master.gain.value=0;
    master.connect(context.destination);
    padFilter=context.createBiquadFilter();
    padFilter.type="lowpass";
    padFilter.frequency.value=C.audio.filterCutoffHz;
    padFilter.Q.value=.45;
    dryGain=context.createGain();
    dryGain.gain.value=.72;
    dryGain.connect(master);
    padFilter.connect(dryGain);
    makeReverb();
    padFilter.connect(convolver);
    lfo=context.createOscillator();
    lfo.type="sine";
    lfo.frequency.value=C.audio.filterLfoHz;
    lfoGain=context.createGain();
    lfoGain.gain.value=C.audio.filterLfoDepthHz;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();
    for(i=0;i<4;i++){
      oscillator=context.createOscillator();
      oscillator.type=i%2?"sine":"triangle";
      oscillator.frequency.value=frequency(chords[0][i]);
      oscillator.detune.value=detunes[i];
      gain=context.createGain();
      gain.gain.value=.13;
      oscillator.connect(gain);
      gain.connect(padFilter);
      oscillator.start();
      oscillators.push(oscillator);
    }
    availability(true);
  }
  function fail(){
    if(failed)return;
    failed=true;
    clearTimeout(chordTimer);
    clearTimeout(bellTimer);
    oscillators.forEach(function(oscillator){try{oscillator.stop()}catch(e){}});
    if(lfo){try{lfo.stop()}catch(e){}}
    if(context){try{var closing=context.close();if(closing&&closing.catch)closing.catch(function(){})}catch(e){}}
    availability(false);
  }
  function ensure(){
    if(context||failed)return;
    try{build()}catch(e){fail()}
  }
  function begin(){
    if(failed||started)return;
    started=true;
    fade(master.gain,muted?0:C.audio.masterGain,C.audio.fadeInSeconds);
    setChord(chordIndex);
    scheduleChord();
    scheduleBell();
  }
  return{
    init:function(options){
      if(options){
        availability=typeof options.availability==="function"?options.availability:availability;
        state=typeof options.state==="function"?options.state:state;
      }
      ensure();
    },
    start:function(){
      if(failed||!context)return Promise.resolve(false);
      try{
        var resumed=context.resume();
        if(resumed&&typeof resumed.then==="function")return resumed.then(function(){
          begin();
          state(muted);
          return true;
        }).catch(function(error){
          if(error&&(error.name==="NotAllowedError"||error.name==="AbortError"))return false;
          fail();
          return false;
        });
        begin();
        state(muted);
        return Promise.resolve(true);
      }catch(e){fail();return Promise.resolve(false)}
    },
    toggle:function(){
      if(failed||!master)return null;
      try{
        muted=!muted;
        fade(master.gain,muted?0:C.audio.masterGain,C.audio.muteSeconds);
        state(muted);
        return muted;
      }catch(e){fail();return null}
    },
    swell:function(){
      if(failed||!master)return;
      try{
        playBell();
        if(!muted)fade(master.gain,C.audio.masterGain,C.audio.swellSeconds);
      }catch(e){fail()}
    }
  };
}());
