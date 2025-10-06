import express from "express";
import multer from "multer";
import { 
  createPost, 
  getPosts, 
  updatePost, 
  deletePost, 
  searchPosts 
} from "../controllers/postController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
const upload = multer({ dest: "uploads/" }); // temp folder

router.post("/", protect, upload.single("file"), createPost);
router.get("/", protect, getPosts);
router.get("/search", protect, searchPosts);
router.put("/:id", protect, upload.single("file"), updatePost); // ✅ Update route
router.delete("/:id", protect, deletePost);

export default router;