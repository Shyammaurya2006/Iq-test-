const express = require('express');
const Question = require('../models/Question');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * @route   POST /api/questions
 * @desc    Create a new question (Admin only)
 * @access  Private/Admin
 */
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const {
      question,
      options,
      correctAnswer,
      category,
      difficulty,
      std,
      course,
    } = req.body;

    if (!question || !options || !correctAnswer) {
      return res.status(400).json({
        message: 'Question, options, and correctAnswer are required',
      });
    }

    const newQuestion = await Question.create({
      question,
      options,
      correctAnswer,
      category,
      difficulty,
      std,
      course,
    });

    res.status(201).json(newQuestion);
  } catch (error) {
    console.error('Create question error:', error.message);
    res.status(500).json({ message: 'Server error creating question' });
  }
});

/**
 * @route   GET /api/questions
 * @desc    Get all questions (Admin only - to manage)
 * @access  Private/Admin
 */
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const questions = await Question.find().sort({ createdAt: -1 });
    res.json(questions);
  } catch (error) {
    console.error('Get questions error:', error.message);
    res.status(500).json({ message: 'Server error fetching questions' });
  }
});

/**
 * @route   PUT /api/questions/:id
 * @desc    Update a question (Admin only)
 * @access  Private/Admin
 */
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      question,
      options,
      correctAnswer,
      category,
      difficulty,
      std,
      course,
    } = req.body;

    const updated = await Question.findByIdAndUpdate(
      id,
      { question, options, correctAnswer, category, difficulty, std, course },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ message: 'Question not found' });
    }

    res.json(updated);
  } catch (error) {
    console.error('Update question error:', error.message);
    res.status(500).json({ message: 'Server error updating question' });
  }
});

/**
 * @route   DELETE /api/questions/:id
 * @desc    Delete a question (Admin only)
 * @access  Private/Admin
 */
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;

    const deleted = await Question.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ message: 'Question not found' });
    }

    res.json({ message: 'Question deleted successfully' });
  } catch (error) {
    console.error('Delete question error:', error.message);
    res.status(500).json({ message: 'Server error deleting question' });
  }
});

module.exports = router;

