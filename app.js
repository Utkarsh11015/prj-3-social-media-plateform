// --- Constants & Variables ---
const API_URL = 'https://socialmedia-backend-ex41.onrender.com'; // Remember to change to Render URL when deploying
let currentUser = localStorage.getItem('username');
let userFollowing = [];

// --- DOM Elements ---
const authOverlay = document.getElementById('auth-overlay');
const appContainer = document.getElementById('app-container');
const loginForm = document.getElementById('login-form');
const usernameInput = document.getElementById('username-input');
const displayUsername = document.getElementById('display-username');
const logoutBtn = document.getElementById('logout-btn');

const uploadForm = document.getElementById('upload-form');
const imageInput = document.getElementById('image-input');
const audioInput = document.getElementById('audio-input');
const imageNameDisplay = document.getElementById('image-name-display');
const audioNameDisplay = document.getElementById('audio-name-display');
const mediaPreview = document.getElementById('media-preview');
const captionInput = document.getElementById('caption-input');
const submitPostBtn = document.getElementById('submit-post-btn');
const uploadStatus = document.getElementById('upload-status');

const feedContainer = document.getElementById('feed-container');
const postTemplate = document.getElementById('post-template');

// --- Initialization ---
function init() {
    if (currentUser) {
        showApp();
        fetchUserProfile();
        loadPosts();
    } else {
        authOverlay.classList.remove('hidden');
        appContainer.classList.add('hidden');
    }
}

// --- Auth Handling ---
loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = usernameInput.value.trim();
    if (name) {
        currentUser = name;
        localStorage.setItem('username', name);
        showApp();
        fetchUserProfile();
        loadPosts();
    }
});

logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('username');
    currentUser = null;
    authOverlay.classList.remove('hidden');
    appContainer.classList.add('hidden');
    usernameInput.value = '';
});

function showApp() {
    authOverlay.classList.add('hidden');
    appContainer.classList.remove('hidden');
    displayUsername.textContent = currentUser;
}

// --- Fetch User Profile (for following logic) ---
async function fetchUserProfile() {
    try {
        const res = await fetch(`${API_URL}/user/${currentUser}`);
        if(res.ok) {
            const data = await res.json();
            userFollowing = data.following || [];
        }
    } catch(err) {
        console.error("Error fetching profile", err);
    }
}

// --- Upload Handling ---
function updatePreview() {
    mediaPreview.innerHTML = '';
    const imgFile = imageInput.files[0];
    const audioFile = audioInput.files[0];

    if (imgFile || audioFile) {
        mediaPreview.classList.remove('hidden');
    } else {
        mediaPreview.classList.add('hidden');
    }

    if (imgFile) {
        const img = document.createElement('img');
        img.src = URL.createObjectURL(imgFile);
        mediaPreview.appendChild(img);
        submitPostBtn.disabled = false;
    } else {
        submitPostBtn.disabled = true;
    }

    if (audioFile) {
        if (imgFile) {
            // Overlay mute button on image preview
            const muteBtn = document.createElement('button');
            muteBtn.className = 'mute-btn';
            muteBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
            mediaPreview.appendChild(muteBtn);
        } else {
            // Just show the audio icon if no image yet
            const audioIndicator = document.createElement('div');
            audioIndicator.innerHTML = '<i class="fa-solid fa-music"></i> Song selected';
            audioIndicator.style.padding = '10px';
            mediaPreview.appendChild(audioIndicator);
        }
    }
}

imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        imageNameDisplay.textContent = file.name;
    } else {
        imageNameDisplay.textContent = '';
    }
    updatePreview();
});

audioInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        audioNameDisplay.textContent = file.name;
    } else {
        audioNameDisplay.textContent = '';
    }
    updatePreview();
});

// Helper to upload a single file
async function uploadFile(file) {
    const formData = new FormData();
    formData.append('media', file);

    const uploadRes = await fetch(`${API_URL}/upload`, {
        method: 'POST',
        body: formData
    });

    if (!uploadRes.ok) throw new Error('Failed to upload media');
    const uploadData = await uploadRes.json();
    return uploadData.url;
}

uploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const imgFile = imageInput.files[0];
    const audioFile = audioInput.files[0];
    const caption = captionInput.value.trim();
    
    if (!imgFile) return;

    if (imgFile.size > 5 * 1024 * 1024 || (audioFile && audioFile.size > 5 * 1024 * 1024)) {
        showStatus('File size must be less than 5MB', 'error');
        return;
    }

    submitPostBtn.disabled = true;
    
    try {
        let imageUrl = null;
        let audioUrl = null;

        // 1. Upload Audio if exists
        if (audioFile) {
            showStatus('Uploading song...', 'loading');
            audioUrl = await uploadFile(audioFile);
        }

        // 2. Upload Image
        showStatus('Uploading photo...', 'loading');
        imageUrl = await uploadFile(imgFile);

        // 3. Create Post
        showStatus('Creating post...', 'loading');
        const postRes = await fetch(`${API_URL}/posts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: currentUser,
                imageUrl,
                audioUrl,
                caption
            })
        });

        if (!postRes.ok) throw new Error('Failed to create post');
        
        showStatus('Post created successfully!', 'success');
        
        // Reset form
        uploadForm.reset();
        mediaPreview.innerHTML = '';
        mediaPreview.classList.add('hidden');
        imageNameDisplay.textContent = '';
        audioNameDisplay.textContent = '';
        
        // Reload posts
        setTimeout(() => {
            showStatus('', '');
            loadPosts();
        }, 2000);

    } catch (error) {
        console.error(error);
        showStatus(error.message, 'error');
        submitPostBtn.disabled = false;
    }
});

function showStatus(msg, type) {
    uploadStatus.textContent = msg;
    uploadStatus.className = 'status-msg';
    if (type) uploadStatus.classList.add(`status-${type}`);
}

// --- Formatter ---
function formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
    return num.toString();
}

// --- Feed & Interaction Handling ---
async function loadPosts() {
    feedContainer.innerHTML = '<div class="loading-spinner"><i class="fa-solid fa-circle-notch fa-spin"></i> Loading posts...</div>';
    try {
        const res = await fetch(`${API_URL}/posts`);
        const posts = await res.json();
        
        feedContainer.innerHTML = '';
        if (posts.length === 0) {
            feedContainer.innerHTML = '<p style="text-align:center; color:var(--text-muted)">No posts yet. Be the first to share!</p>';
            return;
        }

        posts.forEach(post => {
            const postElement = createPostElement(post);
            feedContainer.appendChild(postElement);
        });
    } catch (error) {
        console.error('Error loading posts:', error);
        feedContainer.innerHTML = '<p class="status-error" style="text-align:center">Error loading posts.</p>';
    }
}

function createPostElement(post) {
    const template = postTemplate.content.cloneNode(true);
    const article = template.querySelector('article');
    article.dataset.id = post._id;

    // Header
    template.querySelector('.post-username').textContent = post.username;
    
    const followBtn = template.querySelector('.btn-follow');
    if (post.username === currentUser) {
        followBtn.style.display = 'none'; // Can't follow self
    } else {
        if(userFollowing.includes(post.username)) {
            followBtn.textContent = 'Following';
            followBtn.classList.add('following');
        }
        followBtn.addEventListener('click', () => handleFollow(post.username, followBtn));
    }

    // Media
    const mediaContainer = template.querySelector('.post-media-container');
    const muteBtn = template.querySelector('.mute-btn');
    
    if (post.imageUrl) {
        const img = document.createElement('img');
        img.src = post.imageUrl;
        img.loading = 'lazy';
        mediaContainer.insertBefore(img, muteBtn); // Insert before mute button
    }
    
    // Hidden Audio Element & Mute Logic
    if (post.audioUrl) {
        muteBtn.classList.remove('hidden');
        const audio = document.createElement('audio');
        audio.src = post.audioUrl;
        audio.loop = true;
        
        // Start muted by default to allow autoplay visually, but browsers require user interaction.
        // We will just let the user click the unmute button to start playing.
        let isPlaying = false;
        
        muteBtn.addEventListener('click', () => {
            if (audio.paused) {
                audio.play();
                muteBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
            } else {
                if(audio.muted) {
                    audio.muted = false;
                    muteBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
                } else {
                    audio.muted = true;
                    muteBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
                }
            }
        });
        mediaContainer.appendChild(audio);
    }

    // Actions
    const likeBtn = template.querySelector('.btn-like');
    const likeCountSpan = template.querySelector('.like-count');
    
    if (post.likes.includes(currentUser)) {
        likeBtn.classList.add('liked');
        likeBtn.classList.remove('fa-regular');
        likeBtn.classList.add('fa-solid');
    }

    likeCountSpan.textContent = formatNumber(post.likes.length);
    
    likeBtn.addEventListener('click', () => handleLike(post._id, likeBtn, likeCountSpan, post));

    // Comments count
    const commentCountSpan = template.querySelector('.comment-count');
    commentCountSpan.textContent = formatNumber(post.comments.length);

    // Caption
    template.querySelector('.post-caption-username').textContent = post.username;
    template.querySelector('.post-caption').textContent = post.caption;

    // Comments List
    const commentsList = template.querySelector('.comments-list');
    renderComments(post.comments, commentsList);

    const commentForm = template.querySelector('.comment-form');
    const commentInput = template.querySelector('.comment-input');
    
    commentForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = commentInput.value.trim();
        if (text) {
            handleComment(post._id, text, commentsList, commentCountSpan);
            commentInput.value = '';
        }
    });

    return article;
}

async function handleLike(postId, btnEl, countEl, postData) {
    try {
        // Optimistic UI update
        const isLiked = btnEl.classList.contains('liked');
        let currentCount = parseInt(countEl.textContent.replace(/k/g, '000').replace(/M/g, '000000')) || postData.likes.length;
        
        btnEl.classList.add('animate');
        setTimeout(() => btnEl.classList.remove('animate'), 500);

        if (isLiked) {
            btnEl.classList.remove('liked');
            btnEl.classList.remove('fa-solid');
            btnEl.classList.add('fa-regular');
            countEl.textContent = formatNumber(Math.max(0, currentCount - 1));
            postData.likes = postData.likes.filter(u => u !== currentUser);
        } else {
            btnEl.classList.add('liked');
            btnEl.classList.remove('fa-regular');
            btnEl.classList.add('fa-solid');
            countEl.textContent = formatNumber(currentCount + 1);
            postData.likes.push(currentUser);
        }

        // Backend call
        const res = await fetch(`${API_URL}/posts/${postId}/like`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: currentUser })
        });
        
        if (!res.ok) throw new Error('Failed to like post');
        
        // Sync with actual DB count
        const data = await res.json();
        postData.likes = data.likes;
        countEl.textContent = formatNumber(data.likes.length);

    } catch (error) {
        console.error(error);
    }
}

async function handleComment(postId, text, listEl, countEl) {
    try {
        // Optimistic UI
        const tempComment = { username: currentUser, text: text };
        appendComment(tempComment, listEl);
        
        // Scroll to bottom of comments
        listEl.scrollTop = listEl.scrollHeight;

        let currentCount = parseInt(countEl.textContent.replace(/k/g, '000').replace(/M/g, '000000')) || 0;
        countEl.textContent = formatNumber(currentCount + 1);

        // Backend call
        const res = await fetch(`${API_URL}/posts/${postId}/comment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: currentUser, text })
        });

        if (!res.ok) throw new Error('Failed to post comment');

    } catch (error) {
        console.error(error);
        alert('Failed to post comment');
    }
}

function renderComments(comments, listEl) {
    listEl.innerHTML = '';
    comments.forEach(c => appendComment(c, listEl));
}

function appendComment(comment, listEl) {
    const div = document.createElement('div');
    div.className = 'comment';
    div.innerHTML = `<span>${comment.username}</span> ${comment.text}`;
    listEl.appendChild(div);
}

async function handleFollow(targetUser, btnEl) {
    try {
        const isFollowing = btnEl.classList.contains('following');
        
        // Optimistic
        if (isFollowing) {
            btnEl.textContent = 'Follow';
            btnEl.classList.remove('following');
            userFollowing = userFollowing.filter(u => u !== targetUser);
        } else {
            btnEl.textContent = 'Following';
            btnEl.classList.add('following');
            userFollowing.push(targetUser);
        }

        const res = await fetch(`${API_URL}/follow/${targetUser}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ currentUser })
        });

        if (!res.ok) throw new Error('Failed to toggle follow');
        
    } catch(err) {
        console.error(err);
    }
}

// Start
init();
