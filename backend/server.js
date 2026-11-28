const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const User = require('./models/User');
const Message = require('./models/Message');
const crypto = require('crypto');

const app = express();
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:8081';
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/chat-app')
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET === 'your-secret-key') {
  throw new Error('Set JWT_SECRET to a random secret with at least 32 characters before starting.');
}
const validateCredentials = ({ username, password } = {}) =>
  typeof username === 'string' && /^[a-zA-Z0-9_-]{3,32}$/.test(username) &&
  typeof password === 'string' && password.length >= 8 && password.length <= 128;
const signUserToken = userId => jwt.sign({ userId: String(userId), type: 'user' }, JWT_SECRET, { expiresIn: '12h' });

app.post('/api/guest-session', (req, res) => {
  const guestId = crypto.randomUUID();
  const username = `Guest-${guestId.slice(0, 8)}`;
  const token = jwt.sign({ guestId, username, type: 'guest' }, JWT_SECRET, { expiresIn: '2h' });
  return res.status(201).json({ token, userId: guestId, username });
});

// Auth Routes
app.post('/api/signup', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!validateCredentials({ username, password })) {
      return res.status(400).json({ error: 'Username must be 3–32 letters/numbers/_/- and password 8–128 characters.' });
    }
    const existingUser = await User.findOne({ username });
    
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, password: hashedPassword });
    await user.save();

    const token = signUserToken(user._id);
    res.status(201).json({ token, userId: user._id, username });
  } catch (error) {
    res.status(500).json({ error: 'Error signing up' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    const user = await User.findOne({ username });
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signUserToken(user._id);
    res.json({ token, userId: user._id, username });
  } catch (error) {
    res.status(500).json({ error: 'Error logging in' });
  }
});

const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ["GET", "POST"]
  }
});

// Both registered and guest identities are derived from SERVER-SIGNED JWTs.
// Client-provided socket query parameters are never trusted for identity.
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string') throw new Error('Missing token');
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (payload.type === 'user' && mongoose.isValidObjectId(payload.userId)) {
      socket.userId = payload.userId;
      socket.isGuest = false;
    } else if (payload.type === 'guest' && typeof payload.guestId === 'string' &&
               typeof payload.username === 'string') {
      socket.userId = payload.guestId;
      socket.username = payload.username;
      socket.isGuest = true;
    } else {
      throw new Error('Invalid identity claims');
    }
    next();
  } catch (err) {
    next(new Error('Authentication error'));
  }
});

io.on('connection', async (socket) => {
  console.log('User connected:', socket.isGuest ? 'Guest' : 'User', socket.userId);
  
  // Send previous messages on connection
  try {
    const messages = await Message.find()
      .sort({ timestamp: -1 })
      .limit(50)
      .populate('userId', 'username')
      .lean();
    
    const formattedMessages = messages.map(msg => ({
      id: msg._id,
      userId: msg.userId?._id?.toString() || msg.guestId,
      username: msg.userId?.username || msg.username || 'Guest',
      text: msg.text,
      timestamp: msg.timestamp
    }));
    
    socket.emit('previousMessages', formattedMessages.reverse());
  } catch (error) {
    console.error('Error fetching messages:', error);
  }

  socket.on('message', async (data) => {
    try {
      if (!data || typeof data.text !== 'string' || !data.text.trim() || data.text.length > 2000) {
        socket.emit('chatError', { error: 'Message must contain 1–2000 characters.' });
        return;
      }
      let username = socket.username;
      if (!socket.isGuest) {
        const user = await User.findById(socket.userId);
        if (!user) {
          socket.emit('chatError', { error: 'User no longer exists.' });
          return;
        }
        username = user.username;
      }

      const newMessage = new Message({
        userId: socket.isGuest ? undefined : socket.userId,
        guestId: socket.isGuest ? socket.userId : undefined,
        text: data.text.trim(),
        username
      });
      await newMessage.save();

      const messageData = {
        id: newMessage._id,
        userId: socket.userId,
        username: username,
        text: newMessage.text,
        timestamp: newMessage.timestamp
      };
      
      io.emit('message', messageData);
    } catch (error) {
      console.error('Error saving message:', error);
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.isGuest ? 'Guest' : 'User', socket.userId);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});