const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require("socket.io");
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const PORT = 4000;

app.use(cors());
app.use(express.json());

const dbPath = path.join(__dirname, 'db.json');

// --- API Endpoints ---
const readFileSendResponse = (res, key) => {
    fs.readFile(dbPath, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ message: "Error reading database." });
        res.json(JSON.parse(data)[key]);
    });
};

app.get('/api/alerts', (req, res) => readFileSendResponse(res, 'alerts'));
app.get('/api/teams', (req, res) => readFileSendResponse(res, 'responseTeams'));
app.get('/api/protocols', (req, res) => readFileSendResponse(res, 'protocols'));
app.get('/api/regions', (req, res) => readFileSendResponse(res, 'regions'));
app.get('/api/risk-assessment', (req, res) => readFileSendResponse(res, 'riskAssessment'));
app.get('/api/conversations', (req, res) => readFileSendResponse(res, 'conversations'));
app.get('/api/contacts', (req, res) => readFileSendResponse(res, 'emergencyContacts'));
app.get('/api/translators', (req, res) => readFileSendResponse(res, 'translators'));// ... existing endpoints ...
app.get('/api/reports/recent', (req, res) => readFileSendResponse(res, 'recentReports'));
app.put('/api/alerts/:id/status', (req, res) => { /* ... */ });
app.get('/api/broadcasts', (req, res) => readFileSendResponse(res, 'broadcasts'));
// ------------------------------

app.put('/api/alerts/:id/status', (req, res) => { /* ... */ });
app.put('/api/teams/:id/status', (req, res) => { /* ... */ });
app.post('/api/conversations/:id/messages', (req, res) => {

    // ... after app.post('/api/conversations/:id/messages', ...) ...

// NEW ENDPOINT TO "GENERATE" A REPORT
app.post('/api/reports/generate', (req, res) => {
    const reportTemplate = req.body; // Gets the report object from the frontend

    // Create a new report object based on the template
    const newReport = {
        id: `RPT-00${Math.floor(Math.random() * 100) + 4}`,
        title: reportTemplate.title,
        tag: "completed",
        description: reportTemplate.description || `Custom generated report based on ${reportTemplate.title}`,
        createdBy: "Admin",
        dateRange: "Last 7 Days",
        fileSize: `${(Math.random() * 5 + 2).toFixed(1)} MB`
    };

    fs.readFile(dbPath, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ message: "Error reading database." });
        const dbData = JSON.parse(data);
        
        dbData.recentReports.unshift(newReport); // Add the new report to the top of the list

        fs.writeFile(dbPath, JSON.stringify(dbData, null, 2), (writeErr) => {
            if (writeErr) return res.status(500).json({ message: "Error writing to database." });

            // Broadcast the new report to EVERYONE
            io.emit('new-report-ready', newReport);
            res.status(201).json(newReport);
        });
    });
});

// --- Real-time Logic & Server Start ---
// ... rest of file ...

    const conversationId = parseInt(req.params.id);
    const newMessage = req.body; // e.g., { sender: 'Control Center...', text: '...', type: 'outgoing' }

    fs.readFile(dbPath, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ message: "Error reading database." });
        
        const dbData = JSON.parse(data);
        const convo = dbData.conversations.find(c => c.id === conversationId);

        if (!convo) {
            return res.status(404).json({ message: "Conversation not found." });
        }

        // Add the new message
        if (!convo.messages) convo.messages = [];
        convo.messages.push(newMessage);
        
        // Update the conversation preview
        convo.preview = newMessage.text.substring(0, 40) + "..."; // Set preview to new message text
        convo.time = "Just now";
        convo.notificationCount = (convo.notificationCount || 0) + 1; // Increment notification count

        // Write the changes back to the database file
        fs.writeFile(dbPath, JSON.stringify(dbData, null, 2), (writeErr) => {
            if (writeErr) return res.status(500).json({ message: "Error writing to database." });

            // IMPORTANT: Emit the new message to ALL connected clients
            io.emit('new-message', {
                conversationId: conversationId,
                message: newMessage,
                preview: convo.preview,
                time: convo.time
            });
            
            res.status(201).json(newMessage);
        });
    });
});

app.post('/api/broadcast', (req, res) => {
    const newBroadcast = req.body;
    // Add timestamp and proper status
    newBroadcast.timestamp = "Just now";
    newBroadcast.status = "delivered";
    newBroadcast.reached = `${Math.floor(Math.random() * 2000) + 1000} devices`; // Fake some data

    fs.readFile(dbPath, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ message: "Error reading database." });
        const dbData = JSON.parse(data);
        dbData.broadcasts.unshift(newBroadcast); // Add to the top
        fs.writeFile(dbPath, JSON.stringify(dbData, null, 2), (writeErr) => {
            if (writeErr) return res.status(500).json({ message: "Error writing to database." });
            io.emit('new-broadcast', newBroadcast); // Emit to all clients
            res.status(201).json(newBroadcast);
        });
    });
});

// --- Real-time Logic & Server Start ---
io.on('connection', (socket) => { console.log('A user connected via WebSocket'); });
server.listen(PORT, () => { console.log(`Server is running on http://localhost:${PORT}`); });