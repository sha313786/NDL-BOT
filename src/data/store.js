const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const DATA_FILE = path.join(__dirname, '..', '..', 'data', 'tournament.json');

const DEFAULT_DATA = {
  teams: [],
  matches: [],
  streams: [],
  aiChannelId: null,
  checkinChannelId: null,
};

let cachedData = null;
let mongoCollection = null;

function ensureDataFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(DEFAULT_DATA, null, 2), 'utf8');
  }
}

async function initStore() {
  const uri = process.env.MONGODB_URI;
  if (uri) {
    try {
      const client = new MongoClient(uri);
      await client.connect();
      const db = client.db('ndl_esports');
      mongoCollection = db.collection('bot_state');
      const doc = await mongoCollection.findOne({ _id: 'main' });
      if (doc && doc.data) {
        cachedData = { ...DEFAULT_DATA, ...doc.data };
      } else {
        cachedData = { ...DEFAULT_DATA };
        await mongoCollection.updateOne(
          { _id: 'main' },
          { $set: { data: cachedData } },
          { upsert: true }
        );
      }
      console.log('Connected to MongoDB for persistent storage.');
      return;
    } catch (err) {
      console.error('MongoDB connection failed, falling back to local JSON:', err.message);
    }
  }

  ensureDataFile();
  cachedData = { ...DEFAULT_DATA, ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) };
}

function loadData() {
  if (!cachedData) {
    ensureDataFile();
    cachedData = { ...DEFAULT_DATA, ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) };
  }
  return cachedData;
}

function saveData(data) {
  cachedData = data;
  if (mongoCollection) {
    mongoCollection
      .updateOne({ _id: 'main' }, { $set: { data } }, { upsert: true })
      .catch(err => console.error('MongoDB save error:', err.message));
  } else {
    ensureDataFile();
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  }
}

module.exports = { initStore, loadData, saveData };
