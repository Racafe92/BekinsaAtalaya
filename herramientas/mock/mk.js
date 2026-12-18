export function mk(name='m'){
  const store={};
  const f=function(){};
  const p=new Proxy(f,{
    get(t,k){ if(k===Symbol.toPrimitive) return ()=>0; if(k==='then') return undefined; if(k===Symbol.iterator) return function*(){}; if(k in store) return store[k]; if(k==='length') return 0; const v=mk(name+'.'+String(k)); store[k]=v; return v;},
    set(t,k,v){store[k]=v;return true;},
    apply(){return mk(name+'()');},
    construct(){return mk('new '+name);},
    has(){return true;}
  });
  return p;
}
