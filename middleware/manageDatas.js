const UserToken = require('../models/UserToken');
const App = require('../models/App');
const schedule = require('node-schedule');
const Bree = require('bree');
const path = require('path');

async function regenerateTokens(appData, amount = 1) {
  try {
    const maxTokens = appData.max_token_value;
    const appUsers = await UserToken.find({ linkedApp: appData.name }).exec();
    for(const user of appUsers) {
      user.tokens = Math.min(user.tokens + amount, maxTokens);
      await user.save();
    }  
  } catch (e) {
    console.error('Error during token regeneration', e);
  }
};

const bree = new Bree({ jobs: [], logger: false });

async function startAllJobs() {
  const apps = await App.find().exec();
  const jobs = apps.map(app => {
    const jobDays = app.token_regeneration_time.days;
    const jobHours = app.token_regeneration_time.hours;
    const jobMins = app.token_regeneration_time.mins;
    const interval = ((jobDays * 24 + jobHours) * 60 + jobMins) * 60 * 1000;
    return {
      name: `regen-${app.name}`,
      path: path.join(__dirname, '../jobs/regenerateTokensWorker.js'),
      timeout: interval,
      interval: interval,
      worker: {
        workerData: {
          appName: app.name,
          amount: 1
        }
      }
    };
  });
  for (const job of jobs) {
    bree.add(job);
  }
  bree.start();
  console.log(`Bree a démarré ${jobs.length} jobs pour la régénération automatique`);
}

module.exports = {
  regenerateTokens,startAllJobs, bree
};
