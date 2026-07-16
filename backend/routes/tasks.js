import express from 'express';
import { createClient } from 'redis';
import Task from '../models/Task.js';

const router = express.Router();

let redisClient = null;

async function getRedisClient() {
  if (!redisClient) {
    redisClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
    redisClient.on('error', (err) => console.error('Redis error', err));
    await redisClient.connect();
  }

  return redisClient;
}

async function publishTask(taskId) {
  const client = await getRedisClient();
  await client.lPush('tasks:queue', taskId);
}

function validateTaskPayload(payload) {
  if (!payload.title || typeof payload.title !== 'string' || payload.title.trim().length < 3) {
    return 'Title must be at least 3 characters long.';
  }

  if (!payload.inputText || typeof payload.inputText !== 'string' || payload.inputText.trim().length < 1) {
    return 'Input text is required.';
  }

  if (!payload.operationType || !['uppercase', 'lowercase', 'reverse', 'wordcount'].includes(payload.operationType)) {
    return 'Invalid operation type.';
  }

  return null;
}

function ensureOwner(task, userId) {
  if (!task || task.userId.toString() !== userId.toString()) {
    return false;
  }

  return true;
}

router.post('/', async (req, res) => {
  const error = validateTaskPayload(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const task = await Task.create({
      userId: req.user._id,
      title: req.body.title.trim(),
      inputText: req.body.inputText,
      operationType: req.body.operationType,
      status: 'Pending',
      logs: ['Task queued for processing.'],
    });

    await publishTask(task._id.toString());

    return res.status(201).json(task);
  } catch (err) {
    console.error('create task error', err);
    return res.status(500).json({ error: 'Failed to create task.' });
  }
});

router.get('/', async (req, res) => {
  try {
    const tasks = await Task.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.json(tasks);
  } catch (err) {
    console.error('list tasks error', err);
    return res.status(500).json({ error: 'Failed to fetch tasks.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!ensureOwner(task, req.user._id)) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    return res.json(task);
  } catch (err) {
    console.error('get task error', err);
    return res.status(500).json({ error: 'Failed to fetch task.' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!ensureOwner(task, req.user._id)) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    if (task.status !== 'Pending') {
      return res.status(400).json({ error: 'Only pending tasks can be updated.' });
    }

    const updates = {};
    if (req.body.title) updates.title = req.body.title.trim();
    if (req.body.inputText) updates.inputText = req.body.inputText;
    if (req.body.operationType) updates.operationType = req.body.operationType;

    const updatedTask = await Task.findByIdAndUpdate(req.params.id, updates, { new: true });
    return res.json(updatedTask);
  } catch (err) {
    console.error('update task error', err);
    return res.status(500).json({ error: 'Failed to update task.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!ensureOwner(task, req.user._id)) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    await Task.findByIdAndDelete(req.params.id);
    return res.json({ success: true });
  } catch (err) {
    console.error('delete task error', err);
    return res.status(500).json({ error: 'Failed to delete task.' });
  }
});

export default router;
