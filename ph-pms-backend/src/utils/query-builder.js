export function cleanQuery(q,allowed=[]){const out={}; for(const k of allowed) if(q[k]!==undefined&&q[k]!=='' ) out[k]=q[k]; return out}
