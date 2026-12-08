/**
 * Database Reset Script
 * 
 * This script clears all data from the MongoDB database.
 * Run with: node resetDb.js
 */

const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/web-scanner';

async function resetDatabase() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    // Get all collections
    const collections = await mongoose.connection.db.listCollections().toArray();
    
    if (collections.length === 0) {
      console.log('No collections found. Database is already empty.');
    } else {
      console.log(`Found ${collections.length} collection(s). Dropping all...`);
      
      // Drop each collection
      for (const collection of collections) {
        await mongoose.connection.db.dropCollection(collection.name);
        console.log(`  - Dropped collection: ${collection.name}`);
      }
      
      console.log('\nAll collections dropped successfully!');
    }

    console.log('Database reset complete.');
    
  } catch (error) {
    console.error('Error resetting database:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
    process.exit(0);
  }
}

// Run the reset
resetDatabase();
