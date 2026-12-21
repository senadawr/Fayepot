window.CONFIG=Object.freeze({
  audio:Object.freeze({masterGain:.12,fadeInSeconds:3,swellSeconds:1.35,muteSeconds:.35,chordSeconds:8,filterCutoffHz:760,filterLfoHz:.04,filterLfoDepthHz:140,reverbSeconds:2.4,reverbMix:.18}),
  visual:Object.freeze({
    columns:280,cellHeightFactor:1.72,font:"ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    stars:55,starGlyphs:Object.freeze([".","·","+","*","✦"]),starColors:Object.freeze(["#8f91ba","#b8a6d0","#f6d6e6"]),constellationColor:"#dca9c7",constellationLineGlyph:"·",
    autoSpin:.17,reducedMotionScale:.5,cameraTiltDeg:30,cameraDistance:14,focalScale:1.05,
    constellation:Object.freeze({
      points:Object.freeze([.74,.34,.78,.29,.82,.34,.78,.40,.86,.36]),
      heart:Object.freeze([.696,.337,.740,.288,.792,.293,.828,.347,.828,.416,.763,.526,.696,.606,.629,.526,.564,.416,.564,.347]),
      edges:Object.freeze([0,1,1,2,2,3,3,0,2,4])
    })
  }),
  lily:Object.freeze({ramp:" ·:;!i/l×+*#%@",petalColors:Object.freeze(["#a60f53","#d6186a","#f03383","#ff619f","#ff91bb","#ffc8dc","#ffeaf3"]),stamenColor:"#c8541f",antherColor:"#ee8248",pistilColor:"#f3b8c9",outerPetalLength:3.85,innerPetalLength:3.14,outerPetalWidth:1.28,innerPetalWidth:.93,radialSamples:40,crossSamples:24,stamenCount:6,stamenSteps:18,pistilSteps:25,particleCount:156,burstCount:94,scatterCount:4,scatterRadius:.28,glowBlur:10,glowAlpha:.28}),
  layout:Object.freeze({centerX:.5,flowerY:.52,flowerScale:1})
});
