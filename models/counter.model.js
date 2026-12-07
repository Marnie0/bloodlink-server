const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema(
  { _id: String, seq: { type: Number, default: 0 } },
  { versionKey: false, strict: "throw" },
);

// Returns the next number for a key (1, 2, 3, ...). Atomic: two saves at the same moment never get the same number.
counterSchema.statics.next = async function (key) {
  const run = () =>
    this.findOneAndUpdate(
      { _id: key },
      { $inc: { seq: 1 } },
      { returnDocument: "after", upsert: true },
    );
  try {
    return (await run()).seq;
  } catch (err) {
    if (err.code === 11000) return (await run()).seq; // two first-ever calls raced on the upsert
    throw err;
  }
};

module.exports = mongoose.model("Counter", counterSchema);
