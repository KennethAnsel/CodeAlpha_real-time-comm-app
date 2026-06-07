# Real-Time Collaboration & Communication Workspace

A lightweight, robust web-application built to facilitate seamless, real-time audio/video communication, live chat, and instant workspace synchronization. This project integrates WebRTC for peer-to-peer streaming alongside WebSockets for low-latency signaling and canvas synchronization.

---

## 🚀 Features

* **Peer-to-Peer Video & Audio Calling:** High-quality, direct data streaming powered by WebRTC signaling.
* **Persistent Room Management:** Dynamic room creation allowing distinct users to connect to independent isolated workspaces securely.
* **Interactive Shared Whiteboard:** Real-time whiteboard synchronization allowing concurrent users to draw simultaneously.
* **Live Chat Workspace:** Instant message routing for sharing text updates and communication details natively.
* **Automated Workspace Launch:** Smart backend execution that instantly triggers your default web browser to the correct local environment port upon terminal initialization.

---

## 🛠️ Tech Stack

* **Frontend:** Vanilla JavaScript (ES6+), HTML5, CSS3 (Custom Grid/Flex layouts).
* **Backend:** Node.js, Express.js.
* **Real-time Protocol Layer:** Socket.io (WebSockets).
* **Media Streaming:** WebRTC (ICE Candidates, SDP Offers/Answers).

---

## 📋 Directory Architecture

```text
├── public/
│   ├── index.html        # Main frontend UI structure
│   ├── main.js           # Client-side Socket.io & WebRTC application logic
│   └── style.css         # Custom layout styling 
├── node_modules/         # Node.js project dependencies
├── package.json          # Manifest metadata and package locks
└── server.js             # Core Express server & Socket.io relay pipeline
