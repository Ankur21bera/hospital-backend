import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema({
    email:{type:String,required:[true,"Admin Email Is Required"],unique:true,lowercase:true,trim:true},
    password:{type:String,required:[true,"Admin Password Is Required"]},
    resetOtp:{type:String,default:null},
    resetOtpExpiry:{type:Date,default:null},
    otpVerified:{type:Boolean,default:false}
},{timestamps:true})

const adminModel = mongoose.models.admin || mongoose.model("admin",adminSchema);

export default adminModel;