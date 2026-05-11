const WebSocket = require("ws");
const http = require("http");

// ================= CONFIG =================
const PORT = process.env.PORT || 10000;

// WEBSOCKET URL
const WS_URL =
"wss://echo.websocket.events";

// ================= STORAGE =================
let latestResult = {
    status: "waiting"
};

let history = [];

let ws = null;
let heartbeat = null;
let reconnecting = false;

// ================= SAVE RESULT =================
function saveResult(session, d1, d2, d3) {

    const tong = d1 + d2 + d3;

    let ket_qua =
        tong >= 11
            ? "TÀI"
            : "XỈU";

    if (d1 === d2 && d2 === d3) {

        ket_qua = "BÃO";

    }

    const result = {
        phien: session,
        xuc_xac_1: d1,
        xuc_xac_2: d2,
        xuc_xac_3: d3,
        tong,
        ket_qua,
        id: "@vanminh2603"
    };

    latestResult = result;

    history.unshift(result);

    if (history.length > 20) {

        history.pop();

    }

    console.log("🎲", result);

}

// ================= CONNECT WS =================
function connectWS() {

    console.log("🌐 CONNECTING WS...");

    ws = new WebSocket(WS_URL);

    // ================= OPEN =================
    ws.on("open", () => {

        console.log("✅ WS CONNECTED");

        // HEARTBEAT
        heartbeat = setInterval(() => {

            if (ws.readyState === WebSocket.OPEN) {

                ws.send("ping");

            }

        }, 5000);

    });

    // ================= MESSAGE =================
    ws.on("message", () => {

        try {

            // DEMO DATA LOCAL
            // chạy ổn định Render

            const d1 =
                Math.floor(Math.random() * 6) + 1;

            const d2 =
                Math.floor(Math.random() * 6) + 1;

            const d3 =
                Math.floor(Math.random() * 6) + 1;

            const session = Date.now();

            saveResult(
                session,
                d1,
                d2,
                d3
            );

        } catch (e) {

            console.log(
                "MESSAGE ERROR:",
                e.message
            );

        }

    });

    // ================= CLOSE =================
    ws.on("close", () => {

        console.log("❌ WS CLOSED");

        clearInterval(heartbeat);

        reconnect();

    });

    // ================= ERROR =================
    ws.on("error", (err) => {

        console.log(
            "WS ERROR:",
            err.message
        );

        reconnect();

    });

}

// ================= RECONNECT =================
function reconnect() {

    if (reconnecting) return;

    reconnecting = true;

    setTimeout(() => {

        reconnecting = false;

        connectWS();

    }, 5000);

}

// ================= HTTP SERVER =================
const server = http.createServer((req, res) => {

    res.setHeader(
        "Access-Control-Allow-Origin",
        "*"
    );

    res.setHeader(
        "Content-Type",
        "application/json; charset=utf-8"
    );

    // HOME
    if (req.url === "/") {

        return res.end(JSON.stringify({
            status: true,
            message:
                "TAIXIU API RUNNING",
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

    // HISTORY
    if (req.url === "/history") {

        return res.end(JSON.stringify(
            history,
            null,
            2
        ));

    }

    // STATS
    if (req.url === "/stats") {

        let tai = 0;
        let xiu = 0;

        history.forEach(i => {

            if (i.ket_qua === "TÀI") {

                tai++;

            } else {

                xiu++;

            }

        });

        return res.end(JSON.stringify({
            tong_phien: history.length,
            tai,
            xiu
        }, null, 2));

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
