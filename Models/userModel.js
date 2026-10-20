import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
    name:{type:String,required:true,trim:true},
    email:{type:String,required:true,unique:true,lowercase:true,trim:true},
    password:{type:String,required:true},
    image:{type:String,default:""},
    phone:{type:String,required:true},
    address:{type:Object,default:{line1:"",line2:""}},
    gender:{type:String,default:"Not Selected"},
    dob:{type:String,default:"Not Selected"},
    role:{type:String,enum:["Admin","Doctor","Patient"],default:"Patient"},
    resetAllowed:{type:Boolean,default:false},
    resetOtp:{type:String,default:""},
    resetOtpExpires:{type:Date,default:null},
    resetVerified:{type:Boolean,default:false}
},{timestamps:true})

const userModel = mongoose.models.user || mongoose.model("user",userSchema);
export default userModel;