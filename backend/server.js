const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const app = express();

app.use(cors());
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

const rooms = {};
const timers = {}; // 🔥 store one timer per room

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// test route
app.get("/", (req, res) => {
  res.send("Backend is running 🚀");
});

// create room
app.get("/create-room", (req, res) => {
  const roomCode = generateRoomCode();

  rooms[roomCode] = {
    players: [],
    currentTurn: 0,
    code: ""
  };

  console.log("Room created:", roomCode);

  res.json({ roomCode });
});

// join room
app.post("/join-room", (req, res) => {
  const roomCode = req.body.roomCode?.trim().toUpperCase();
  const playerName = req.body.playerName?.trim();

  if (!roomCode || !playerName) {
    return res.status(400).json({ message: "Name and Room Code required" });
  }

  if (!rooms[roomCode]) {
    return res.status(404).json({ message: "Room not found" });
  }

  if (rooms[roomCode].players.length >= 3) {
    return res.status(400).json({ message: "Room is full" });
  }

  if (rooms[roomCode].players.includes(playerName)) {
    return res.status(400).json({ message: "Name already taken" });
  }

  rooms[roomCode].players.push(playerName);

  console.log("Players:", rooms[roomCode].players);

  // send updates
  io.to(roomCode).emit("players_updated", rooms[roomCode].players);
  io.to(roomCode).emit("turn_update", rooms[roomCode].currentTurn);

  res.json({
    message: "Joined successfully",
    players: rooms[roomCode].players,
    currentTurn: rooms[roomCode].currentTurn,
    code: rooms[roomCode].code
  });
});

// socket
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // join room
  socket.on("join_room", (roomCode) => {
    const code = roomCode.toUpperCase();
    socket.join(code);
    console.log("Socket joined room:", code);
  });

  // turn system
  socket.on("next_turn", (roomCode) => {
    const code = roomCode.toUpperCase();

    if (!rooms[code]) return;

    const room = rooms[code];

    if (room.players.length === 0) return;

    room.currentTurn =
      (room.currentTurn + 1) % room.players.length;

    io.to(code).emit("turn_update", room.currentTurn);
  });

  // code sync
  socket.on("code_change", ({ roomCode, code }) => {
    const codeRoom = roomCode.toUpperCase();

    if (!rooms[codeRoom]) return;

    rooms[codeRoom].code = code;

    io.to(codeRoom).emit("code_update", code);
  });

  // 🔥 FIXED TIMER SYSTEM
  socket.on("start_timer", (roomCode) => {
    const code = roomCode.toUpperCase();

    if (!rooms[code]) return;

    // ❌ prevent multiple timers
    if (timers[code]) return;

    let time = 30;

    timers[code] = setInterval(() => {
      time--;

      io.to(code).emit("timer_update", time);

      if (time <= 0) {
        const room = rooms[code];

        if (!room || room.players.length === 0) return;

        // switch turn
        room.currentTurn =
          (room.currentTurn + 1) % room.players.length;

        io.to(code).emit("turn_update", room.currentTurn);

        // 🔥 reset timer
        time = 30;
      }
    }, 1000);
  });

  // optional: cleanup on disconnect
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// start server
const PORT = 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});