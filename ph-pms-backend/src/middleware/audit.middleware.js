export function auditContext(req,res,next){req.audit={actorId:req.user?._id,ip:req.ip,userAgent:req.get('user-agent'),requestId:req.id};next()}
