const express = require('express');
const router = express.Router();
const UserToken = require('../models/UserToken');
const App = require('../models/App.js');
const { validateApiKey } = require('../middleware/apiKeyMiddleware');
const requireAdminApiKey = require('../middleware/adminApiKeyMiddleware');
const {regenerateTokens} = require('../middleware/manageDatas');

/**
 * @swagger
 * tags:
 *   name: Tokens
 *   description: Gestion des tokens
 */

/**
 * @swagger
 * /api/tokens/register:
 *   post:
 *     summary: Enregistre un nouvel utilisateur avec un nombre de tokens initial.
 *     tags: [Tokens]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *               initialTokens:
 *                 type: number
 *     responses:
 *       201:
 *         description: Utilisateur enregistré
 *       400:
 *         description: Utilisateur déjà existant
 *       401:
 *         description: La valeur de initialTokens est supérieure à la valeur de max_token_value configuré pour l'application
 *       500:
 *         description: Erreur du serveur
 */
router.post('/register',validateApiKey, async (req, res) => {
  const { userId, initialTokens = 0 } = req.body;
  const appData = req.appData;
  try {

    if (initialTokens > appData.max_token_value) {
      return res.status(401).send({
        error: `initialTokens (${initialTokens}) ne peut pas dépasser la valeur de max_token_value configuré pour application`
      });
    }

    const existing = await UserToken.findOne({ userId });
    if (existing) return res.status(400).send({ error: 'User already exists' });

    const newUser = new UserToken({ userId, tokens: initialTokens, linkedApp: appData.name });
    await newUser.save();

    res.status(201).send({ message: 'User registered', user: newUser });
  } catch (err) {
    res.status(500).send({ error: 'Server error' });
  }
});

/**
 * @swagger
 * /api/tokens/{userId}:
 *   get:
 *     summary: Récupère le nombre de tokens d'un utilisateur
 *     tags: [Tokens]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: Id de l'utilisateur
 *     responses:
 *       200:
 *         description: Nombre de token de l'utilisateur
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 tokens:
 *                   type: number
 *       404:
 *         description: Utilisateur non trouvé
 *       500:
 *         description: Erreur du serveur
 */
router.get('/:userId',validateApiKey, async (req, res) => {
  try {
    const appData = req.appData;
    const user = await UserToken.findOne({ userId: req.params.userId, linkedApp: appData.name });
    if (!user) return res.status(404).send({ error: 'User not found' });
    res.send({ tokens: user.tokens });
  } catch (err) {
    res.status(500).send({ error: 'Server error' });
  }
});

/**
 * @swagger
 * /api/tokens/{userId}/add:
 *   post:
 *     summary: Ajoute des tokens à un utilisateur
 *     tags: [Tokens]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: Id de l'utilisateur
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount:
 *                 type: number
 *                 min: 0
 *                 example: 1
 *     responses:
 *       200:
 *         description: Confirmation de l'ajout de tokens
 *       400:
 *         description: Mauvaise valeur sur un paramètre de la requête
 *       404:
 *         description: Utilisateur non trouvé
 *       500:
 *         description: Erreur du serveur
 */
router.post('/:userId/add',validateApiKey, async (req, res) => {
  const { amount } = req.body;
  try {
    const appData = req.appData;
    if (typeof amount !== 'number' || amount < 0) {
      return res.status(400).send({ error: 'amount doit être un nombre positif' });
    }
    let user = await UserToken.findOne({ userId: req.params.userId, linkedApp: appData.name });
    if (!user)  return res.status(404).send({ error: 'User not found' });
    const maxTokens = appData.max_token_value;
    user.tokens =  Math.min(user.tokens + amount, maxTokens);
    await user.save();
    res.send({ message: 'Tokens added', tokens: user.tokens });
  } catch (err) {
    res.status(500).send({ error: 'Server error' });
  }
});

/**
 * @swagger
 * /api/tokens/{userId}/subtract:
 *   post:
 *     summary: Enlève des tokens à l'utilisateur
 *     tags: [Tokens]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: Id de l'utilisateur
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount:
 *                 type: number
 *                 min: 0
 *                 example: 1
 *     responses:
 *       200:
 *         description: Confirmation de l'enlevement de tokens
 *       400:
 *         description: L'utilisateur ne possède pas assez de tokens
 *       404:
 *         description: Utilisateur non trouvé
 *       500:
 *         description: Erreur du serveur
 */
router.post('/:userId/subtract',validateApiKey, async (req, res) => {
  const { amount } = req.body;
  const appData = req.appData;
  try {
    if (typeof amount !== 'number' || amount < 0) {
      return res.status(400).send({ error: 'amount doit être un nombre positif' });
    }
    let user = await UserToken.findOne({ userId: req.params.userId, linkedApp: appData.name  });
    if (!user) return res.status(404).send({ error: 'User not found' });
    const minTokens = appData.min_token_value;
    if (user.tokens - amount < minTokens) return res.status(400).send({ error: 'Not enough tokens' });
    user.tokens =  Math.max(user.tokens - amount, minTokens);
    await user.save();
    res.send({ message: 'Tokens subtracted', tokens: user.tokens });
  } catch (err) {
    res.status(500).send({ error: 'Server error' });
  }
});

/**
 * @swagger
 * /api/tokens/regenerate:
 *   post:
 *     summary: Rajoute des tokens à tous les utilisateurs d'une application.
 *     description: Cette route nécessite une clé API d'administration fournie via l'en-tête `X-API-KEY`. 
 *     tags: [Tokens]
 *     parameters:
 *       - in: header
 *         name: X-API-KEY
 *         required: true
 *         schema:
 *           type: string
 *         description: Clé API d’administration (doit correspondre à ADMIN_API_KEY)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               appName:
 *                 type: string
 *                 description: Nom de l'application concernée par la régénération forcée des tokens.
 *                 example: myAppName
 *               amount:
 *                 type: integer
 *                 description: Nombre de tokens à ajouter à chaque utilisateur (défaut = 1).
 *                 minimum: 0
 *                 example: 3
 *     responses:
 *       200:
 *         description: Confirmation de l'ajout forcé de tokens.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Tokens regenerated manually.
 *       400:
 *         description: Mauvaise valeur sur un paramètre de la requête
 *       404:
 *         description: Application non trouvé
 *       500:
 *         description: Erreur du serveur
 */
router.post('/regenerate', requireAdminApiKey, async (req, res) => {
  try{
    const { appName, amount = 1 } = req.body;
    if (!appName) return res.status(400).json({ error: 'appName is required' });
    if (amount < 0) return res.status(400).json({ error: 'amount must be >= 0' });

    const appData = await App.findOne({ name: appName }).exec();
    if (!appData) return res.status(404).json({ error: 'App not found' });
    
    await regenerateTokens(appData, amount);
    res.status(200).send({ message: 'Tokens regenerated manually.' });
  } catch (err) {
    res.status(500).send({ error: 'Server error' });
  }
  
});

module.exports = router;
