const path = require('path');
require('dotenv').config();

const express = require('express');
const session = require('express-session');
const MongoDBStore = require('connect-mongodb-session')(session);
const { default: mongoose } = require('mongoose');
const multer = require('multer');
const cors = require('cors');
const helmet = require('helmet');
const DB_PATH = process.env.MONGODB_URI || "mongodb://localhost:27017/studymate";

const storeRouter = require("./routes/storeRouter")
const hostRouter = require("./routes/hostRouter")
const authRouter = require("./routes/authRouter")
const passwordResetRouter = require("./routes/passwordResetRoutes")
const emailVerificationRouter = require("./routes/emailVerificationRoutes") 
const aiRouter = require("./routes/aiRoutes") 
const materialRouter = require("./routes/materialRoutes") 
const statsRouter = require("./routes/statsRoutes")
const notebookRouter = require("./routes/notebookRoutes")
const agentRouter = require("./routes/agentRoutes")
const studyRoomRouter = require("./routes/studyRoomRoutes")
const http = require('http');
const { Server } = require('socket.io');
const { initStudyRoomSignaling } = require('./services/studyRoomSignaling');
const rootDir = require("./utils/pathUtil");
const errorsController = require("./controllers/errors");
const { apiLimiter } = require('./middleware/rateLimiter');

const app = express();

app.set('trust proxy', 1);


app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174', 
  'http://localhost:5175',
  'https://study-mate1.vercel.app',
  'https://havento.vercel.app',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, curl, server-to-server)
    if (!origin) {
      return callback(null, true);
    }
    
    // Allow any vercel.app domain (including preview URLs)
    if (origin.endsWith('.vercel.app') || origin.includes('vercel.app')) {
      return callback(null, true);
    }
    
    // Allow any render.com domain
    if (origin.endsWith('.onrender.com') || origin.includes('onrender.com')) {
      return callback(null, true);
    }
    
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    
    // Non-whitelisted origin: gracefully disallow without throwing unhandled server error
    callback(null, false);
  },
  credentials: true
}));

app.get('/', (req, res) => {
  res.json({
    success: true,
    service: 'StudyMate Backend API',
    status: 'online',
    version: 'v2.4',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth/check-session',
      materials: '/api/materials',
      studyRooms: '/api/study-rooms/active'
    }
  });
});



const randomString = (length) => {
  const characters = 'abcdefghijklmnopqrstuvwxyz';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, randomString(10) + '-' + file.originalname);
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === 'image/png' || file.mimetype === 'image/jpg' || file.mimetype === 'image/jpeg') {
    cb(null, true);
  } else {
    cb(null, false);
  }
}

const multerOptions = {
  storage, fileFilter
};

app.use(express.json()); 
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(rootDir, 'public')))
app.use("/uploads", express.static(path.join(rootDir, 'uploads')))
app.use("/host/uploads", express.static(path.join(rootDir, 'uploads')))
app.use("/homes/uploads", express.static(path.join(rootDir, 'uploads')))

const mongoSessionStore = new MongoDBStore({
  uri: DB_PATH,
  collection: 'sessions'
});

mongoSessionStore.on('error', function(error) {
  console.log('MongoDBStore Error:', error);
});

app.use(session({
  secret: process.env.SESSION_SECRET || "KnowledgeGate AI with Complete Coding",
  resave: false,
  saveUninitialized: false,
  store: mongoSessionStore,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 * 7,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
  }
}));



const { attachBearerAuth } = require('./utils/jwtAuth');

app.use((req, res, next) => {
  req.isLoggedIn = req.session.isLoggedIn
  next();
})
app.use(attachBearerAuth);

// Health check and diagnostic endpoint
app.get('/api/health', (req, res) => {
  const cid = (process.env.GMAIL_CLIENT_ID || '').trim();
  const csec = (process.env.GMAIL_CLIENT_SECRET || '').trim();
  const rt = (process.env.GMAIL_REFRESH_TOKEN || '').trim();
  res.json({
    status: 'OK',
    nodeVersion: process.version,
    nodePlatform: process.platform,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    envVarsSet: {
      MONGODB_URI: !!process.env.MONGODB_URI,
      SESSION_SECRET: !!process.env.SESSION_SECRET,
      RESEND_API_KEY: !!process.env.RESEND_API_KEY,
      GEMINI_API_KEY: !!process.env.GEMINI_API_KEY,
      EMAIL_USER: !!process.env.EMAIL_USER,
      GMAIL_CLIENT_ID: !!cid,
      GMAIL_CLIENT_ID_LEN: cid.length,
      GMAIL_CLIENT_SECRET: !!csec,
      GMAIL_CLIENT_SECRET_LEN: csec.length,
      GMAIL_REFRESH_TOKEN: !!rt,
      GMAIL_REFRESH_TOKEN_LEN: rt.length,
      EMAIL_PASS: !!process.env.EMAIL_PASS,
      FRONTEND_URL: process.env.FRONTEND_URL || 'not set'
    },
    version: 'v2.3-havento-otp'
  });
});

app.get('/api/test-email-send', async (req, res) => {
  const targetEmail = req.query.email || 'hariomsingh29703@gmail.com';
  const { sendOTPEmail, generateOTP } = require('./utils/otpService');
  const code = generateOTP();
  const startTime = Date.now();
  const result = await sendOTPEmail(targetEmail, code, 'TestUser');
  const elapsed = Date.now() - startTime;
  res.json({ result, code, elapsedMs: elapsed, targetEmail });
});

app.use('/api/', apiLimiter);

app.use(authRouter);
app.use('/api/password-reset', passwordResetRouter);
app.use('/api/verify-email', emailVerificationRouter);
app.use('/api/ai', aiRouter);
app.use('/api/materials', materialRouter);
app.use('/api/user', statsRouter);
app.use('/api/notebooks', notebookRouter);
app.use('/api/agent', agentRouter);
app.use('/api/study-rooms', studyRoomRouter);
 
app.use(storeRouter);
app.use(hostRouter);

app.use(errorsController.pageNotFound);

const PORT = process.env.PORT || 3011;

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});
initStudyRoomSignaling(io);

server.listen(PORT, () => {
  console.log('Server running on address http://localhost:' + PORT);
});

mongoose.connect(DB_PATH).then(() => {
  console.log('Connected to Mongo');
}).catch(err => {
  console.log('Error while connecting to Mongo: ', err);
});
