require('dotenv').config();
const app = require('./app');

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.info(
    `Backend listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`
  );
});

module.exports = server;
