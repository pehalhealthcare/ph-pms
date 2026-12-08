const r=await fetch('http://localhost:5000/health'); console.log(await r.text()); process.exit(r.ok?0:1);
