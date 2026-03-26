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

  // 🔥 NEW STATES
  const [output, setOutput] = useState("");
  const [results, setResults] = useState([]);
  const [language, setLanguage] = useState("cpp");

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

      // start timer only once
      if (data.players.length === 1) {
        socket.emit("start_timer", codeUpper);
      }

      setJoinCode(codeUpper);
    }
  };

  // listen updates
  useEffect(() => {
    socket.on("players_updated", setPlayers);
    socket.on("turn_update", setCurrentTurn);
    socket.on("code_update", setCode);

    socket.on("timer_update", setTime);
    socket.on("submission_result", setResults);

    return () => {
      socket.off("players_updated");
      socket.off("turn_update");
      socket.off("code_update");
      socket.off("timer_update");
      socket.off("submission_result");
    };
  }, []);

  // next turn
  const nextTurn = () => {
    socket.emit("next_turn", joinCode);
  };

  // check turn
  const isMyTurn =
    players[currentTurn]?.trim().toLowerCase() ===
    name.trim().toLowerCase();

  // ▶ RUN CODE
  const runCode = async () => {
    const res = await fetch("http://localhost:5000/run-code", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        code,
        input: "2 3",
        language
      })
    });

    const data = await res.json();

    if (data.error) setOutput(data.error);
    else setOutput(data.output);
  };

  // ✅ SUBMIT CODE
  const submitCode = async () => {
    const testCases = [
      { input: "2 3", output: "5" },
      { input: "10 20", output: "30" }
    ];

    const res = await fetch("http://localhost:5000/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        code,
        testCases,
        language,
        roomCode: joinCode
      })
    });

    const data = await res.json();
    setResults(data.results);
  };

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

          <button onClick={nextTurn}>Next Turn</button>

          <hr />

          <h2>⏱️ Time Left: {time}s</h2>

          {/* 🔥 LANGUAGE SELECT */}
          <select onChange={(e) => setLanguage(e.target.value)}>
            <option value="cpp">C++</option>
            <option value="c">C</option>
            <option value="java">Java</option>
            <option value="python">Python</option>
          </select>

          <br /><br />

          <Editor
            height="300px"
            language={language === "cpp" ? "cpp" : language}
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

          <br />

          <button onClick={runCode} disabled={!isMyTurn}>
            ▶ Run Code
          </button>

          <button onClick={submitCode} disabled={!isMyTurn}>
            ✅ Submit
          </button>

          <hr />

          <h3>Output:</h3>
          <pre>{output}</pre>

          <h3>Test Case Results:</h3>

          {results.map((r, i) => (
            <div key={i}>
              <p><b>Input:</b> {r.input}</p>
              <p><b>Expected:</b> {r.expected}</p>
              <p><b>Got:</b> {r.got}</p>
              <p>{r.passed ? "✅ Passed" : "❌ Failed"}</p>
              <hr />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;