// Best-effort, per-instance limiter. The database function applies the shared limit.
module.exports=function createLimiter({limit,windowMs,maxKeys=5000}){
  const hits=new Map();
  return function allow(key,now=Date.now()){
    const entry=hits.get(key);
    if(!entry||now-entry.start>=windowMs){
      if(hits.size>=maxKeys)for(const [k,v] of hits)if(now-v.start>=windowMs||hits.size>=maxKeys)hits.delete(k);
      hits.set(key,{start:now,count:1});return true;
    }
    entry.count+=1;return entry.count<=limit;
  };
};
