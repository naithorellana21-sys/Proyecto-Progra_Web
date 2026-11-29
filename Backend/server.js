require('dotenv').config();

const express = require('express');
const cors = require('cors');
const connectDB = require('./src/config/db');
const adminRoutes = require('./src/routes/adminRoutes');
const catalogoRoutes = require('./src/routes/catalogoRoutes');
const matriculaRoutes = require('./src/routes/matriculaRoutes');
const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});
const { noEncontrada, manejadorErrores } = require('./src/middlewares/manejadorErrores');

// ...rutas aquí...
const authRoutes = require('./src/routes/authRoutes');


app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', catalogoRoutes);
app.use('/api/matriculas', matriculaRoutes);

app.use(noEncontrada);
app.use(manejadorErrores);
const PORT = process.env.PORT || 3000;

const iniciar = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}`);
  });
};

iniciar();