import mongoose from 'mongoose';

const leaveSchema = new mongoose.Schema({
    doctorId:{type:String,required:true,trim:true},
    doctorName:{type:String,required:true,trim:true},
    doctorEmail:{type:String,required:true,lowercase:true,trim:true},
    leaveType:{type:String,enum:["Casual Leave","Sick Leave","Emergency Leave","Personal Leave","Other"],required:true},
    startDate:{type:String,required:true},
    endDate:{type:String,required:true},
    reason:{type:String,required:true,trim:true},
    status:{type:String,enum:["Pending","Approved","Rejected","Cancelled"],default:"Pending"},
    adminRemark:{type:String,default:"",trim:true},
    appliedAt:{type:Date,default:Date.now},
    approvedAt:{type:Date,default:null},
    rejectedAt:{type:Date,default:null},
    cancelledAt:{type:Date,default:null},
    approvedBy:{type:String,default:""}
},{timestamps:true});

const leaveModel = mongoose.models.leave || mongoose.model("leave",leaveSchema);
export default leaveModel;