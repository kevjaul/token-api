const mongoose = require('mongoose');

const appSchema = new mongoose.Schema({
  name: { type: String, required: true },
  apiKey: { type: String, required: true },
  max_token_value: { type: Number, default: 15 },
  min_token_value: { type: Number, default: 0 },
  token_regeneration_time: {
    days: { type: Number, default: 1 },
    hours: { type: Number, default: 12 },
    mins: { type: Number, default: 0 }
  }
});

module.exports = mongoose.model('App', appSchema);
