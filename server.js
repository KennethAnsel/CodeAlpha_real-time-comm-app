const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const { exec } = require('child_process');

// Use environment port or default to 3000
const PORT = process.env.PORT || 3000;

// Serve frontend static files from the public folder
app.use(express.static('public'));

// Track active rooms and users
const rooms = {};

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // Join Room
    socket.on('join-room', (roomId, userId) => {
        socket.join(roomId);
        if (!rooms[roomId]) rooms[roomId] = [];
        rooms[roomId].push({ socketId: socket.id, userId });

        // Tell existing users in the room to connect to this new user
        socket.to(roomId).emit('user-connected', socket.id, userId);

        // Handle disconnects
        socket.on('disconnect', () => {
            rooms[roomId] = rooms[roomId].filter(user => user.socketId !== socket.id);
            socket.to(roomId).emit('user-disconnected', socket.id);
            console.log('User disconnected:', socket.id);
        });
    });

    // WebRTC Signaling Relay
    socket.on('webrtc-offer', (targetSocketId, offer) => {
        io.to(targetSocketId).emit('webrtc-offer', socket.id, offer);
    });

    socket.on('webrtc-answer', (targetSocketId, answer) => {
        io.to(targetSocketId).emit('webrtc-answer', socket.id, answer);
    });

    socket.on('webrtc-ice-candidate', (targetSocketId, candidate) => {
        io.to(targetSocketId).emit('webrtc-ice-candidate', socket.id, candidate);
    });

    // Real-time Whiteboard Synchronization
    socket.on('drawing', (roomId, drawData) => {
        socket.to(roomId).emit('drawing', drawData);
    });

    // Chat / File metadata exchange
    socket.on('chat-message', (roomId, messageData) => {
        socket.to(roomId).emit('chat-message', messageData);
    });
});

// Bind server, print underlined blue URL, and auto-launch the browser
http.listen(PORT, '0.0.0.0', () => {
    const url = `http://localhost:${PORT}`;
    
    // Using terminal ANSI escape codes to make the link blue and underlined in VSCode
    console.log(`\n🚀 Server is live!`);
    console.log(`🔗 Clickable Link: \x1b[4m\x1b[36m${url}\x1b[0m`);
    console.log(`📦 Launching default browser automatically...\n`);

    // Operating system checker to run the launch command
    const startCommand = process.platform === 'win32' ? `start ${url}` : 
                         process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`;
    
    exec(startCommand);
});