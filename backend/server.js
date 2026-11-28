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
const auth = require('./middleware/auth');

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
if (process.env.NODE_ENV === 'production' && allowedOrigins.length === 0) {
  throw new Error('CORS_ORIGINS must be configured in production');
}
const corsOptions = { origin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error('CORS origin not allowed'));
}};
app.use(cors(corsOptions));
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/chat-app')
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET, 'utf8') < 32) {
  throw new Error('JWT_SECRET must be at least 32 bytes and configured before startup');
}

// Auth Routes
app.post('/api/signup', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,32}$/.test(username) || typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Username must be 3-32 letters, numbers or underscores; password 8-128 characters' });
    }
    const existingUser = await User.findOne({ username });
    
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, password: hashedPassword });
    await user.save();

    const token = jwt.sign({ userId: user._id.toString() }, JWT_SECRET, { expiresIn: '12h', algorithm: 'HS256' });
    res.status(201).json({ token, userId: user._id, username });
  } catch (error) {
    res.status(500).json({ error: 'Error signing up' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Invalid credentials' });
    }
    const user = await User.findOne({ username });
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user._id.toString() }, JWT_SECRET, { expiresIn: '12h', algorithm: 'HS256' });
    res.json({ token, userId: user._id, username });
  } catch (error) {
    res.status(500).json({ error: 'Error logging in' });
  }
});

const server = http.createServer(app);
const io = socketIo(server, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST'] }
});

// Each socket must be authenticated. Client-provided identity and guest flags are ignored.
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string') return next(new Error('Authentication required'));
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (!mongoose.isValidObjectId(decoded.userId)) return next(new Error('Invalid identity'));
    socket.userId = decoded.userId;
    next();
  } catch {
    next(new Error('Authentication error'));
  }
});

io.on('connection', async (socket) => {
  console.log('User connected:', socket.userId);
  
  // Send previous messages on connection
  try {
    const messages = await Message.find()
      .sort({ timestamp: -1 })
      .limit(50)
      .populate('userId', 'username')
      .lean();
    
    const formattedMessages = messages.map(msg => ({
      id: msg._id,
      userId: msg.userId?._id?.toString() || msg.userId?.toString(),
      username: msg.userId?.username || 'Deleted user',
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
        return socket.emit('messageError', { error: 'Message must be 1-2000 characters' });
      }
      const user = await User.findById(socket.userId);
      if (!user) return socket.disconnect(true);
      const username = user.username;
      const newMessage = new Message({ userId: socket.userId, text: data.text.trim() });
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
    console.log('User disconnected:', socket.userId);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});