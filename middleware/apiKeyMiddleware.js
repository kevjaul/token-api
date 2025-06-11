const App = require('../models/App.js');

async function validateApiKey(req, res, next) {
  try{
    const apiKey = req.headers['x-api-key'];
    const registeredApp = await App.findOne({ apiKey:apiKey });
    if (!apiKey) {
        return res.status(401).json({ error: 'Clé API absente' });
    }
    else if(!registeredApp){
        return res.status(401).json({ error: 'Clé API invalide' });
    }
       
    req.appData = registeredApp;
    next();
  } catch (err){
    console.error('Erreur lors de la vérification de la clé API :', err);
    res.status(500).json({ error: 'Erreur serveur lors de la vérification de la clé API' });
  }
  
}

module.exports = {
  validateApiKey
};
