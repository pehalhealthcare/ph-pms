import app from './app.js'; import {env} from './config/env.js';
 import {connectDatabase} from './config/database.js'; 
 import {connectRedis} from './config/redis.js'; 
 import {logger} from './config/logger.js'; 
 await connectDatabase(); await connectRedis(); const server=app.listen(env.PORT,()=>logger.info({port:env.PORT},'PH-PMS API started')); const shutdown=async(sig)=>{logger.info(sig,'shutdown'); server.close(()=>process.exit(0))}; process.on('SIGINT',()=>shutdown('SIGINT')); process.on('SIGTERM',()=>shutdown('SIGTERM'));
