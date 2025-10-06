import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },
    message: { 
      type: String, 
      required: true 
    },
    type: { 
      type: String, 
      enum: ["new_post", "system", "alert"], 
      default: "new_post" 
    },
    postId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Post" 
    },
    read: { 
      type: Boolean, 
      default: false 
    },
    data: { 
      type: Object 
    } // for additional data
  },
  { timestamps: true }
);

// Index for better performance
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export default mongoose.model("Notification", notificationSchema);