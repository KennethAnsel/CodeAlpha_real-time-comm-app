const socket = io();
const videoGrid = document.getElementById('video-grid');
const localVideo = document.getElementById('local-video');

const ROOM_ID = "main-collaboration-room"; // Static room for simplicity
const USER_ID = Math.random().toString(36).substring(2, 9);

let localStream;
let screenStream;
const peers = {};

const configuration = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

// --- 1. MEDIA SETUP & CALL LOGIC ---
async function startMedia() {
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        localVideo.srcObject = localStream;
        
        socket.emit('join-room', ROOM_ID, USER_ID);
    } catch (err) {
        console.error("Error accessing media devices:", err);
    }
}

socket.on('user-connected', async (newUserSocketId, newUserId) => {
    console.log('User connected:', newUserId);
    const peerConnection = createPeerConnection(newUserSocketId);
    
    localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));
    
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    socket.emit('webrtc-offer', newUserSocketId, offer);
});

socket.on('webrtc-offer', async (senderSocketId, offer) => {
    const peerConnection = createPeerConnection(senderSocketId);
    localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));
    
    await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    
    socket.emit('webrtc-answer', senderSocketId, answer);
});

socket.on('webrtc-answer', async (senderSocketId, answer) => {
    if (peers[senderSocketId]) {
        await peers[senderSocketId].setRemoteDescription(new RTCSessionDescription(answer));
    }
});

socket.on('webrtc-ice-candidate', async (senderSocketId, candidate) => {
    if (peers[senderSocketId]) {
        await peers[senderSocketId].addIceCandidate(new RTCIceCandidate(candidate));
    }
});

socket.on('user-disconnected', (socketId) => {
    if (peers[socketId]) peers[socketId].close();
    delete peers[socketId];
    const remVideo = document.getElementById(`video-${socketId}`);
    if (remVideo) remVideo.closest('.video-wrapper').remove();
});

function createPeerConnection(targetSocketId) {
    const pc = new RTCPeerConnection(configuration);
    peers[targetSocketId] = pc;

    pc.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('webrtc-ice-candidate', targetSocketId, event.candidate);
        }
    };

    pc.ontrack = (event) => {
        if (document.getElementById(`video-${targetSocketId}`)) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'video-wrapper';

        const video = document.createElement('video');
        video.id = `video-${targetSocketId}`;
        video.srcObject = event.streams[0];
        video.autoplay = true;
        video.playsInline = true;

        const label = document.createElement('div');
        label.className = 'video-label';
        label.innerText = `Peer (${targetSocketId.substring(0,4)})`;

        wrapper.appendChild(video);
        wrapper.appendChild(label);
        videoGrid.appendChild(wrapper);
    };

    return pc;
}

// --- 2. CONTROLS (MUTING/SCREEN SHARE) ---
document.getElementById('toggle-mic').addEventListener('click', (e) => {
    const audioTrack = localStream.getAudioTracks()[0];
    if(audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        e.target.innerText = audioTrack.enabled ? "Mute Mic" : "Unmute Mic";
    }
});

document.getElementById('toggle-video').addEventListener('click', (e) => {
    const videoTrack = localStream.getVideoTracks()[0];
    if(videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        e.target.innerText = videoTrack.enabled ? "Stop Video" : "Start Video";
    }
});

document.getElementById('share-screen').addEventListener('click', async (e) => {
    try {
        if (!screenStream) {
            screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
            const screenTrack = screenStream.getVideoTracks()[0];
            
            for (let id in peers) {
                const sender = peers[id].getSenders().find(s => s.track.kind === 'video');
                if (sender) sender.replaceTrack(screenTrack);
            }
            localVideo.srcObject = screenStream;
            e.target.innerText = "Stop Sharing";

            screenTrack.onended = () => stopScreenShare(e);
        } else {
            stopScreenShare(e);
        }
    } catch (err) { console.error(err); }
});

function stopScreenShare(btnElement) {
    if(!screenStream) return;
    screenStream.getTracks().forEach(track => track.stop());
    screenStream = null;
    const videoTrack = localStream.getVideoTracks()[0];
    for (let id in peers) {
        const sender = peers[id].getSenders().find(s => s.track.kind === 'video');
        if (sender) sender.replaceTrack(videoTrack);
    }
    localVideo.srcObject = localStream;
    btnElement.innerText = "Share Screen";
}

// --- 3. WHITEBOARD LOGIC ---
const canvas = document.getElementById('whiteboard');
const ctx = canvas.getContext('2d');
let drawing = false;

function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight - 50;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

canvas.addEventListener('mousedown', () => drawing = true);
canvas.addEventListener('mouseup', () => { drawing = false; ctx.beginPath(); });
canvas.addEventListener('mousemove', draw);

function draw(e) {
    if (!drawing) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#000000';

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);

    socket.emit('drawing', ROOM_ID, { x, y, drawing });
}

socket.on('drawing', (data) => {
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#000000';
    
    if(!data.drawing) {
        ctx.beginPath();
        return;
    }
    ctx.lineTo(data.x, data.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(data.x, data.y);
});

document.getElementById('clear-board').addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
});

// --- 4. TABS, CHAT & FILE SYSTEM ---
document.getElementById('tab-whiteboard').addEventListener('click', (e) => switchTab(e, 'whiteboard-container'));
document.getElementById('tab-chat').addEventListener('click', (e) => switchTab(e, 'chat-container'));

function switchTab(e, containerId) {
    document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    e.target.classList.add('active');
    document.getElementById(containerId).classList.add('active');
    if(containerId === 'whiteboard-container') resizeCanvas();
}

const chatBox = document.getElementById('chat-box');
const chatInput = document.getElementById('chat-input');

function appendMsg(sender, text, isFile = false) {
    const msgEl = document.createElement('div');
    msgEl.className = 'chat-msg';
    msgEl.innerHTML = `<span>${sender}:</span> ${isFile ? text : escapeHTML(text)}`;
    chatBox.appendChild(msgEl);
    chatBox.scrollTop = chatBox.scrollHeight;
}

document.getElementById('send-btn').addEventListener('click', sendTextMessage);
chatInput.addEventListener('keypress', (e) => { if(e.key === 'Enter') sendTextMessage(); });

function sendTextMessage() {
    const text = chatInput.value.trim();
    if(!text) return;
    appendMsg('Me', text);
    socket.emit('chat-message', ROOM_ID, { sender: USER_ID.substring(0,4), text, isFile: false });
    chatInput.value = '';
}

// Data Handling / Mock-Encryption Layer for File Transfer
document.getElementById('file-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if(!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        const base64Data = event.target.result;
        // In a complex setting, encrypt base64Data here.
        const fileLink = `<a href="${base64Data}" download="${file.name}" style="color:#60a5fa;">Download ${file.name}</a>`;
        appendMsg('Me', fileLink, true);
        socket.emit('chat-message', ROOM_ID, { sender: USER_ID.substring(0,4), text: fileLink, isFile: true });
    };
    reader.readAsDataURL(file);
});

socket.on('chat-message', (data) => {
    appendMsg(`Peer(${data.sender})`, data.text, data.isFile);
});

function escapeHTML(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Kickstart environment
startMedia();