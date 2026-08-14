import express from "express";
import path from "path";
import fs from "fs";
import mysql from "mysql2/promise";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "20mb" }));
  app.use(express.urlencoded({ extended: true, limit: "20mb" }));

  // API 1: Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // API 2: Download database/schema.sql
  app.get("/api/mysql/schema", (req, res) => {
    const schemaPath = path.join(process.cwd(), "database", "schema.sql");
    if (fs.existsSync(schemaPath)) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Content-Disposition", "attachment; filename=schema.sql");
      fs.createReadStream(schemaPath).pipe(res);
    } else {
      res.status(404).json({ error: "schema.sql not found" });
    }
  });

  // API 3: Test MySQL Connection with provided credentials
  app.post("/api/mysql/test-connection", async (req, res) => {
    const { host, port, user, password, database } = req.body;
    try {
      const connection = await mysql.createConnection({
        host: host || "localhost",
        port: Number(port) || 3306,
        user: user || "root",
        password: password || "",
        database: database || "order_mgmt_db",
        connectTimeout: 5000,
      });

      await connection.ping();
      await connection.end();

      res.json({
        success: true,
        message: `ເຊື່ອມຕໍ່ກັບ MySQL Database (${database}) ຢູ່ host ${host}:${port} ສຳເລັດແລ້ວ! 🟢`,
      });
    } catch (err: any) {
      console.warn("MySQL connection test error:", err?.message || err);
      let errorMsg = err?.message || "Connection failed";
      
      if (err?.code === 'ECONNREFUSED' && (host === 'localhost' || host === '127.0.0.1')) {
        errorMsg = `ບໍ່ສາມາດເຊື່ອມຕໍ່ ${host}:${port} ໄດ້ ເນື່ອງຈາກ Applet ເຮັດວຽກຢູ່ເທິງ Cloud Container (ບໍ່ມີ MySQL Server ທ້ອງຖິ່ນ). ຫາກຕ້ອງການທົດສອບ MySQL Hosting / Remote Server, ກະລຸນາປ່ຽນ Host ເປັນ Domain ຫຼື Public IP ຂອງ Server ຈິງ.`;
      } else if (err?.code === 'ER_ACCESS_DENIED_ERROR') {
        errorMsg = `ຊື່ຜູ້ໃຊ້ (User: ${user}) ຫຼື ລະຫັດຜ່ານ (Password) ບໍ່ຖືກຕ້ອງ ຫຼື ບໍ່ມີສິດເຂົ້າເຖິງ Database '${database}'.`;
      } else if (err?.code === 'ER_BAD_DB_ERROR') {
        errorMsg = `ບໍ່ພົບ Database ຊື່ '${database}' ຢູ່ເທິງ MySQL Server.`;
      } else if (err?.code === 'ETIMEDOUT') {
        errorMsg = `ການເຊື່ອມຕໍ່ໄປຫາ ${host}:${port} ໝົດເວລາ (Timeout). ກະລຸນາກວດສອບ Firewall ຫຼື ເປີດ Remote MySQL (Allow IP / %) ຢູ່ cPanel.`;
      }

      res.status(400).json({
        success: false,
        message: `ບໍ່ສາມາດເຊື່ອມຕໍ່ກັບ MySQL ໄດ້: ${errorMsg}`,
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
