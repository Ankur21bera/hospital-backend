import mongoose from "mongoose";

const contactSchema = new mongoose.Schema({
    name:{type:String,required:true,trim:true},
    email:{type:String,required:true,trim:true,lowercase:true},
    phone:{type:String,required:true,trim:true},
    question:{type:String,default:"",trim:true},
    jobType:{type:String,default:"",trim:true},
    resume:{type:String,default:""},
    resumeName:{type:String,default:""},
    resumePublicId:{type:String,default:""},
    type:{type:String,enum:["enquiry","career"],required:true},
    status:{type:String,enum:["new","connected","closed","pending","shortlisted","rejected"],default:"new"}
},{timestamps:true});

const contactModel = mongoose.models.contact || mongoose.model("contact",contactSchema);
export default contactModel;