const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    await mongoose.connect(
      process.env.MONGO_URI || "mongodb+srv://shyamsundermaurya812_db_user:Shyam%402006@cluster0.savozvc.mongodb.net/iq_test"
    );

    console.log("MongoDB Connected ✅");
  } catch (error) {
    console.error("Error:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;