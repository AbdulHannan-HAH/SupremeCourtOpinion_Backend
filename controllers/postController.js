// controllers/postController.js
import Post from "../models/Post.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";

export const createPost = async (req, res) => {
  try {
    let fileUrl = null;
    let fileType = null;
    let fileName = null;

    if (req.file) {
      const isPDF = req.file.mimetype.includes("pdf");

      // Upload file to Cloudinary
      const result = await cloudinary.uploader.upload(req.file.path, {
        resource_type: isPDF ? "raw" : "auto",
        folder: "supreme-court-posts",
        use_filename: true,
        unique_filename: false
      });

      if (isPDF) {
        // ✅ PDF ke liye direct URL use karein with proper content disposition
        fileUrl = result.secure_url;
        
        // Alternative: Agar Cloudinary PDF preview chahiye
        // fileUrl = cloudinary.url(result.public_id, {
        //   resource_type: "raw",
        //   secure: true,
        //   flags: "attachment" // ya "inline" based on requirement
        // });
      } else {
        fileUrl = result.secure_url;
      }

      fileType = req.file.mimetype;
      fileName = req.file.originalname;
    }

    const post = new Post({
      text: req.body.text,
      fileUrl,
      fileType,
      fileName,
      createdBy: req.user.id,
    });

    await post.save();
    
    // Populate for notification
    await post.populate("createdBy", "username role");

    // ✅ Send notifications to all users
    await sendNewPostNotification(post, req.app.get("io"));

    res.status(201).json({ message: "✅ Post created successfully!", post });
  } catch (error) {
    console.error("Create post error:", error);
    res.status(500).json({ message: "❌ Error creating post", error: error.message });
  }
};

// ✅ Function to send notifications for new post
const sendNewPostNotification = async (post, io) => {
  try {
    // Get all users except the post creator
    const users = await User.find({ _id: { $ne: post.createdBy._id } }).select("_id username");
    
    const notificationMessage = `📢 New post by ${post.createdBy.username}: ${post.text ? post.text.substring(0, 50) + (post.text.length > 50 ? '...' : '') : 'New file uploaded'}`;

    // Create notifications for all users
    const notifications = users.map(user => ({
      userId: user._id,
      message: notificationMessage,
      type: "new_post",
      postId: post._id,
      data: {
        postId: post._id,
        createdBy: post.createdBy.username,
        hasFile: !!post.fileUrl,
        fileType: post.fileType,
        text: post.text
      }
    }));

    await Notification.insertMany(notifications);

    // Send real-time notifications to online users
    if (io) {
      users.forEach(user => {
        io.emit("new_notification", {
          _id: Date.now().toString(), // temporary ID for frontend
          userId: user._id,
          message: notificationMessage,
          type: "new_post",
          postId: post._id,
          read: false,
          data: {
            postId: post._id,
            createdBy: post.createdBy.username,
            hasFile: !!post.fileUrl,
            fileType: post.fileType,
            text: post.text
          },
          createdAt: new Date()
        });
      });
    }

    console.log(`📨 Notifications sent to ${users.length} users`);
  } catch (error) {
    console.error("Error sending notifications:", error);
  }
};

// ✅ Get all posts with optional search
export const getPosts = async (req, res) => {
  try {
    const { search } = req.query;
    let filter = {};

    if (search && search.trim() !== "") {
      filter = {
        $or: [
          { text: { $regex: search, $options: "i" } },
          { fileName: { $regex: search, $options: "i" } }
        ]
      };
    }

    const posts = await Post.find(filter)
      .populate("createdBy", "username role")
      .sort({ createdAt: -1 });
    
    res.json(posts);
  } catch (error) {
    console.error("Get posts error:", error);
    res.status(500).json({ message: "Error fetching posts", error: error.message });
  }
};

// ✅ Update post
export const updatePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ message: "❌ Post not found" });
    }

    // Check if user is the creator of the post
    if (post.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: "❌ Not authorized to edit this post" });
    }

    let updateData = {
      text: req.body.text
    };

    // If new file is uploaded
    if (req.file) {
      const isPDF = req.file.mimetype.includes("pdf");

      // Delete old file from Cloudinary if exists
      if (post.fileUrl) {
        try {
          const publicId = post.fileUrl.split('/').pop().split('.')[0];
          await cloudinary.uploader.destroy(publicId, {
            resource_type: isPDF ? "raw" : "image"
          });
        } catch (cloudinaryError) {
          console.error("Cloudinary delete error:", cloudinaryError);
        }
      }

      // Upload new file
      const result = await cloudinary.uploader.upload(req.file.path, {
        resource_type: isPDF ? "raw" : "auto",
        folder: "supreme-court-posts",
        use_filename: true,
        unique_filename: false
      });

      if (isPDF) {
        // ✅ PDF ke liye direct URL
        updateData.fileUrl = result.secure_url;
      } else {
        updateData.fileUrl = result.secure_url;
      }

      updateData.fileType = req.file.mimetype;
      updateData.fileName = req.file.originalname;
    }

    // If user wants to remove existing file
    if (req.body.removeFile === "true") {
      if (post.fileUrl) {
        try {
          const publicId = post.fileUrl.split('/').pop().split('.')[0];
          const isPDF = post.fileType?.includes("pdf");
          await cloudinary.uploader.destroy(publicId, {
            resource_type: isPDF ? "raw" : "image"
          });
        } catch (cloudinaryError) {
          console.error("Cloudinary delete error:", cloudinaryError);
        }
      }
      updateData.fileUrl = null;
      updateData.fileType = null;
      updateData.fileName = null;
    }

    const updatedPost = await Post.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate("createdBy", "username role");

    res.json({ message: "✅ Post updated successfully!", post: updatedPost });
  } catch (error) {
    console.error("Update post error:", error);
    res.status(500).json({ message: "❌ Error updating post", error: error.message });
  }
};

// ✅ Delete post
export const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ message: "❌ Post not found" });
    }

    if (post.createdBy.toString() !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ message: "❌ Not authorized to delete this post" });
    }

    if (post.fileUrl) {
      try {
        const publicId = post.fileUrl.split('/').pop().split('.')[0];
        const isPDF = post.fileType?.includes("pdf");
        await cloudinary.uploader.destroy(publicId, {
          resource_type: isPDF ? "raw" : "image"
        });
      } catch (cloudinaryError) {
        console.error("Cloudinary delete error:", cloudinaryError);
      }
    }

    await Post.findByIdAndDelete(req.params.id);
    res.json({ message: "✅ Post deleted successfully" });
  } catch (error) {
    console.error("Delete post error:", error);
    res.status(500).json({ message: "❌ Error deleting post", error: error.message });
  }
};

// ✅ Search posts
export const searchPosts = async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q || q.trim() === "") {
      return res.status(400).json({ message: "Search query is required" });
    }

    const posts = await Post.find({
      $or: [
        { text: { $regex: q, $options: "i" } },
        { fileName: { $regex: q, $options: "i" } }
      ]
    })
      .populate("createdBy", "username role")
      .sort({ createdAt: -1 });

    res.json({
      message: `Found ${posts.length} posts matching "${q}"`,
      results: posts
    });
  } catch (error) {
    console.error("Search posts error:", error);
    res.status(500).json({ message: "Error searching posts", error: error.message });
  }
};