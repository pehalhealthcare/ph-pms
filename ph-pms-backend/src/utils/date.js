export const startOfDay=d=>{const x=new Date(d);x.setHours(0,0,0,0);return x}; export const endOfDay=d=>{const x=new Date(d);x.setHours(23,59,59,999);return x};
