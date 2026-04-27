require('dotenv').config();
const express = require('express');
const path = require('path');
const morgan = require('morgan');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const flash = require('connect-flash');
const rateLimit = require('express-rate-limit');
const { engine } = require('express-handlebars');

const connectDB = require('./config/db');

// ─── App init ────────────────────────────────────────────────────────────────
const app = express();
const PORT = process.env.PORT || 3000;

// ─── Database ─────────────────────────────────────────────────────────────────
connectDB();

// ─── Logging ──────────────────────────────────────────────────────────────────
app.use(morgan('dev'));

// ─── CORS (same-origin) ───────────────────────────────────────────────────────
app.use(
  cors({
    origin: false, // same-origin only
    credentials: true,
  })
);

// ─── Rate limiter on /api routes ─────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again after a minute.' },
});
app.use('/api', apiLimiter);

// ─── Body parsing ─────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Cookie parser ────────────────────────────────────────────────────────────
app.use(cookieParser());

// ─── Session + Flash (for UI) ─────────────────────────────────────────────────
app.use(
  session({
    secret: process.env.SESSION_SECRET || process.env.JWT_SECRET || 'changeme_session_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000,
    },
  })
);
app.use(flash());

// ─── Static files ─────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── Handlebars setup ─────────────────────────────────────────────────────────
app.engine(
  'hbs',
  engine({
    extname: '.hbs',
    defaultLayout: 'main',
    layoutsDir: path.join(__dirname, 'views', 'layouts'),
    partialsDir: path.join(__dirname, 'views', 'partials'),
    helpers: {
      // Equality check for conditionals
      eq(a, b) {
        return String(a) === String(b);
      },
      // Format a date for display
      formatDate(date) {
        if (!date) return '—';
        return new Date(date).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      },
      // Format date for <input type="date"> (YYYY-MM-DD)
      formatDateInput(date) {
        if (!date) return '';
        const d = new Date(date);
        if (isNaN(d.getTime())) return '';
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      },
      // Serialize to JSON (for embedding data in <script> tags if needed)
      json(context) {
        return JSON.stringify(context, null, 2);
      },
      // Current year for footer
      currentYear() {
        return new Date().getFullYear();
      },
    },
  })
);
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// ─── Routes ───────────────────────────────────────────────────────────────────

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/items', require('./routes/items'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/keys', require('./routes/keys'));

// UI routes (Handlebars)
app.use('/', require('./routes/ui'));

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  if (req.accepts('html')) {
    return res.status(404).render('error', {
      title: '404 Not Found',
      message: 'The page you are looking for does not exist.',
      layout: 'main',
    });
  }
  return res.status(404).json({ message: 'Route not found' });
});

// ─── Global error handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    if (req.accepts('html')) {
      req.flash('error', 'File too large. Maximum size is 10 MB.');
      return res.redirect('back');
    }
    return res.status(400).json({ message: 'File too large. Maximum size is 10 MB.' });
  }

  if (err.message && err.message.includes('Only PDF and image')) {
    if (req.accepts('html')) {
      req.flash('error', err.message);
      return res.redirect('back');
    }
    return res.status(400).json({ message: err.message });
  }

  const status = err.status || 500;
  const message = err.message || 'Internal server error';

  if (req.accepts('html')) {
    return res.status(status).render('error', {
      title: 'Error',
      message,
      layout: 'main',
    });
  }
  return res.status(status).json({ message });
});

// ─── Start server ────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
