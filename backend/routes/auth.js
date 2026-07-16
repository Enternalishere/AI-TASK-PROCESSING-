import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = express.Router();

function createToken(user) {
  return jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: '8h',
  });
}

function validateRegisterPayload(payload) {
  if (!payload.name || typeof payload.name !== 'string' || payload.name.trim().length < 2) {
    return 'Name must be at least 2 characters long.';
  }

  if (!payload.email || typeof payload.email !== 'string' || !payload.email.includes('@')) {
    return 'A valid email is required.';
  }

  if (!payload.password || typeof payload.password !== 'string' || payload.password.length < 6) {
    return 'Password must be at least 6 characters long.';
  }

  return null;
}

router.post('/register', async (req, res) => {
  const error = validateRegisterPayload(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const existingUser = await User.findOne({ email: req.body.email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await User.create({
      name: req.body.name.trim(),
      email: req.body.email.toLowerCase().trim(),
      passwordHash,
    });

    const token = createToken(user);
    return res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    console.error('register error', err);
    return res.status(500).json({ error: 'Failed to create account.' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = createToken(user);
    return res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    console.error('login error', err);
    return res.status(500).json({ error: 'Failed to sign in.' });
  }
});

export default router;
