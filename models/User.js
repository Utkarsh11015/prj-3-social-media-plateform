const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true
  },
  followers: {
    type: [String], // Array of usernames
    default: []
  },
  following: {
    type: [String], // Array of usernames
    default: []
  }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
