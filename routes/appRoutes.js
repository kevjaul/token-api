const express = require('express');
const router = express.Router();
const App = require('../models/App.js');
const requireAdminApiKey = require('../middleware/adminApiKeyMiddleware');
const {bree} = require('../middleware/manageDatas');
const path = require('path');

/**
 * @swagger
 * tags:
 *   name: Applications
 *   description: Gestion des applications
 */

/**
 * @swagger
 * /api/apps/register:
 *   post:
 *     summary: Enregistre une nouvelle application et génère une clé API.
 *     tags: [Applications]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 description: Nom de l'application
 *                 default: myAppName
 *               max_token_value:
 *                 type: integer
 *                 default: 15
 *                 description: Nombre maximum de tokens atteignable (optionel)
 *               min_token_value:
 *                 type: integer
 *                 default: 0
 *                 description: Nombre minimum de tokens atteignable (optionel)
 *               token_regeneration_time:
 *                 type: object
 *                 description: Interval de régénération des tokens
 *                 default:
 *                   days: 1
 *                   hours: 12
 *                   mins: 0
 *                 properties:
 *                   days:
 *                     type: integer
 *                     minimum: 0
 *                     default: 1
 *                   hours:
 *                     type: integer
 *                     minimum: 0
 *                     maximum: 23
 *                     default: 12
 *                   mins:
 *                     type: integer
 *                     minimum: 0
 *                     maximum: 59
 *                     default: 0
 *     responses:
 *       201:
 *         description: Application enregistrée
 *       500:
 *         description: Erreur du serveur
 */
router.post('/register', async (req, res) => {
  const {
    name,
    max_token_value = 15,
    min_token_value = 0,
    token_regeneration_time = {}
  } = req.body;

  const {
    days = 1,
    hours = 12,
    mins = 0
  } = token_regeneration_time;

  if (!name || typeof name !== 'string') {
    return res.status(400).send({ error: 'Le champ name est requis et doit être une chaîne de caractères' });
  }
  if (name === 'myAppName') {
    return res.status(400).send({ error: 'Le nom "myAppName" est la valeur par défaut et est donc interdite' });
  }

  if (
    typeof max_token_value !== 'number' ||
    typeof min_token_value !== 'number' ||
    typeof days !== 'number' ||
    typeof hours !== 'number' ||
    typeof mins !== 'number' ||
    hours < 0 || hours > 23 ||
    mins < 0 || mins > 59 ||
    days < 0
  ) {
    return res.status(400).send({ error: 'Paramètres de token invalides' });
  }
  try {

    const existingApp = await App.findOne({ name });
    if (existingApp) {
      return res.status(409).send({ error: 'Une application avec ce nom existe déjà' });
    }

    const apiKey = require('crypto').randomBytes(32).toString('hex');
    const newApp = new App({
        name,
        apiKey,
        max_token_value,
        min_token_value,
        token_regeneration_time: { days, hours, mins }
    });
    await newApp.save();
    const interval = ((newApp.token_regeneration_time.days * 24 + newApp.token_regeneration_time.hours) * 60 + newApp.token_regeneration_time.mins) * 60 * 1000;
    let baseName = `regen-${newApp.name}`;
    let jobName = baseName;
    let index = 1;
    while (bree.config.jobs.some((j) => j.name === jobName)) {
      jobName = `${baseName}(${index++})`;
    }
    await bree.add({
      name: jobName,
      path: path.join(__dirname, '../jobs/regenerateTokensWorker.js'),
      timeout: interval,
      interval: interval,
      worker: {
        workerData: {
          appName: newApp.name,
          amount: 1
        }
      }
    });
    console.log(`Bree a démarré un nouveau job : ${jobName}`);
    await bree.start(jobName);
    res.status(201).send({ message: 'App registered', apiKey });
  } catch (err) {
    console.log(err);
    res.status(500).send({ error: 'Server error',detail:err });
  }
});

/**
 * @swagger
 * /api/apps/list:
 *   get:
 *     summary: Liste toutes les applications enregistrées.
 *     description: Cette route nécessite une clé API d'administration fournie via l'en-tête `X-API-KEY`.
 *     tags: [Applications]
 *     parameters:
 *       - in: header
 *         name: X-API-KEY
 *         required: true
 *         schema:
 *           type: string
 *         description: Clé API d’administration (doit correspondre à ADMIN_API_KEY)
 *     responses:
 *       200:
 *         description: Listes des applications
 *       500:
 *         description: Erreur du serveur
 */
router.get('/list', requireAdminApiKey, async (req, res) => {
  try {
    const apps = await App.find().select('-_id name apiKey');
    res.send(apps);
  } catch (err) {
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;