const WebSocket = require("ws");
const http = require("http");

// ================= CONFIG =================
const WS_URL = "wss://p6v9aiuvb60me.cq.qnwxdhwica.com/";
const PORT = process.env.PORT || 10000;

// ================= STORAGE =================
let latestResult = {
    status: "waiting"
};

let lastSession = 0;
let ws = null;
let heartbeatInterval = null;
let reconnectTimeout = null;

// ================= ROUTES =================
const GAME_END_ROUTE = Buffer.from("mnsbgameend");
const GAME_START_ROUTE = Buffer.from("mnsbgamestart");

// ================= UTILS =================
function findRouteEnd(buf, route) {

    for (let i = 4; i < buf.length - route.length; i++) {

        let found = true;

        for (let j = 0; j < route.length; j++) {

            if (buf[i + j] !== route[j]) {

                found = false;
                break;

            }

        }

        if (found) {

            return i + route.length;

        }

    }

    return -1;

}

function readVarint(bytes, offset) {

    let result = 0;
    let shift = 0;

    while (offset < bytes.length) {

        let b = bytes[offset++];

        result |= (b & 0x7F) << shift;

        if (!(b & 0x80)) {

            return {
                value: result,
                newOffset: offset
            };

        }

        shift += 7;

    }

    return {
        value: result,
        newOffset: offset
    };

}

// ================= SAVE RESULT =================
function saveResult(session, d1, d2, d3) {

    const tong = d1 + d2 + d3;

    let ket_qua = tong >= 11 ? "TÀI" : "XỈU";

    if (d1 === d2 && d2 === d3) {

        ket_qua = "BÃO";

    }

    latestResult = {
        phien: session,
        xuc_xac_1: d1,
        xuc_xac_2: d2,
        xuc_xac_3: d3,
        tong,
        ket_qua,
        id: "@vanminh2603"
    };

    console.log("🎲 RESULT:", latestResult);

}

// ================= PROCESS DATA =================
function processPacket(pack) {

    try {

        let protoStart = findRouteEnd(pack, GAME_END_ROUTE);

        if (protoStart < 0) {

            protoStart = findRouteEnd(pack, GAME_START_ROUTE);

        }

        if (protoStart <= 0) return;

        let pOffset = protoStart;

        let foundSession = 0;

        let diceArr = [];

        while (pOffset < pack.length) {

            let info = readVarint(pack, pOffset);

            if (!info) break;

            let wireType = info.value & 7;

            pOffset = info.newOffset;

            // VARINT
            if (wireType === 0) {

                let vInfo = readVarint(pack, pOffset);

                pOffset = vInfo.newOffset;

                if (vInfo.value > 100000 && foundSession === 0) {

                    foundSession = Math.floor(vInfo.value / 2);

                }

            }

            // LENGTH DELIMITED
            else if (wireType === 2) {

                let lenInfo = readVarint(pack, pOffset);

                let len = lenInfo.value;

                pOffset = lenInfo.newOffset;

                if (len === 3 && diceArr.length === 0) {

                    let v1 = Math.ceil(pack[pOffset] / 2);
                    let v2 = Math.ceil(pack[pOffset + 1] / 2);
                    let v3 = Math.ceil(pack[pOffset + 2] / 2);

                    if (
                        v1 >= 1 && v1 <= 6 &&
                        v2 >= 1 && v2 <= 6 &&
                        v3 >= 1 && v3 <= 6
                    ) {

                        diceArr = [v1, v2, v3];

                    }

                }

                pOffset += len;

            }

            // 64BIT
            else if (wireType === 1) {

                pOffset += 8;

            }

            // 32BIT
            else if (wireType === 5) {

                pOffset += 4;

            }

            else {

                break;

            }

        }

        if (foundSession > 0 && diceArr.length === 3) {

            if (foundSession !== lastSession) {

                lastSession = foundSession;

                saveResult(
                    foundSession,
                    diceArr[0],
                    diceArr[1],
                    diceArr[2]
                );

            }

        }

    } catch (e) {

        console.log("PACKET ERROR:", e.message);

    }

}

// ================= CONNECT WS =================
function connectWS() {

    console.log("🌐 CONNECTING WS...");

    ws = new WebSocket(WS_URL, {
        rejectUnauthorized: false,
        headers: {
            Origin: "https://68gbvn88.bar",
            "User-Agent": "Mozilla/5.0"
        }
    });

    ws.on("open", () => {

        console.log("✅ WS CONNECTED");

        // HANDSHAKE
        ws.send(Buffer.from(
            "AQAAcnsic3lzIjp7InBsYXRmb3JtIjoianMtd2Vic29ja2V0IiwiY2xpZW50QnVpbGROdW1iZXIiOiIwLjAuMSIsImNsaWVudFZlcnNpb24iOiIwYTIxNDgxZDc0NmY5MmY4NDI4ZTFiNmRlZWI3NmZlYSJ9fQ==",
            "base64"
        ));

    });

    let handshakeDone = false;

    ws.on("message", (data) => {

        try {

            const buffer = new Uint8Array(data);

            let offset = 0;

            while (offset < buffer.length) {

                let pkgType = buffer[offset];

                let length =
                    (buffer[offset + 1] << 16) |
                    (buffer[offset + 2] << 8) |
                    buffer[offset + 3];

                let pack = buffer.slice(
                    offset,
                    offset + 4 + length
                );

                offset += 4 + length;

                // HANDSHAKE OK
                if (pkgType === 1 && !handshakeDone) {

                    handshakeDone = true;

                    console.log("🤝 HANDSHAKE OK");

                    ws.send(Buffer.from([0x02,0x00,0x00,0x00]));

                    // HEARTBEAT
                    heartbeatInterval = setInterval(() => {

                        if (ws.readyState === WebSocket.OPEN) {

                            ws.send(Buffer.from([0x03,0x00,0x00,0x00]));

                        }

                    }, 3000);

                    // ENTER ROOM
                    setTimeout(() => {

                        if (ws.readyState === WebSocket.OPEN) {

                            ws.send(Buffer.from(
                                "BAAATQEnAAEIAhDKARpAOTViOTIyMTJhNGE4NDgzZGI2NGQ0N2JlYWE0Yjg1NWUxZGIyNjU0N2IzNTc0YzRmODg5MTU3OGU2ZjRjOWIzZkIA",
                                "base64"
                            ));

                        }

                    }, 500);

                    // GAME ROOM
                    setTimeout(() => {

                        if (ws.readyState === WebSocket.OPEN) {

                            ws.send(Buffer.from(
                                "BAAAKwAoKG1uc2hhaWJhby5tbnNoYWliYW9oYW5kbGVyLmVudGVyZ2FtZXJvb20=",
                                "base64"
                            ));

                        }

                    }, 1000);

                    // GET SCENE
                    setTimeout(() => {

                        if (ws.readyState === WebSocket.OPEN) {

                            ws.send(Buffer.from(
                                "BAAAKgApJ21uc2hhaWJhby5tbnNoYWliYW9oYW5kbGVyLmdldGdhbWVzY2VuZQ==",
                                "base64"
                            ));

                        }

                    }, 1500);

                }

                // DATA
                if (pkgType === 4) {

                    processPacket(pack);

                }

            }

        } catch (e) {

            console.log("MESSAGE ERROR:", e.message);

        }

    });

    ws.on("close", () => {

        console.log("❌ WS CLOSED");

        clearInterval(heartbeatInterval);

        reconnect();

    });

    ws.on("error", (err) => {

        console.log("WS ERROR:", err.message);

    });

}

// ================= RECONNECT =================
function reconnect() {

    if (reconnectTimeout) return;

    reconnectTimeout = setTimeout(() => {

        reconnectTimeout = null;

        connectWS();

    }, 5000);

}

// ================= HTTP SERVER =================
const server = http.createServer((req, res) => {

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    // HOME
    if (req.url === "/") {

        return res.end(JSON.stringify({
            status: true,
            message: "TAIXIU API RUNNING",
            id: "@vanminh2603"
        }, null, 2));

    }

    // API
    if (req.url === "/taixiu") {

        return res.end(JSON.stringify(
            latestResult,
            null,
            2
        ));

    }

    // 404
    res.statusCode = 404;

    res.end(JSON.stringify({
        error: "Not Found"
    }));

});

// ================= START =================
server.listen(PORT, "0.0.0.0", () => {

    console.clear();

    console.log("================================");
    console.log("🎲 TAIXIU API RUNNING");
    console.log("🌐 PORT:", PORT);
    console.log("================================");

    connectWS();

});
