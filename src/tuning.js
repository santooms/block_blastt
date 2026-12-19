// Presentation only. Never serialized with a run.
export const defaults=Object.freeze({
  master:100, music:100, effects:100,
  shake:150, settle:155, edge:7.2, rainbow:8,
  glow:22, lights:100, preview:76, sparkles:100,
  tray:100, scenery:107.5, praise:100, pop:116,
  shards:48, spray:100, droplets:100
})
export const tuning={...defaults}

// Built-in overrides from the supplied playtest export.
export const initialLayout=Object.freeze({
  logo:{scale:100,x:0,y:-87,opacity:100},
  map:{scale:99,x:0,y:0,opacity:84},
  islands:{scale:90,x:0,y:0,opacity:100},
  mapLogo:{scale:99,x:0,y:0,opacity:100},
  home:{scale:100,x:0,y:-34,opacity:100},
  sound:{scale:100,x:0,y:-34,opacity:100},
  restart:{scale:100,x:0,y:-34,opacity:100},
  best:{scale:100,x:0,y:16,opacity:100},
  score:{scale:108,x:0,y:-3,opacity:100}
})
