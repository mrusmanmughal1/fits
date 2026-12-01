const mongoose = require("mongoose");

let cached = global.__fitsMongoose;
if (!cached) {
  cached = global.__fitsMongoose = { conn: null, promise: null };
}

async function connect(uri) {
  const mongoUri =
    uri || process.env.MONGODB_URI || "mongodb://localhost:27017/fits";

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(mongoUri, {
        bufferCommands: false,
      })
      .then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}

module.exports = { connect, mongoose };
