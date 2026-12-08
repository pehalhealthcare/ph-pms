export function projectScope(req,res,next){req.projectId=req.params.projectId||req.body.projectId||req.query.projectId; next()}
