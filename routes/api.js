const express = require('express');
const router = express.Router();
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const Post = require('../models/Post');
const User = require('../models/User');

// --- Cloudinary Config ---
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// --- Multer Config ---
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// --- POST /upload (Upload media to Cloudinary) ---
router.post('/upload', upload.single('media'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  // Determine resource type based on mimetype
  let resourceType = 'auto';
  if (req.file.mimetype.startsWith('audio/')) {
    resourceType = 'video'; // Cloudinary treats audio as video for resource_type
  } else if (req.file.mimetype.startsWith('image/')) {
    resourceType = 'image';
  }

  const uploadStream = cloudinary.uploader.upload_stream(
    { resource_type: resourceType, folder: 'mini-social' },
    (error, result) => {
      if (error) {
        console.error('Cloudinary Upload Error:', error);
        return res.status(500).json({ error: 'Failed to upload media' });
      }
      res.json({ url: result.secure_url });
    }
  );

  uploadStream.end(req.file.buffer);
});

// --- POST /posts (Create a new post) ---
router.post('/posts', async (req, res) => {
  try {
    const { username, imageUrl, audioUrl, caption } = req.body;
    if (!username || !imageUrl) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const newPost = new Post({ username, imageUrl, audioUrl, caption });
    await newPost.save();
    
    // Ensure user exists in our DB to track them (Optional but good for relationships later)
    await User.findOneAndUpdate({ username }, { username }, { upsert: true });

    res.status(201).json(newPost);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// --- GET /posts (Fetch all posts) ---
router.get('/posts', async (req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 });
    res.json(posts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// --- POST /posts/:id/like (Toggle like) ---
router.post('/posts/:id/like', async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: 'Username required' });

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const index = post.likes.indexOf(username);
    if (index === -1) {
      // Not liked yet, add like
      post.likes.push(username);
    } else {
      // Already liked, remove like
      post.likes.splice(index, 1);
    }

    await post.save();
    res.json({ likes: post.likes });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// --- POST /posts/:id/comment (Add comment) ---
router.post('/posts/:id/comment', async (req, res) => {
  try {
    const { username, text } = req.body;
    if (!username || !text) return res.status(400).json({ error: 'Username and text required' });

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const newComment = { username, text };
    post.comments.push(newComment);
    await post.save();

    res.json(post.comments);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// --- POST /follow/:userName (Toggle follow user) ---
router.post('/follow/:userName', async (req, res) => {
  try {
    const targetUsername = req.params.userName;
    const { currentUser } = req.body; // The user who is doing the following

    if (!currentUser) return res.status(400).json({ error: 'Current user required' });
    if (currentUser === targetUsername) return res.status(400).json({ error: 'Cannot follow yourself' });

    // Find or create both users
    let follower = await User.findOne({ username: currentUser });
    if (!follower) {
      follower = new User({ username: currentUser });
      await follower.save();
    }

    let target = await User.findOne({ username: targetUsername });
    if (!target) {
      target = new User({ username: targetUsername });
      await target.save();
    }

    const isFollowing = follower.following.includes(targetUsername);

    if (isFollowing) {
      // Unfollow
      follower.following = follower.following.filter(name => name !== targetUsername);
      target.followers = target.followers.filter(name => name !== currentUser);
    } else {
      // Follow
      follower.following.push(targetUsername);
      target.followers.push(currentUser);
    }

    await follower.save();
    await target.save();

    res.json({ 
      following: follower.following, 
      isFollowing: !isFollowing 
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// --- GET /user/:userName (Get user profile data - useful for frontend) ---
router.get('/user/:userName', async (req, res) => {
    try {
        const user = await User.findOne({ username: req.params.userName });
        if(!user) {
            return res.json({ username: req.params.userName, followers: [], following: [] });
        }
        res.json(user);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
