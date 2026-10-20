import jwt from 'jsonwebtoken';

const adminMiddleware = async(req,res,next)=>{
    try {
        const authHeader = req.headers.authorization;
        if(!authHeader){
            return res.status(401).json({success:false,message:"Authorization Token Is Required"})
        }
        if(!authHeader.startsWith("Bearer ")){
            return res.status(401).json({success:false,message:"Invalid Authorization Format"})
        }
        const token = authHeader.split(" ")[1];
        if(!token){
            return res.status(401).json({success:false,message:"Token Is Required"})
        }
        const decoded = jwt.verify(token,process.env.JWT_SECRET);
        if(decoded.role !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        req.adminId = decoded.id;
        req.adminEmail = decoded.email;
        req.adminRole = decoded.role;
        next();
    } catch (error) {
        console.log(error);
        if(error.name === "JsonWebTokenError"){
            return res.status(401).json({success:false,message:"Invalid Token"})
        }
        if(error.name === "TokenExpiredError"){
            return res.status(401).json({success:false,message:"Token Has Expired Please Login Again"})
        }
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export default adminMiddleware;