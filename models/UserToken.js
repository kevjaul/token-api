const mongoose = require('mongoose');

const userTokenSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  tokens: { type: Number, default: 0 },
  linkedApp: { type: String, required: true },
});

module.exports = mongoose.model('UserToken', userTokenSchema);
