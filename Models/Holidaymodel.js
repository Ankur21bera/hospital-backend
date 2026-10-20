import mongoose from 'mongoose';

const holidaySchema = new mongoose.Schema({
    date:{type:String,required:true,unique:true,trim:true},
    reason:{type:String,default:"Holiday",trim:true}
},{timestamps:true})

const holidayModel = mongoose.models.holiday || mongoose.model("holiday",holidaySchema);

export default holidayModel;
