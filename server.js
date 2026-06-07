const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

// Use the environment's port or default to 3000 for local development
const PORT = process.env.PORT || 3000;

// Serve frontend static files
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

// Binding to '0.0.0.0' allows the container on Render to accept external incoming requests
http.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running securely on port ${PORT}`);
});