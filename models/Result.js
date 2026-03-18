const mongoose = require('mongoose');

/**
 * Result schema
 * - userId: Reference to user who took the test
 * - score: Numeric score (number of correct answers)
 * - iqLevel: Low / Average / High
 * - pin: Simple reference code for this attempt
 * - answers: Snapshot of questions + user's answers for review
 * - createdAt: Automatically managed timestamp
 */
const resultSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
    pin: {
      type: String,
      required: true,
      trim: true,
    },
    iqLevel: {
      type: String,
      required: true,
      enum: ['Low', 'Average', 'High'],
    },
    answers: [
      {
        questionId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Question',
          required: true,
        },
        question: { type: String, required: true },
        options: {
          A: { type: String, required: true },
          B: { type: String, required: true },
          C: { type: String, required: true },
          D: { type: String, required: true },
        },
        correctAnswer: {
          type: String,
          enum: ['A', 'B', 'C', 'D'],
          required: true,
        },
        selectedOption: {
          type: String,
          enum: ['A', 'B', 'C', 'D', null],
          default: null,
        },
        isCorrect: { type: Boolean, required: true },
        difficulty: { type: String },
        std: { type: String },
        course: { type: String },
      },
    ],
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

const Result = mongoose.model('Result', resultSchema);

module.exports = Result;

