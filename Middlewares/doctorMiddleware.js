import jwt from 'jsonwebtoken';

const doctorMiddleware = async(req,res,next) => {
    try {
        const token = req.headers.authorization?.split(" ")[1];
        if(!token){
            return res.status(401).json({success:false,message:"Doctor Authorization Token Is Required"})
        }
        const decoded = jwt.verify(token,process.env.JWT_SECRET);
        if(decoded.role !== "Doctor"){
            return res.status(403).json({success:false,message:"Doctor Access Required"})
        }
        req.doctorId = decoded.doctorId;
        req.doctorEmail = decoded.email;
        req.doctorRole = decoded.role;
        next();
    } catch (error) {
        console.log(error);
        return res.status(401).json({success:false,message:"Invalid Token"})
    }
}

export default doctorMiddleware;