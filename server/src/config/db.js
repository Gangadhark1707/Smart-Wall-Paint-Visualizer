const mongoose = require('mongoose');
const env = require('./env');

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
};

mongoose.set('strictQuery', true);

async function connectDB() {
  const conn = await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000
  });
  return conn;
}

async function disconnectDB() {
  await mongoose.connection.close();
}

function getDbStatus() {
  const state = mongoose.connection.readyState;
  return {
    readyState: state,
    status: READY_STATE_LABELS[state] || 'unknown',
    name: mongoose.connection.name || null
  };
}

module.exports = {
  connectDB,
  disconnectDB,
  getDbStatus
};
