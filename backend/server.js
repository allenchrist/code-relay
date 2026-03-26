const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const { exec } = require("child_process");
const fs = require("fs");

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
const timers = {};

// 🔹 generate room code
function generateRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// 🔹 test route
app.get("/", (req, res) => {
  res.send("Backend is running 🚀");
});

// 🔹 create room
app.get("/create-room", (req, res) => {
  const roomCode = generateRoomCode();

  rooms[roomCode] = {
    players: [],
    currentTurn: 0,
    code: ""
  };

  res.json({ roomCode });
});

// 🔹 join room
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

  io.to(roomCode).emit("players_updated", rooms[roomCode].players);
  io.to(roomCode).emit("turn_update", rooms[roomCode].currentTurn);

  res.json({
    players: rooms[roomCode].players,
    currentTurn: rooms[roomCode].currentTurn,
    code: rooms[roomCode].code
  });
});

// 🔥 MULTI-LANGUAGE RUN
app.post("/run-code", (req, res) => {
  const { code, input, language } = req.body;

  let command = "";

  try {
    if (language === "cpp") {
      fs.writeFileSync("temp.cpp", code);
      fs.writeFileSync("input.txt", input);
      command = "g++ temp.cpp -o temp && temp < input.txt";

    } else if (language === "c") {
      fs.writeFileSync("temp.c", code);
      fs.writeFileSync("input.txt", input);
      command = "gcc temp.c -o temp && temp < input.txt";

    } else if (language === "java") {
      fs.writeFileSync("Main.java", code);
      fs.writeFileSync("input.txt", input);
      command = "javac Main.java && java Main < input.txt";

    } else if (language === "python") {
      fs.writeFileSync("temp.py", code);
      fs.writeFileSync("input.txt", input);
      command = "python temp.py < input.txt";

    } else {
      return res.json({ error: "Unsupported language" });
    }

    exec(command, (err, stdout, stderr) => {
      if (err) return res.json({ error: stderr });
      res.json({ output: stdout });
    });

  } catch (error) {
    res.json({ error: error.message });
  }
});

// 🔥 MULTI-LANGUAGE SUBMIT
app.post("/submit", async (req, res) => {
  const { code, testCases, language, roomCode } = req.body;

  const results = [];

  for (let test of testCases) {
    try {
      let command = "";

      if (language === "cpp") {
        fs.writeFileSync("temp.cpp", code);
        fs.writeFileSync("input.txt", test.input);
        command = "g++ temp.cpp -o temp && temp < input.txt";

      } else if (language === "c") {
        fs.writeFileSync("temp.c", code);
        fs.writeFileSync("input.txt", test.input);
        command = "gcc temp.c -o temp && temp < input.txt";

      } else if (language === "java") {
        fs.writeFileSync("Main.java", code);
        fs.writeFileSync("input.txt", test.input);
        command = "javac Main.java && java Main < input.txt";

      } else if (language === "python") {
        fs.writeFileSync("temp.py", code);
        fs.writeFileSync("input.txt", test.input);
        command = "python temp.py < input.txt";
      }

      const output = await new Promise((resolve, reject) => {
        exec(command, (err, stdout, stderr) => {
          if (err) reject(stderr);
          else resolve(stdout.trim());
        });
      });

      results.push({
        input: test.input,
        expected: test.output,
        got: output,
        passed: output === test.output.trim()
      });

    } catch (err) {
      results.push({
        input: test.input,
        expected: test.output,
        got: err,
        passed: false
      });
    }
  }

  if (roomCode) {
    io.to(roomCode.toUpperCase()).emit("submission_result", results);
  }

  res.json({ results });
});

// 🔹 SOCKET
io.on("connection", (socket) => {

  socket.on("join_room", (roomCode) => {
    socket.join(roomCode.toUpperCase());
  });

  socket.on("next_turn", (roomCode) => {
    const room = rooms[roomCode.toUpperCase()];
    if (!room) return;

    room.currentTurn =
      (room.currentTurn + 1) % room.players.length;

    io.to(roomCode).emit("turn_update", room.currentTurn);
  });

  socket.on("code_change", ({ roomCode, code }) => {
    const room = rooms[roomCode.toUpperCase()];
    if (!room) return;

    room.code = code;
    io.to(roomCode).emit("code_update", code);
  });

  socket.on("start_timer", (roomCode) => {
    const code = roomCode.toUpperCase();

    if (!rooms[code] || timers[code]) return;

    let time = 30;

    timers[code] = setInterval(() => {
      time--;

      io.to(code).emit("timer_update", time);

      if (time <= 0) {
        const room = rooms[code];
        if (!room) return;

        room.currentTurn =
          (room.currentTurn + 1) % room.players.length;

        io.to(code).emit("turn_update", room.currentTurn);
        time = 30;
      }
    }, 1000);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(5000, () => {
  console.log("Server running on port 5000");
});