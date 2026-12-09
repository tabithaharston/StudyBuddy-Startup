const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const uuid = require('uuid');
const DB = require('./database.js');
const { peerProxy } = require('./peerProxy.js');
const multer = require('multer');

const authCookieName = 'token';

// Every session tracks who joined (attendees), RSVPs (participants), and comments
const defaultSessions = [
    { id: 101, course: 'Chem 106 Lab Prep', date: '2026-11-10', time: '17:00', location: 'Benson 150' },
    { id: 102, course: 'Stats 221 Homework Help', date: '2026-11-11', time: '15:00', location: 'TMCB 1170' },
    { id: 103, course: 'English 251 Essay Workshop', date: '2026-11-12', time: '13:00', location: 'JFSB B192' },
].map((s) => ({ ...s, attendees: [], participants: [], comments: [] }));

DB.seedSessions(defaultSessions);
const app = express();

// The startup service must run on port 4000
const port = process.argv.length > 2 ? process.argv[2] : 4000;

// Automatically parse JSON in request bodies
app.use(express.json());
app.use(cookieParser());

// Serve the bundled React frontend (deployService.sh puts it in "public")
app.use(express.static('public'));

// All of my endpoints will start with /api
const apiRouter = express.Router();
app.use('/api', apiRouter);

// Register a new user
apiRouter.post('/auth/create', async (req, res) => {
    if (await findUser('email', req.body.email)) {
        res.status(409).send({ msg: 'Existing user' });
    } else {
        const user = await createUser(req.body.email, req.body.password, req.body.name, req.body.role);
        setAuthCookie(res, user.token);
        res.send({ email: user.email, name: user.name });
    }
});

// Log in an existing user
apiRouter.post('/auth/login', async (req, res) => {
    const user = await findUser('email', req.body.email);
    if (user && (await bcrypt.compare(req.body.password, user.password))) {
        user.token = uuid.v4();
        await DB.updateUser(user);
        setAuthCookie(res, user.token);
        res.send({ email: user.email, name: user.name });
        return;
    }
    res.status(401).send({ msg: 'Unauthorized' });
});

// Log out a user
apiRouter.delete('/auth/logout', async (req, res) => {
    const user = await findUser('token', req.cookies[authCookieName]);
    if (user) {
        delete user.token;
        await DB.updateUser(user);
    }
    res.clearCookie(authCookieName);
    res.status(204).end();
});

// Middleware: only lets the request through if the user is logged in
const verifyAuth = async (req, res, next) => {
    const user = await findUser('token', req.cookies[authCookieName]);
    if (user) {
        req.user = user; // so later endpoints know who is calling
        next();
    } else {
        res.status(401).send({ msg: 'Unauthorized' });
    }
};

// An endpoint that requires an auth token
apiRouter.get('/user/me', verifyAuth, (req, res) => {
    res.send({ email: req.user.email, name: req.user.name, role: req.user.role });
});

// Get my sessions and the open sessions I can join
apiRouter.get('/study-sessions', verifyAuth, async (req, res) => {
    const email = req.user.email;
    const sessions = await DB.getAllSessions();
    res.send({
        mine: sessions.filter((s) => s.attendees.includes(email)).map(summary),
        open: sessions.filter((s) => !s.attendees.includes(email)).map(summary),
    });
});

// Create a session (the creator automatically joins it)
apiRouter.post('/study-sessions', verifyAuth, async (req, res) => {
    const session = {
        id: Date.now(),
        course: req.body.course,
        date: req.body.date,
        time: req.body.time,
        location: req.body.location || 'TBD',
        attendees: [req.user.email],
        participants: [{ name: req.user.name, status: 'Going' }],
        comments: [],
    };
    await DB.addSession(session);
    res.send(summary(session));
});

// Get one session's details, participants, and comments
apiRouter.get('/study-sessions/:id', verifyAuth, async (req, res) => {
    const session = await DB.getSession(req.params.id);
    if (!session) return res.status(404).send({ msg: 'Session not found' });
    res.send({ ...summary(session), participants: session.participants, comments: session.comments });
});

// Join a session
apiRouter.post('/study-sessions/:id/join', verifyAuth, async (req, res) => {
    const session = await DB.getSession(req.params.id);
    if (!session) return res.status(404).send({ msg: 'Session not found' });
    if (!session.attendees.includes(req.user.email)) {
        session.attendees.push(req.user.email);
        await DB.updateSession(session);
    }
    res.send(summary(session));
});

// RSVP Going / Not going
apiRouter.post('/study-sessions/:id/rsvp', verifyAuth, async (req, res) => {
    const session = await DB.getSession(req.params.id);
    if (!session) return res.status(404).send({ msg: 'Session not found' });
    session.participants = session.participants.filter((p) => p.name !== req.user.name);
    session.participants.push({ name: req.user.name, status: req.body.status });
    await DB.updateSession(session);
    res.send(session.participants);
});

// Post a comment
apiRouter.post('/study-sessions/:id/comments', verifyAuth, async (req, res) => {
    const session = await DB.getSession(req.params.id);
    if (!session) return res.status(404).send({ msg: 'Session not found' });
    session.comments.push({ author: req.user.name, text: req.body.text, time: req.body.time });
    await DB.updateSession(session);
    res.send(session.comments);
});

// Bulletin board resources
apiRouter.get('/resources', verifyAuth, async (_req, res) => {
    res.send(await DB.getResources());
});

// Keep uploads in memory, then save them to MongoDB.
// Only PDF, PNG, and JPG files up to 5 MB are allowed.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = ['application/pdf', 'image/png', 'image/jpeg'];
        if (allowed.includes(file.mimetype)) cb(null, true);
        else cb(new Error('Only PDF, PNG, or JPG files are allowed'));
    },
});

// Upload a file to the bulletin board
apiRouter.post('/resources', verifyAuth, (req, res, next) => {
    upload.single('file')(req, res, (err) => {
        if (err) {
            const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (5 MB max)' : err.message;
            return res.status(400).send({ msg });
        }
        next();
    });
}, async (req, res) => {
    if (!req.file) return res.status(400).send({ msg: 'Please choose a file' });
    await DB.addResource({
        name: req.file.originalname,
        uploader: req.user.name,
        mimetype: req.file.mimetype,
        size: req.file.size,
        data: req.file.buffer,
    });
    res.send(await DB.getResources());
});

// Open an uploaded file in the browser
apiRouter.get('/resources/:id/file', verifyAuth, async (req, res) => {
    const resource = await DB.getResourceFile(req.params.id);
    if (!resource || !resource.data) return res.status(404).send({ msg: 'File not found' });
    res.set('Content-Type', resource.mimetype);
    res.set('Content-Disposition', `inline; filename="${resource.name.replace(/"/g, '')}"`);
    res.send(Buffer.from(resource.data.buffer));
});

// Helper functions:

async function createUser(email, password, name, role) {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = {
        email: email,
        password: passwordHash,
        name: name || email,
        role: role || 'student',
        token: uuid.v4(),
    };
    await DB.addUser(user);
    return user;
}

async function findUser(field, value) {
    if (!value) return null;
    if (field === 'token') {
        return DB.getUserByToken(value);
    }
    return DB.getUser(value);
}

function setAuthCookie(res, authToken) {
    res.cookie(authCookieName, authToken, {
        secure: true,
        httpOnly: true,
        sameSite: 'strict',
    });
}

// What the frontend sees for a session (hides attendee emails)
function summary(s) {
    return { id: s.id, course: s.course, date: s.date, time: s.time, location: s.location };
}

const httpService = app.listen(port, () => {
    console.log(`Listening on port ${port}`);
});

peerProxy(httpService);

// Unknown paths get index.html so React Router can handle them
app.use((_req, res) => {
    res.sendFile('index.html', { root: 'public' });
});
