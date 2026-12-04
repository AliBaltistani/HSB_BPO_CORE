const http = require("node:http");
const next = require("next");

const dev = process.env.NODE_ENV === "development";
const rawPort = process.env.PORT;
const isNumericPort = !rawPort || /^\d+$/.test(rawPort);
const port = isNumericPort ? Number.parseInt(rawPort || "3000", 10) : 3000;
const hostname = process.env.HOSTNAME || "0.0.0.0";

const app = next({
  dev,
  hostname,
  port,
});

const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = http.createServer((req, res) => {
      handle(req, res);
    });

    const shutdown = (signal) => {
      console.log(`[server] Received ${signal}, closing HTTP server cleanly.`);
      server.close(() => {
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));

    if (!isNumericPort && rawPort) {
      // Phusion Passenger / shared Node socket pipe
      server.listen(rawPort, () => {
        console.log(`[server] HSB BPO Core ready on socket ${rawPort}`);
      });
    } else {
      server.listen(port, hostname, () => {
        console.log(`[server] HSB BPO Core ready on http://${hostname}:${port}`);
      });
    }
  })
  .catch((error) => {
    console.error("[server] Failed to initialize Next.js server:", error);
    process.exit(1);
  });
