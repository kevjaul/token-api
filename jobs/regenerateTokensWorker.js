require('dotenv').config();
const { workerData } = require('worker_threads');
const { regenerateTokens } = require('../middleware/manageDatas.js');
const mongoose = require('mongoose');
const App = require('../models/App.js');

(async () => {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/tokenAPI';
    await mongoose.connect(mongoUri);
    if (mongoose.connection.readyState !== 1) {
      throw new Error('Mongoose connection failed');
    }
    const app = await App.findOne({ name: workerData.appName }).exec();
    if (app) {
      await regenerateTokens(app, workerData.amount || 1);
      console.log(`Automatic tokens regeneration for ${workerData.appName} app`);
    }
  } catch (e) {
    console.error('Error in Bree job:', e);
  } finally {
    await mongoose.disconnect();
  }
})();
