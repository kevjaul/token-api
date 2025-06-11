require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const tokenRoutes = require('./routes/tokenRoutes');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');
const appRoutes = require('./routes/appRoutes');
const {startAllJobs} = require('./middleware/manageDatas');

const app = express();
app.use(express.json());

const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/tokenAPI';
mongoose.connect(mongoUri);

app.use('/api/tokens', tokenRoutes);
app.use('/api/apps', appRoutes);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

const PORT = process.env.PORT || 4001;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}.`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
}); 

startAllJobs();