const mongoose = require('mongoose');

/**
 * Question schema
 * - question: The question text
 * - options: Object with keys A, B, C, D
 * - correctAnswer: One of 'A', 'B', 'C', 'D'
 * - category: Optional category/topic label
 * - difficulty: 'Easy' | 'Medium' | 'Hard'
 * - std: Class / standard number (1–19)
 * - course: Optional course/subject name
 */
const questionSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: true,
      trim: true,
    },
    options: {
      A: { type: String, required: true },
      B: { type: String, required: true },
      C: { type: String, required: true },
      D: { type: String, required: true },
    },
    correctAnswer: {
      type: String,
      required: true,
      enum: ['A', 'B', 'C', 'D'],
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium',
    },
    // Std / class or academic level: e.g. "1", "5", "1st Year", "Masters"
    std: {
      type: String,
      trim: true,
    },
    course: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const Question = mongoose.model('Question', questionSchema);

module.exports = Question;

