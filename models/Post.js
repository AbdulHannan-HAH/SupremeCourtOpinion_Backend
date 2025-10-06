import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
  {
    text: { type: String, required: false },
    fileUrl: { type: String, required: false },
    fileType: { type: String, required: false }, // image/pdf/docx etc
    fileName: { type: String, required: false }, // ✅ New field for file name
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// ✅ Search indexing for better performance
postSchema.index({ text: "text", fileName: "text" });

export default mongoose.model("Post", postSchema);