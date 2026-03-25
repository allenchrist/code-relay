import { useState, useEffect } from "react";
import { io } from "socket.io-client";
import Editor from "@monaco-editor/react";

const socket = io("http://localhost:5000");

function App() {
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [name, setName] = useState("");
  const [players, setPlayers] = useState([]);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [code, setCode] = useState("");
  const [time, setTime] = useState(30);

  // create room
  const createRoom = async () => {
    const res = await fetch("http://localhost:5000/create-room");
    const data = await res.json();
    setRoomCode(data.roomCode);
  };

  // join room
  const joinRoom = async () => {
    if (!name || !joinCode) {
      alert("Enter name and room code");
      return;
    }

    const cleanName = name.trim();
    const codeUpper = joinCode.trim().toUpperCase();

    const res = await fetch("http://localhost:5000/join-room", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        roomCode: codeUpper,
        playerName: cleanName
      })
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.message);
    } else {
      setName(cleanName);
      setPlayers(data.players);
      setCurrentTurn(data.currentTurn);
      setCode(data.code || "");

      socket.emit("join_room", codeUpper);

      // 🔥 START TIMER ONLY ONCE
      socket.emit("start_timer", codeUpper);

      setJoinCode(codeUpper);
    }
  };

  // listen updates
  useEffect(() => {
    socket.on("players_updated", setPlayers);
    socket.on("turn_update", setCurrentTurn);
    socket.on("code_update", setCode);

    socket.on("timer_update", (t) => {
      setTime(t);
    });

    return () => {
      socket.off("players_updated");
      socket.off("turn_update");
      socket.off("code_update");
      socket.off("timer_update"); // 🔥 FIX
    };
  }, []);

  // next turn
  const nextTurn = () => {
    socket.emit("next_turn", joinCode);
  };

  // turn check
  const isMyTurn =
    players[currentTurn]?.trim().toLowerCase() ===
    name.trim().toLowerCase();

  return (
    <div style={{ textAlign: "center", marginTop: "50px" }}>
      <h1>Code Relay</h1>

      <button onClick={createRoom}>Create Room</button>
      {roomCode && <h2>Room Code: {roomCode}</h2>}

      <hr />

      <h3>Join Room</h3>

      <input
        placeholder="Enter name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <br /><br />

      <input
        placeholder="Enter room code"
        value={joinCode}
        onChange={(e) => setJoinCode(e.target.value)}
      />

      <br /><br />

      <button onClick={joinRoom}>Join</button>

      {players.length > 0 && (
        <div>
          <h3>Players:</h3>

          {players.map((p, index) => (
            <p key={index}>
              {p} {index === currentTurn ? "🟢 (Current Turn)" : ""}
            </p>
          ))}

          <br />

          <button onClick={nextTurn}>Next Turn</button>

          <hr />

          <h2>⏱️ Time Left: {time}s</h2>

          <Editor
            height="300px"
            defaultLanguage="javascript"
            value={code}
            onChange={(value) => {
              const newCode = value || "";
              setCode(newCode);

              if (isMyTurn) {
                socket.emit("code_change", {
                  roomCode: joinCode,
                  code: newCode
                });
              }
            }}
            options={{
              readOnly: !isMyTurn
            }}
          />

          {!isMyTurn && <p>⛔ Wait for your turn</p>}
        </div>
      )}
    </div>
  );
}

export default App;