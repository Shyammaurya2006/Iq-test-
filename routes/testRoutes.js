const express = require('express');
const Question = require('../models/Question');
const Result = require('../models/Result');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * Helper to classify IQ level by score.
 *
 * If the test has many questions, we keep the original thresholds:
 * - 0–5  -> Low
 * - 6–10 -> Average
 * - 11+  -> High
 *
 * If the test has only 5 questions, we map it like:
 * - 0–1 -> Low
 * - 2–3 -> Average
 * - 4–5 -> High
 */
const classifyIq = (score, total) => {
  if (typeof total === 'number' && total <= 5) {
    if (score <= 1) return 'Low';
    if (score <= 3) return 'Average';
    return 'High';
  }

  if (score <= 5) return 'Low';
  if (score <= 10) return 'Average';
  return 'High';
};

/**
 * Build a short conclusion to explain the result.
 * This is beginner-friendly text, not a clinical statement.
 */
const buildConclusion = ({ score, total, iqLevel, answersSnapshot }) => {
  const attempted = answersSnapshot.filter((a) => a.selectedOption).length;
  const accuracy = total > 0 ? Math.round((score / total) * 100) : 0;

  const wrongByDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
  answersSnapshot.forEach((a) => {
    if (!a.isCorrect && a.difficulty && wrongByDifficulty[a.difficulty] != null) {
      wrongByDifficulty[a.difficulty] += 1;
    }
  });

  let reason = '';
  if (iqLevel === 'Low') {
    reason =
      'Your score is in the Low range. This usually happens when the fundamentals (basic patterns, logic steps, and careful reading) need more practice.';
  } else if (iqLevel === 'Average') {
    reason =
      'Your score is in the Average range. This suggests good basic reasoning, with a few mistakes on tougher questions or due to time pressure.';
  } else {
    reason =
      'Your score is in the High range. This suggests strong pattern recognition and logical reasoning under time pressure.';
  }

  const difficultyHint = (() => {
    const entries = Object.entries(wrongByDifficulty);
    const top = entries.sort((a, b) => b[1] - a[1])[0];
    if (!top || top[1] === 0) return '';
    return ` Most of your mistakes were in ${top[0]} questions.`;
  })();

  return `You answered ${score} out of ${total} correctly (${accuracy}% accuracy). Attempted: ${attempted}/${total}. IQ Level: ${iqLevel}. ${reason}${difficultyHint}`.trim();
};

/**
 * @route   GET /api/test/questions
 * @desc    Get random questions for a test
 * @access  Private
 */
router.get('/questions', protect, async (req, res) => {
  try {
    const { difficulty, std } = req.query;

    // Number of questions per test - adjust as needed
    const QUESTION_COUNT = 5;

    const pipeline = [];
    const match = {};

    if (difficulty && ['Easy', 'Medium', 'Hard'].includes(difficulty)) {
      match.difficulty = difficulty;
    }

    if (std) {
      match.std = std;
    }

    if (Object.keys(match).length > 0) {
      pipeline.push({ $match: match });
    }

    pipeline.push({ $sample: { size: QUESTION_COUNT } });
    pipeline.push({
      // Exclude the correctAnswer when sending to client
      $project: {
        question: 1,
        options: 1,
        difficulty: 1,
        std: 1,
      },
    });

    const questions = await Question.aggregate(pipeline);

    res.json(questions);
  } catch (error) {
    console.error('Fetch test questions error:', error.message);
    res.status(500).json({ message: 'Server error fetching test questions' });
  }
});

/**
 * @route   POST /api/test/submit
 * @desc    Submit answers, calculate score, store result
 * @access  Private
 *
 * Expected body:
 * {
 *   answers: [
 *     { questionId: "id1", selectedOption: "A" },
 *     { questionId: "id2", selectedOption: "C" },
 *     ...
 *   ]
 * }
 */
router.post('/submit', protect, async (req, res) => {
  try {
    const { answers } = req.body;

    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ message: 'Answers are required' });
    }

    // Fetch questions referenced in answers
    const questionIds = answers.map((a) => a.questionId);
    const questions = await Question.find({ _id: { $in: questionIds } });

    let score = 0;
    const answersSnapshot = [];

    // Map questions by id for quick lookup
    const questionMap = {};
    questions.forEach((q) => {
      questionMap[q._id.toString()] = q;
    });

    answers.forEach((ans) => {
      const q = questionMap[ans.questionId];
      if (!q) return;

      const selected = ans.selectedOption || null;
      const isCorrect = selected === q.correctAnswer;
      if (isCorrect) score += 1;

      // Store a snapshot so user can review later even if admin edits questions
      answersSnapshot.push({
        questionId: q._id,
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        selectedOption: selected,
        isCorrect,
        difficulty: q.difficulty,
        std: q.std,
        course: q.course,
      });
    });

    const iqLevel = classifyIq(score, answersSnapshot.length);
    const conclusion = buildConclusion({
      score,
      total: answersSnapshot.length,
      iqLevel,
      answersSnapshot,
    });

    // Simple 6-digit PIN for this test attempt
    const pin = Math.floor(100000 + Math.random() * 900000).toString();

    const result = await Result.create({
      userId: req.user._id,
      score,
      iqLevel,
      pin,
      answers: answersSnapshot,
    });

    res.json({
      score,
      iqLevel,
      pin,
      conclusion,
      createdAt: result.createdAt,
    });
  } catch (error) {
    console.error('Submit test error:', error.message);
    res.status(500).json({ message: 'Server error submitting test' });
  }
});

/**
 * @route   GET /api/test/result/:pin
 * @desc    Get detailed result (with all questions + answers) by PIN
 * @access  Private (owner user) or Admin
 */
router.get('/result/:pin', protect, async (req, res) => {
  try {
    const { pin } = req.params;
    const result = await Result.findOne({ pin });

    if (!result) {
      return res.status(404).json({ message: 'Result not found' });
    }

    const isOwner = result.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Access denied for this result' });
    }

    const answers = result.answers || [];
    const conclusion = buildConclusion({
      score: result.score,
      total: answers.length,
      iqLevel: result.iqLevel,
      answersSnapshot: answers,
    });

    return res.json({
      pin: result.pin,
      score: result.score,
      iqLevel: result.iqLevel,
      createdAt: result.createdAt,
      conclusion,
      answers,
    });
  } catch (error) {
    console.error('Get result by pin error:', error.message);
    res.status(500).json({ message: 'Server error fetching result details' });
  }
});

/**
 * @route   GET /api/test/results
 * @desc    Get current user's past results
 * @access  Private
 */
router.get('/results', protect, async (req, res) => {
  try {
    const results = await Result.find({ userId: req.user._id }).sort({
      createdAt: -1,
    });
    res.json(results);
  } catch (error) {
    console.error('Get results error:', error.message);
    res.status(500).json({ message: 'Server error fetching results' });
  }
});

module.exports = router;

